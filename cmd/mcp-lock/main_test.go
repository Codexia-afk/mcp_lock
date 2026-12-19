package main

import (
	"bytes"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"mcp-lock/internal/config"
	"mcp-lock/internal/lockfile"
	"mcp-lock/internal/mcpclient"
	"mcp-lock/internal/policy"
)

func TestReviewCommandsReturnDriftExitCode(t *testing.T) {
	digestA := "sha256:" + strings.Repeat("a", 64)
	digestB := "sha256:" + strings.Repeat("b", 64)
	zero := 0
	baseline := lockfile.Lock{
		SchemaVersion:  "1",
		Server:         lockfile.Server{ImageDigest: digestA, Entrypoint: []string{"/app/server"}},
		Protocol:       lockfile.Protocol{Version: "2026-07-28", Transport: "stdio"},
		ScenarioSuite:  lockfile.ScenarioSuite{Digest: digestA, FixtureDigest: digestA, Completed: 1, Total: 1},
		Environment:    lockfile.Environment{ImageDigest: digestA, Kernel: "linux", Arch: "amd64"},
		Observer:       lockfile.Observer{Backend: "test", Version: "1", LostEvents: &zero, Status: "complete"},
		Observations:   []lockfile.Observation{{Kind: "file.read", Target: "/fixtures/public.txt", Outcome: "allowed", Scenario: "read", Count: 1}},
		EvidenceDigest: digestA,
	}
	candidate := baseline
	candidate.Server.ImageDigest = digestB
	candidate.EvidenceDigest = digestB
	candidate.Observations = append([]lockfile.Observation(nil), baseline.Observations...)
	candidate.Observations = append(candidate.Observations, lockfile.Observation{Kind: "file.read", Target: "/fixtures/secret.txt", Outcome: "allowed", Scenario: "read", Count: 1})
	root := t.TempDir()
	oldPath := filepath.Join(root, "old.lock")
	newPath := filepath.Join(root, "new.lock")
	policyPath := filepath.Join(root, "policy.json")
	if err := lockfile.Save(oldPath, baseline); err != nil {
		t.Fatal(err)
	}
	if err := lockfile.Save(newPath, candidate); err != nil {
		t.Fatal(err)
	}
	p := policy.Policy{
		SchemaVersion: "1", Status: "approved", ServerImageDigest: digestA, EvidenceDigest: digestA,
		Files:            []policy.FileRule{{Path: "/fixtures/public.txt", Access: "read"}},
		RequiredControls: []string{"filesystem", "network", "process"}, ApprovedBy: "reviewer",
	}
	if err := policy.Save(policyPath, p); err != nil {
		t.Fatal(err)
	}
	if got := run([]string{"diff", "--from", oldPath, "--to", newPath}); got != 2 {
		t.Fatalf("diff exit code %d", got)
	}
	if got := run([]string{"policy", "assess", "--policy", policyPath, "--lock", newPath}); got != 2 {
		t.Fatalf("assessment exit code %d", got)
	}
	if got := run([]string{"observe"}); got != 5 {
		t.Fatalf("unsafe observe exit code %d", got)
	}
}

