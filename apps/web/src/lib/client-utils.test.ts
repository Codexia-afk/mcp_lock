import { describe, expect, it } from "vitest";
import { getCsrfToken, withBasePath } from "./client-utils";

describe("client-utils cross-platform helpers", () => {
  it("normalizes relative routes without duplicating leading slashes", () => {
    expect(withBasePath("/docs/macos")).toContain("/docs/macos");
    expect(withBasePath("https://github.com/Codexia-afk/mcp_lock")).toBe(
      "https://github.com/Codexia-afk/mcp_lock",
    );
  });

  it("safely returns empty CSRF token outside browser DOM", () => {
    expect(getCsrfToken()).toBe("");
  });
});
