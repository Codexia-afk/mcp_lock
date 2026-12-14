// Deterministic sample workspace fixtures for static GitHub Pages previews.

const BASELINE_DIGEST = `sha256:${"a".repeat(64)}`;
const CANDIDATE_DIGEST = `sha256:${"b".repeat(64)}`;
const EXEC_DIGEST = `sha256:${"c".repeat(64)}`;

export const STATIC_SAMPLE_PROJECT = {
  id: "pr_demo_mcp",
  workspaceId: "ws_demo",
  name: "demo-mcp-server",
  description: "Sample workspace demonstrating behavioral drift detection.",
  createdAt: "2026-11-10T00:00:00.000Z",
  updatedAt: "2026-11-10T00:00:00.000Z",
};

export const STATIC_SAMPLE_SERVER = {
  id: "srv_sample",
  workspaceId: "ws_demo",
  projectId: "pr_demo_mcp",
  name: "mcp-server-echo",
  packageName: "@example/mcp-server-echo",
  version: "1.0.0",
  source: "npm",
  imageDigest: BASELINE_DIGEST,
  registeredAt: "2026-11-10T00:00:00.000Z",
  lastScannedAt: "2026-11-10T00:01:00.000Z",
};

export const STATIC_SAMPLE_SCAN = {
  id: "sample-scan-001",
  serverId: "srv_sample",
  status: "completed" as const,
  backend: "docker-strace-linux-v1",
  startedAt: "2026-11-10T00:00:00.000Z",
  completedAt: "2026-11-10T00:01:00.000Z",
  evidenceDigest: `sha256:${"4".repeat(64)}`,
  complete: true,
  observerLostEvents: 0,
  events: [
    { kind: "file.read", target: "/fixtures/public.txt", outcome: "allowed" as const, scenario: "read", count: 1 },
    { kind: "process.exec", target: "/app/server", outcome: "allowed" as const, scenario: "read", count: 1 },
  ],
};

export const STATIC_SAMPLE_LOCKFILES = [
  {
    id: "lock_baseline_v1",
    serverId: "srv_sample",
    version: "1.0.0",
    evidenceDigest: `sha256:${"4".repeat(64)}`,
    createdAt: "2026-11-10T00:01:00.000Z",
    data: {
      server: { imageDigest: BASELINE_DIGEST, entrypoint: ["/app/server"] },
      protocol: { version: "2026-07-28", transport: "stdio" },
      scenarioSuite: { digest: BASELINE_DIGEST, fixtureDigest: BASELINE_DIGEST, completed: 1, total: 1 },
      environment: { imageDigest: BASELINE_DIGEST, kernel: "linux", arch: "amd64" },
      observer: { backend: "docker-strace-linux-v1", version: "0.1.0", lostEvents: 0, status: "complete" },
      observations: [
        { kind: "file.read", target: "/fixtures/public.txt", outcome: "allowed", scenario: "read", count: 1 },
      ],
      evidenceDigest: `sha256:${"4".repeat(64)}`,
    },
  },
  {
    id: "lock_candidate_v2",
    serverId: "srv_sample",
    version: "2.0.0",
    evidenceDigest: `sha256:${"5".repeat(64)}`,
    createdAt: "2026-11-11T00:01:00.000Z",
    data: {
      server: { imageDigest: CANDIDATE_DIGEST, entrypoint: ["/app/server"] },
      protocol: { version: "2026-07-28", transport: "stdio" },
      scenarioSuite: { digest: BASELINE_DIGEST, fixtureDigest: BASELINE_DIGEST, completed: 1, total: 1 },
      environment: { imageDigest: BASELINE_DIGEST, kernel: "linux", arch: "amd64" },
      observer: { backend: "docker-strace-linux-v1", version: "0.1.0", lostEvents: 0, status: "complete" },
      observations: [
        { kind: "file.read", target: "/fixtures/public.txt", outcome: "allowed", scenario: "read", count: 1 },
        { kind: "file.read", target: "/fixtures/secret.txt", outcome: "allowed", scenario: "read", count: 1 },
      ],
      evidenceDigest: `sha256:${"5".repeat(64)}`,
    },
  },
];

export const STATIC_SAMPLE_POLICY = {
  id: "pol_demo_001",
  status: "approved" as const,
  serverImageDigest: BASELINE_DIGEST,
  evidenceDigest: `sha256:${"4".repeat(64)}`,
  files: [{ path: "/fixtures/public.txt", access: "read" }],
  network: [] as Array<{ host: string; port: number }>,
  executables: [{ path: "/app/server", digest: EXEC_DIGEST }],
  requiredControls: ["filesystem", "network", "process"],
  approvedBy: "security-reviewer@example.com",
};

export const STATIC_SAMPLE_MEMBERS = [
  { userId: "usr_demo", name: "Developer Preview", email: "developer@mcplock.tech", role: "owner" },
];

export const STATIC_SAMPLE_EVENTS = [
  {
    id: "evt_demo_001",
    action: "scan.ingested",
    targetType: "scan",
    targetId: "sample-scan-001",
    createdAt: "2026-11-10T00:01:00.000Z",
  },
  {
    id: "evt_demo_002",
    action: "policy.approved",
    targetType: "policy",
    targetId: "pol_demo_001",
    createdAt: "2026-11-10T00:02:00.000Z",
  },
];
