import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const apiDir = path.join(webRoot, "src/app/api");
const apiBackup = path.join(webRoot, ".api_backup");
const outDir = path.join(webRoot, "out");

let apiMoved = false;

try {
  // Recover from an interrupted prior run where src/app/api stayed in .api_backup.
  if (!fs.existsSync(apiDir) && fs.existsSync(apiBackup)) {
    fs.renameSync(apiBackup, apiDir);
  }

  if (fs.existsSync(apiDir)) {
    fs.rmSync(apiBackup, { recursive: true, force: true });
    fs.renameSync(apiDir, apiBackup);
    apiMoved = true;
    console.log("Temporarily moved app/api for static export");
  }

  fs.rmSync(outDir, { recursive: true, force: true });

  const repoRoot = path.resolve(webRoot, "../..");
  const rootCnamePath = path.join(repoRoot, "CNAME");
  const hasCustomDomain = fs.existsSync(rootCnamePath) && fs.readFileSync(rootCnamePath, "utf-8").trim().length > 0;
  const customDomain = hasCustomDomain ? fs.readFileSync(rootCnamePath, "utf-8").trim() : "";
  const fullRepo = process.env.GITHUB_REPOSITORY || "Codexia-afk/mcp_lock";
  const [owner = "Codexia-afk", repoName = "mcp_lock"] = fullRepo.split("/");
  const basePath = hasCustomDomain ? "" : `/${repoName}`;
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (hasCustomDomain ? `https://${customDomain}` : `https://${owner.toLowerCase()}.github.io/${repoName}`);

  console.log(`Building static export (customDomain: "${customDomain}", basePath: "${basePath}", siteUrl: "${siteUrl}")...`);
  const nextCli = require.resolve("next/dist/bin/next");
  execFileSync(process.execPath, [nextCli, "build"], {
    cwd: webRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_STATIC_EXPORT: "true",
      NEXT_PUBLIC_BASE_PATH: basePath,
      NEXT_PUBLIC_SITE_URL: siteUrl,
    },
  });

  const nojekyllPath = path.join(outDir, ".nojekyll");
  fs.writeFileSync(nojekyllPath, "");
  if (hasCustomDomain) {
    const cnamePath = path.join(outDir, "CNAME");
    fs.writeFileSync(cnamePath, `${customDomain}\n`);
    console.log(`Created out/CNAME (${customDomain}) and out/.nojekyll`);
  } else {
    console.log("Created out/.nojekyll (default github.io deployment)");
  }
  console.log("Static export for GitHub Pages completed successfully in out/");
} finally {
  if (apiMoved && fs.existsSync(apiBackup)) {
    fs.renameSync(apiBackup, apiDir);
    console.log("Restored app/api directory");
  }
}
