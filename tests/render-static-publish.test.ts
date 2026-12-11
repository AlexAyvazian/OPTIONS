import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_HTML, APP_CSS, APP_JS } from "../src/server/assets.js";

// The existing Render static-site build command writes APP_HTML/CSS/JS over the
// generated public files after npm run build. A prior empty export blanked the site.
const publicAsset = (name: string): string =>
  readFileSync(new URL("../public/" + name, import.meta.url), "utf8");

describe("Render static site publish exports", () => {
  it("preserves the built homepage, not an empty placeholder", () => {
    expect(APP_HTML.length).toBeGreaterThan(1000);
    expect(APP_HTML).toContain("<title>Traders Receipts App</title>");
    expect(APP_HTML).toMatch(/src="\.\/tracker\.js\?v=[^"]+"/);
    expect(APP_HTML).toBe(publicAsset("index.html"));
  });

  it("preserves the actual component-wall styles", () => {
    expect(APP_CSS).toContain(".intelligence-wall");
    expect(APP_CSS).toBe(publicAsset("styles.css"));
  });

  it("preserves the app entrypoint instead of overwriting it with blank JS", () => {
    expect(APP_JS).toContain("mountWorldWatches()");
    expect(APP_JS).toBe(publicAsset("app.js"));
  });
});