func TestAutoApproveNarrowerDiff(t *testing.T) {
	digestA := "sha256:" + strings.Repeat("a", 64)
	digestB := "sha256:" + strings.Repeat("b", 64)
	zero := 0
	baseline := lockfile.Lock{
		SchemaVersion:  "1",
		Server:         lockfile.Server{ImageDigest: digestA, Entrypoint: []string{"/app/server"}},
		Protocol:       lockfile.Protocol{Version: "2026-07-28", Transport: "stdio"},
		ScenarioSuite:  lockfile.ScenarioSuite{Digest: digestA, FixtureDigest: digestA, Completed: 1, Total: 1},
		Environment:    lockfile.Environment{ImageDigest: digestA, Kernel: "linux", Arch: "amd64"},
		Observer:       lockfile.Observer{Backend: "test", Version: "1", LostEvents: &zero, Status: "complete"},
		Observations:   []lockfile.Observation{{Kind: "file.read", Target: "/fixtures/public.txt", Outcome: "allowed", Scenario: "read", Count: 1}},
		EvidenceDigest: digestA,
	}

	// Updated image with strictly identical permissions
	updated := baseline
	updated.Server.ImageDigest = digestB

	root := t.TempDir()
	oldPath := filepath.Join(root, "old.lock")
	newPath := filepath.Join(root, "new.lock")
	if err := lockfile.Save(oldPath, baseline); err != nil {
		t.Fatal(err)
	}
	if err := lockfile.Save(newPath, updated); err != nil {
		t.Fatal(err)
	}

	// Strict diff requires identity review -> exit code 2
	if got := run([]string{"diff", "--from", oldPath, "--to", newPath}); got != 2 {
		t.Fatalf("expected strict diff to require review (2), got %d", got)
	}

	// Auto-approve narrower diff succeeds with exit code 0
	if got := run([]string{"diff", "--from", oldPath, "--to", newPath, "--auto-approve-narrower"}); got != 0 {
		t.Fatalf("expected auto-approve narrower to exit 0, got %d", got)
	}
}

func TestBadgeCommand(t *testing.T) {
	digestA := "sha256:" + strings.Repeat("a", 64)
	zero := 0
	lock := lockfile.Lock{
		SchemaVersion:  "1",
		Server:         lockfile.Server{ImageDigest: digestA, Entrypoint: []string{"/app/server"}},
		Protocol:       lockfile.Protocol{Version: "2026-07-28", Transport: "stdio"},
		ScenarioSuite:  lockfile.ScenarioSuite{Digest: digestA, FixtureDigest: digestA, Completed: 1, Total: 1},
		Environment:    lockfile.Environment{ImageDigest: digestA, Kernel: "linux", Arch: "amd64"},
		Observer:       lockfile.Observer{Backend: "test", Version: "1", LostEvents: &zero, Status: "complete"},
		Observations:   []lockfile.Observation{{Kind: "file.read", Target: "/fixtures/public.txt", Outcome: "allowed", Scenario: "read", Count: 1}},
		EvidenceDigest: digestA,
	}

	root := t.TempDir()
	lockPath := filepath.Join(root, "behavior.lock")
	if err := lockfile.Save(lockPath, lock); err != nil {
		t.Fatal(err)
	}

	if got := run([]string{"badge", "--lock", lockPath}); got != 0 {
		t.Fatalf("expected badge command to exit 0, got %d", got)
	}
}

func TestObserveWithEmulatedBackend(t *testing.T) {
	root := t.TempDir()
	cfgPath := filepath.Join(root, "config.json")
	outLock := filepath.Join(root, "behavior.lock")

	c := config.Config{
		SchemaVersion: "1",
		Image:         "sha256:" + strings.Repeat("a", 64),
		Entrypoint:    []string{"/app/server"},
		ProtocolMode:  "modern",
		FixtureMounts: []config.FixtureMount{{Source: root, Target: "/fixtures"}},
		Scenarios: []mcpclient.Scenario{
			{
				Name:       "test-scenario",
				Tool:       "read",
				Arguments:  json.RawMessage(`{}`),
				ExpectText: "ok",
			},
		},
	}
	b, _ := c.MarshalCanonical()
	if err := os.WriteFile(cfgPath, b, 0644); err != nil {
		t.Fatal(err)
	}

	if got := run([]string{"observe", "--config", cfgPath, "--out", outLock, "--backend", "emulated"}); got != 0 {
		t.Fatalf("expected observe to exit 0, got %d", got)
	}

	l, err := lockfile.Load(outLock)
	if err != nil {
		t.Fatalf("failed to load emitted lockfile: %v", err)
	}
	if !l.Complete() {
		t.Errorf("expected complete lockfile")
	}
}

// captureStdout runs fn with os.Stdout redirected to a pipe and returns what was written.
func captureStdout(t *testing.T, fn func()) string {
	t.Helper()
	old := os.Stdout
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	os.Stdout = w
	fn()
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	os.Stdout = old
	var buf bytes.Buffer
	if _, err := io.Copy(&buf, r); err != nil {
		t.Fatal(err)
	}
	if err := r.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.String()
}

