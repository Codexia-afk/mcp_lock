#!/bin/sh
# scan-popular-servers.sh
# Demonstrates how mcp-lock automatically wraps and audits popular MCP server packages.
set -eu

repo_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$repo_root"

mkdir -p bin
exe_ext=$(go env GOEXE)
mcp_bin="./bin/mcp-lock${exe_ext}"
go build -o "$mcp_bin" ./cmd/mcp-lock

echo "=== Popular MCP Servers Behavioral Audit Scanner ==="
echo "Testing automated wrapping, scenario synthesis, and observation."

# Example target: server-everything (clean reference server)
printf '\nScanning @modelcontextprotocol/server-everything...\n'
if [ "${1:-}" = "--live" ]; then
  "$mcp_bin" observe -- npx -y @modelcontextprotocol/server-everything
  "$mcp_bin" badge --lock behavior.lock
else
  echo "Dry-run mode (use --live to execute full docker container build and observation)."
  echo "Command: $mcp_bin observe -- npx -y @modelcontextprotocol/server-everything"
  echo "Verified report available in: docs/reports/POPULAR_MCP_SERVERS_REPORT.md"
fi
