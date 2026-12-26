import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setDbForTests, type SqlDb, type SqlStatement } from "./db";
import {
  createApiKey,
  createDiff,
  createLockfileFromScan,
  createPolicy,
  createProject,
  createServer,
  createUser,
  createWorkspace,
  getLockfileForWorkspace,
  ingestScan,
  listApiKeys,
  listDiffs,
  listLockfiles,
  listPolicies,
  listProjects,
  listScans,
  listServers,
  listWorkspacesForUser,
} from "./queries";
import { computeEvidenceDigest, type Lockfile, type Observation } from "./lockfile";

function createInMemorySqliteAdapter(): SqlDb {
  const sqlite = new DatabaseSync(":memory:");
  const migrationSql = readFileSync(path.resolve(import.meta.dirname, "../../migrations/0001_initial.sql"), "utf8");
  sqlite.exec(migrationSql);

  const makeStatement = (query: string, bound: unknown[] = []): SqlStatement => ({
    bind(...values: unknown[]) {
      return makeStatement(query, values);
    },
    async first<T = Record<string, unknown>>() {
      const row = sqlite.prepare(query).get(...(bound as SQLInputValue[])) as T | undefined;
      return row ?? null;
    },
    async all<T = Record<string, unknown>>() {
      const results = sqlite.prepare(query).all(...(bound as SQLInputValue[])) as T[];
      return { results };
    },
    async run() {
      const info = sqlite.prepare(query).run(...(bound as SQLInputValue[]));
      return { meta: { changes: Number(info.changes ?? 0) } };
    },
  });

  return {
    prepare(query: string) {
      return makeStatement(query);
    },
  };
}