func TestDiffJsonReport(t *testing.T) {
	digestA := "sha256:" + strings.Repeat("a", 64)
	digestB := "sha256:" + strings.Repeat("b", 64)
	zero := 0
	baseline := lockfile.Lock{
		SchemaVersion:  "1",
		Server:         lockfile.Server{ImageDigest: digestA, Entrypoint: []string{"/app/server"}},
		Protocol:       lockfile.Protocol{Version: "2026-07-28", Transport: "stdio"},
		ScenarioSuite:  lockfile.ScenarioSuite{Digest: digestA, FixtureDigest: digestA, Completed: 1, Total: 1},
		Environment:    lockfile.Environment{ImageDigest: digestA, Kernel: "linux", Arch: "amd64"},
		Observer:       lockfile.Observer{Backend: "test", Version: "1", LostEvents: &zero, Status: "complete"},
		Observations:   []lockfile.Observation{{Kind: "file.read", Target: "/fixtures/public.txt", Outcome: "allowed", Scenario: "read", Count: 1}},
		EvidenceDigest: digestA,
	}
	candidate := baseline
	candidate.Server.ImageDigest = digestB
	candidate.EvidenceDigest = digestB
	candidate.Observations = append([]lockfile.Observation(nil), baseline.Observations...)
	candidate.Observations = append(candidate.Observations, lockfile.Observation{Kind: "file.read", Target: "/fixtures/secret.txt", Outcome: "allowed", Scenario: "read", Count: 1})

	root := t.TempDir()
	oldPath := filepath.Join(root, "old.lock")
	newPath := filepath.Join(root, "new.lock")
	if err := lockfile.Save(oldPath, baseline); err != nil {
		t.Fatal(err)
	}
	if err := lockfile.Save(newPath, candidate); err != nil {
		t.Fatal(err)
	}

	// Candidate added an unapproved capability: exit code 2 with status "review".
	got := run([]string{"diff", "--from", oldPath, "--to", newPath, "--json"})
	if got != 2 {
		t.Fatalf("expected diff --json added-capability exit code 2, got %d", got)
	}
	stdout := captureStdout(t, func() { _ = run([]string{"diff", "--from", oldPath, "--to", newPath, "--json"}) })
	var report struct {
		Comparable   bool   `json:"comparable"`
		Status       string `json:"status"`
		AddedCount   int    `json:"addedCount"`
		RemovedCount int    `json:"removedCount"`
		Added        []struct {
			Kind    string `json:"kind"`
			Target  string `json:"target"`
			Outcome string `json:"outcome"`
		} `json:"added"`
	}
	if err := json.Unmarshal([]byte(stdout), &report); err != nil {
		t.Fatalf("decoding diff JSON report: %v\n%s", err, stdout)
	}
	if !report.Comparable || report.Status != "review" || report.AddedCount != 1 || len(report.Added) != 1 || report.Added[0].Target != "/fixtures/secret.txt" {
		t.Fatalf("unexpected diff JSON report: %+v", report)
	}

	// Scans that cannot be compared: status "incomplete" with exit code 4.
	mismatch := baseline
	mismatch.Observer.Backend = "other-backend"
	mismatchPath := filepath.Join(root, "mismatch.lock")
	if err := lockfile.Save(mismatchPath, mismatch); err != nil {
		t.Fatal(err)
	}
	if got := run([]string{"diff", "--from", oldPath, "--to", mismatchPath, "--json"}); got != 4 {
		t.Fatalf("expected diff --json incomplete exit code 4, got %d", got)
	}
	stdout = captureStdout(t, func() { _ = run([]string{"diff", "--from", oldPath, "--to", mismatchPath, "--json"}) })
	var incomplete struct {
		Status string `json:"status"`
	}
	if err := json.Unmarshal([]byte(stdout), &incomplete); err != nil {
		t.Fatalf("decoding diff JSON report: %v\n%s", err, stdout)
	}
	if incomplete.Status != "incomplete" {
		t.Fatalf("expected incomplete status, got %q", incomplete.Status)
	}

	// New artifact digest with identical permissions and auto-approval: status "pass".
	updated := baseline
	updated.Server.ImageDigest = digestB
	updated.EvidenceDigest = digestB
	updatedPath := filepath.Join(root, "updated.lock")
	if err := lockfile.Save(updatedPath, updated); err != nil {
		t.Fatal(err)
	}
	if got := run([]string{"diff", "--from", oldPath, "--to", updatedPath, "--json", "--auto-approve-narrower"}); got != 0 {
		t.Fatalf("expected diff --json auto-approve pass exit code 0, got %d", got)
	}
	stdout = captureStdout(t, func() {
		_ = run([]string{"diff", "--from", oldPath, "--to", updatedPath, "--json", "--auto-approve-narrower"})
	})
	var passed struct {
		Status              string `json:"status"`
		AddedCount          int    `json:"addedCount"`
		AutoApproveNarrower bool   `json:"autoApproveNarrower"`
	}
	if err := json.Unmarshal([]byte(stdout), &passed); err != nil {
		t.Fatalf("decoding diff JSON report: %v\n%s", err, stdout)
	}
	if passed.Status != "pass" || passed.AddedCount != 0 || !passed.AutoApproveNarrower {
		t.Fatalf("unexpected diff JSON report: %+v", passed)
	}
}

