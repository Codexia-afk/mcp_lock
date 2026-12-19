"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { fetchJsonSafe, isStaticExport } from "@/lib/client-utils";

export function SampleWorkspaceButton() {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const onLoad = async () => {
    setBusy(true);
    setError(null);
    try {
      if (isStaticExport) {
        router.push("/app/scans/sample-scan-001");
        return;
      }
      const { ok, data } = await fetchJsonSafe<{ workspaceId?: string; error?: { message?: string } }>(
        "/api/sample-workspace",
        { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({}) },
      );
      if (!ok) {
        setError(data?.error?.message ?? "Could not load sample workspace");
        return;
      }
      router.push(`/app?workspaceId=${data?.workspaceId ?? ""}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <button type="button" onClick={onLoad} disabled={busy} className="inline-flex h-11 items-center rounded-lg border border-line bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:bg-inset disabled:opacity-50">
        {busy ? "Loading sample workspace…" : "Load sample workspace"}
      </button>
      {error ? <p className="text-xs text-critical">{error}</p> : null}
    </div>
  );
}