describe("Database and Queries with D1 / SQLite", () => {
  beforeEach(() => {
    setDbForTests(createInMemorySqliteAdapter());
  });

  afterEach(() => {
    setDbForTests(null);
  });

  it("creates a user and workspace, registers projects, servers, scans and lockfiles", async () => {
    const user = await createUser("Alice Developer", "alice@example.com", "hash123");
    expect(user.id).toBeDefined();

    const workspaces = await listWorkspacesForUser(user.id);
    expect(workspaces).toHaveLength(1);
    const ws = workspaces[0];
    expect(ws.name).toContain("Alice Developer");

    const project = await createProject(ws.id, "prod-agent", "Production agent tools");
    expect(project.id).toBeDefined();

    const projects = await listProjects(ws.id);
    expect(projects).toHaveLength(1);

    const imageDigest = `sha256:${"1".repeat(64)}`;
    const server = await createServer(ws.id, project.id, {
      name: "mcp-filesystem",
      packageName: "@modelcontextprotocol/server-filesystem",
      version: "1.0.0",
      source: "npm",
      imageDigest,
    });
    expect(server.id).toBeDefined();

    const observations: Observation[] = [
      { kind: "file.read", target: "/fixtures/public.txt", outcome: "allowed", scenario: "read", count: 1 },
    ];
    const scan = await ingestScan(server.id, imageDigest, "completed", "docker-strace-linux-v1", observations);
    expect(scan.id).toBeDefined();
    expect(scan.complete).toBe(true);

    const scans = await listScans(server.id);
    expect(scans).toHaveLength(1);

    const lock: Lockfile = {
      schemaVersion: "1",
      server: { imageDigest, entrypoint: ["/app/server"] },
      protocol: { version: "2026-07-28", transport: "stdio" },
      scenarioSuite: { digest: imageDigest, fixtureDigest: imageDigest, completed: 1, total: 1 },
      environment: { imageDigest, kernel: "linux", arch: "amd64" },
      observer: { backend: "docker-strace-linux-v1", version: "0.1.0", lostEvents: 0, status: "complete" },
      observations,
      evidenceDigest: computeEvidenceDigest(imageDigest, imageDigest, observations),
    };

    const lockId = await createLockfileFromScan(server.id, "v1.0.0", scan.id, lock);
    expect(lockId).toBeDefined();

    const lockfiles = await listLockfiles(server.id);
    expect(lockfiles).toHaveLength(1);

    const fetchedLock = await getLockfileForWorkspace(lockId, ws.id);
    expect(fetchedLock).toBeDefined();
    expect(fetchedLock?.version).toBe("v1.0.0");
  });

  it("handles diffing and policy lifecycle in the workspace", async () => {
    const user = await createUser("Bob Security", "bob@example.com", "hash456");
    const ws = (await listWorkspacesForUser(user.id))[0];
    const project = await createProject(ws.id, "diff-project");
    const img1 = `sha256:${"a".repeat(64)}`;
    const img2 = `sha256:${"b".repeat(64)}`;

    const server = await createServer(ws.id, project.id, {
      name: "diff-server",
      imageDigest: img1,
    });

    const obs1: Observation[] = [{ kind: "file.read", target: "/fixtures/public.txt", outcome: "allowed", scenario: "s1", count: 1 }];
    const obs2: Observation[] = [
      { kind: "file.read", target: "/fixtures/public.txt", outcome: "allowed", scenario: "s1", count: 1 },
      { kind: "file.read", target: "/fixtures/secret.txt", outcome: "allowed", scenario: "s1", count: 1 },
    ];

    const scan1 = await ingestScan(server.id, img1, "completed", "docker-strace-linux-v1", obs1);
    const scan2 = await ingestScan(server.id, img2, "completed", "docker-strace-linux-v1", obs2);

    const suiteDigest = `sha256:${"0".repeat(64)}`;
    const sandboxEnv = `sha256:${"9".repeat(64)}`;
    const lock1: Lockfile = {
      schemaVersion: "1",
      server: { imageDigest: img1, entrypoint: ["/app/server"] },
      protocol: { version: "2026-07-28", transport: "stdio" },
      scenarioSuite: { digest: suiteDigest, fixtureDigest: suiteDigest, completed: 1, total: 1 },
      environment: { imageDigest: sandboxEnv, kernel: "linux", arch: "amd64" },
      observer: { backend: "docker-strace-linux-v1", version: "0.1.0", lostEvents: 0, status: "complete" },
      observations: obs1,
      evidenceDigest: computeEvidenceDigest(img1, suiteDigest, obs1),
    };
    const lock2: Lockfile = {
      schemaVersion: "1",
      server: { imageDigest: img2, entrypoint: ["/app/server"] },
      protocol: { version: "2026-07-28", transport: "stdio" },
      scenarioSuite: { digest: suiteDigest, fixtureDigest: suiteDigest, completed: 1, total: 1 },
      environment: { imageDigest: sandboxEnv, kernel: "linux", arch: "amd64" },
      observer: { backend: "docker-strace-linux-v1", version: "0.1.0", lostEvents: 0, status: "complete" },
      observations: obs2,
      evidenceDigest: computeEvidenceDigest(img2, suiteDigest, obs2),
    };

    const lockId1 = await createLockfileFromScan(server.id, "v1", scan1.id, lock1);
    const lockId2 = await createLockfileFromScan(server.id, "v2", scan2.id, lock2);

    const { diff, report } = await createDiff(lockId1, lockId2, false);
    expect(diff.comparable).toBe(true);
    expect(report.status).toBe("review");
    expect(report.addedCount).toBe(1);
    expect(await listDiffs(ws.id)).toHaveLength(1);

    const policy = await createPolicy(ws.id, {
      schemaVersion: "1",
      status: "approved",
      serverImageDigest: img1,
      evidenceDigest: lock1.evidenceDigest,
      files: [{ path: "/fixtures/public.txt", access: "read" }],
      network: [],
      executables: [],
      requiredControls: ["filesystem"],
      approvedBy: "bob@example.com",
    });
    expect(policy.id).toBeDefined();

    const policies = await listPolicies(ws.id);
    expect(policies).toHaveLength(1);
    expect(policies[0].status).toBe("approved");

    const apiKey = await createApiKey(user.id, ws.id, "CI Runner");
    expect(apiKey.key).toMatch(/^mcp_lock_/);
    expect(apiKey.record.keyPrefix).toBeDefined();

    const keys = await listApiKeys(user.id, ws.id);
    expect(keys).toHaveLength(1);
  });
});