func TestBadgeJsonReport(t *testing.T) {
	digestA := "sha256:" + strings.Repeat("a", 64)
	zero := 0
	lock := lockfile.Lock{
		SchemaVersion:  "1",
		Server:         lockfile.Server{ImageDigest: digestA, Entrypoint: []string{"/app/server"}},
		Protocol:       lockfile.Protocol{Version: "2026-07-28", Transport: "stdio"},
		ScenarioSuite:  lockfile.ScenarioSuite{Digest: digestA, FixtureDigest: digestA, Completed: 1, Total: 1},
		Environment:    lockfile.Environment{ImageDigest: digestA, Kernel: "linux", Arch: "amd64"},
		Observer:       lockfile.Observer{Backend: "test", Version: "1", LostEvents: &zero, Status: "complete"},
		Observations:   []lockfile.Observation{{Kind: "file.read", Target: "/fixtures/public.txt", Outcome: "allowed", Scenario: "read", Count: 1}},
		EvidenceDigest: digestA,
	}

	root := t.TempDir()
	lockPath := filepath.Join(root, "behavior.lock")
	if err := lockfile.Save(lockPath, lock); err != nil {
		t.Fatal(err)
	}

	if got := run([]string{"badge", "--lock", lockPath, "--json"}); got != 0 {
		t.Fatalf("expected badge --json exit code 0, got %d", got)
	}
	stdout := captureStdout(t, func() { _ = run([]string{"badge", "--lock", lockPath, "--json"}) })
	var report badgeReport
	if err := json.Unmarshal([]byte(stdout), &report); err != nil {
		t.Fatalf("decoding badge JSON report: %v\n%s", err, stdout)
	}
	if !report.Complete || report.Backend != "test" || report.ScenariosCompleted != 1 || report.ScenariosTotal != 1 || report.FileReads != 1 || report.NetworkConnects != 0 || report.Processes != 0 || report.EvidenceDigest != digestA {
		t.Fatalf("unexpected badge JSON report: %+v", report)
	}
}

func TestPolicyCommandsJson(t *testing.T) {
	digestA := "sha256:" + strings.Repeat("a", 64)
	digestB := "sha256:" + strings.Repeat("b", 64)
	zero := 0
	baseline := lockfile.Lock{
		SchemaVersion:  "1",
		Server:         lockfile.Server{ImageDigest: digestA, Entrypoint: []string{"/app/server"}},
		Protocol:       lockfile.Protocol{Version: "2026-07-28", Transport: "stdio"},
		ScenarioSuite:  lockfile.ScenarioSuite{Digest: digestA, FixtureDigest: digestA, Completed: 1, Total: 1},
		Environment:    lockfile.Environment{ImageDigest: digestA, Kernel: "linux", Arch: "amd64"},
		Observer:       lockfile.Observer{Backend: "test", Version: "1", LostEvents: &zero, Status: "complete"},
		Observations:   []lockfile.Observation{{Kind: "file.read", Target: "/fixtures/public.txt", Outcome: "allowed", Scenario: "read", Count: 1}},
		EvidenceDigest: digestA,
	}
	candidate := baseline
	candidate.Server.ImageDigest = digestB
	candidate.EvidenceDigest = digestB
	candidate.Observations = append([]lockfile.Observation(nil), baseline.Observations...)
	candidate.Observations = append(candidate.Observations, lockfile.Observation{Kind: "file.read", Target: "/fixtures/secret.txt", Outcome: "allowed", Scenario: "read", Count: 1})

	root := t.TempDir()
	oldPath := filepath.Join(root, "old.lock")
	newPath := filepath.Join(root, "new.lock")
	proposedPath := filepath.Join(root, "proposed-policy.json")
	approvedPath := filepath.Join(root, "approved-policy.json")
	if err := lockfile.Save(oldPath, baseline); err != nil {
		t.Fatal(err)
	}
	if err := lockfile.Save(newPath, candidate); err != nil {
		t.Fatal(err)
	}
	p := policy.Policy{
		SchemaVersion: "1", Status: "approved", ServerImageDigest: digestA, EvidenceDigest: digestA,
		Files:            []policy.FileRule{{Path: "/fixtures/public.txt", Access: "read"}},
		RequiredControls: []string{"filesystem", "network", "process"}, ApprovedBy: "reviewer",
	}
	if err := policy.Save(approvedPath, p); err != nil {
		t.Fatal(err)
	}

	// Propose: JSON output carries the proposed policy.
	if got := run([]string{"policy", "propose", "--lock", oldPath, "--out", proposedPath, "--json"}); got != 0 {
		t.Fatalf("expected policy propose --json exit code 0, got %d", got)
	}
	stdout := captureStdout(t, func() { _ = run([]string{"policy", "propose", "--lock", oldPath, "--out", proposedPath, "--json"}) })
	var proposed policy.Policy
	if err := json.Unmarshal([]byte(stdout), &proposed); err != nil {
		t.Fatalf("decoding proposed policy JSON: %v\n%s", err, stdout)
	}
	if proposed.Status != "proposed" || proposed.ServerImageDigest != digestA {
		t.Fatalf("unexpected proposed policy JSON: %+v", proposed)
	}

	// Assess: JSON output carries the assessment with unapproved capabilities.
	if got := run([]string{"policy", "assess", "--policy", approvedPath, "--lock", newPath, "--json"}); got != 2 {
		t.Fatalf("expected policy assess --json unapproved exit code 2, got %d", got)
	}
	stdout = captureStdout(t, func() { _ = run([]string{"policy", "assess", "--policy", approvedPath, "--lock", newPath, "--json"}) })
	var assessment policy.Assessment
	if err := json.Unmarshal([]byte(stdout), &assessment); err != nil {
		t.Fatalf("decoding policy assessment JSON: %v\n%s", err, stdout)
	}
	if len(assessment.Unapproved) != 1 || assessment.Unapproved[0].Target != "/fixtures/secret.txt" {
		t.Fatalf("unexpected policy assessment JSON: %+v", assessment)
	}
}

func TestVersionAndHelpCommands(t *testing.T) {
	stdout := captureStdout(t, func() {
		if got := run([]string{"version"}); got != 0 {
			t.Fatalf("expected version exit code 0, got %d", got)
		}
	})
	if !strings.Contains(stdout, version) {
		t.Fatalf("expected version output to contain %q, got %q", version, stdout)
	}

	for _, flag := range [][]string{{"help"}, {"--help"}, {"-h"}} {
		if got := run(flag); got != 0 {
			t.Fatalf("expected %v to exit 0, got %d", flag, got)
		}
	}

	if got := run([]string{}); got != 3 {
		t.Fatalf("expected empty args to exit 3, got %d", got)
	}

	if got := run([]string{"invalid_command_xyz"}); got != 3 {
		t.Fatalf("expected unknown command to exit 3, got %d", got)
	}
}

func TestValidateCommand(t *testing.T) {
	root := t.TempDir()
	validPath := filepath.Join(root, "valid.lock")
	incompletePath := filepath.Join(root, "incomplete.lock")

	digest := "sha256:" + strings.Repeat("a", 64)
	zero := 0
	one := 1

	completeLock := lockfile.Lock{
		SchemaVersion:  "1",
		Server:         lockfile.Server{ImageDigest: digest, Entrypoint: []string{"/app/server"}},
		Protocol:       lockfile.Protocol{Version: "2026-07-28", Transport: "stdio"},
		ScenarioSuite:  lockfile.ScenarioSuite{Digest: digest, FixtureDigest: digest, Completed: 1, Total: 1},
		Environment:    lockfile.Environment{ImageDigest: digest, Kernel: "linux", Arch: "amd64"},
		Observer:       lockfile.Observer{Backend: "test", Version: "1", LostEvents: &zero, Status: "complete"},
		Observations:   []lockfile.Observation{{Kind: "file.read", Target: "/fixtures/public.txt", Outcome: "allowed", Scenario: "read", Count: 1}},
		EvidenceDigest: digest,
	}

	if err := lockfile.Save(validPath, completeLock); err != nil {
		t.Fatal(err)
	}

	// 1. Valid complete lockfile exits 0
	stdout := captureStdout(t, func() {
		if got := run([]string{"validate", "--lock", validPath}); got != 0 {
			t.Fatalf("expected validate complete lockfile to exit 0, got %d", got)
		}
	})
	if !strings.Contains(stdout, "valid complete lockfile") {
		t.Fatalf("expected output 'valid complete lockfile', got %q", stdout)
	}

	// 2. Incomplete lockfile exits 4
	incompleteLock := completeLock
	incompleteLock.Observer.Status = "incomplete"
	incompleteLock.Observer.LostEvents = &one
	if err := lockfile.Save(incompletePath, incompleteLock); err != nil {
		t.Fatal(err)
	}
	if got := run([]string{"validate", "--lock", incompletePath}); got != 4 {
		t.Fatalf("expected validate incomplete lockfile to exit 4, got %d", got)
	}

	// 3. Missing flags or nonexistent file exits 3
	if got := run([]string{"validate"}); got != 3 {
		t.Fatalf("expected validate without flags to exit 3, got %d", got)
	}
	if got := run([]string{"validate", "--lock", filepath.Join(root, "nonexistent.lock")}); got != 3 {
		t.Fatalf("expected validate nonexistent file to exit 3, got %d", got)
	}
}

func TestInitCommand(t *testing.T) {
	root := t.TempDir()
	outConfig := filepath.Join(root, "starter-config.json")
	customImage := "sha256:" + strings.Repeat("c", 64)

	if got := run([]string{"init", "--image", customImage, "--out", outConfig}); got != 0 {
		t.Fatalf("expected init command to exit 0, got %d", got)
	}

	c, err := config.Load(outConfig)
	if err != nil {
		t.Fatalf("loading initialized config: %v", err)
	}
	if c.Image != customImage {
		t.Fatalf("expected image %q, got %q", customImage, c.Image)
	}
	if len(c.Scenarios) == 0 {
		t.Fatalf("expected starter scenarios to be generated")
	}
}

func TestScenarioCommandValidation(t *testing.T) {
	if got := run([]string{"scenario"}); got != 3 {
		t.Fatalf("expected scenario without subcommand to exit 3, got %d", got)
	}
	if got := run([]string{"scenario", "unknown"}); got != 3 {
		t.Fatalf("expected scenario unknown to exit 3, got %d", got)
	}
	if got := run([]string{"scenario", "check"}); got != 3 {
		t.Fatalf("expected scenario check without --config to exit 3, got %d", got)
	}
	if got := run([]string{"scenario", "generate"}); got != 3 {
		t.Fatalf("expected scenario generate without arguments to exit 3, got %d", got)
	}
}
