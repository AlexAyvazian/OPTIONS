import { readFileSync } from "node:fs";

// Render's static-site build command imports these values AFTER npm run build
// and writes them into the public/ publish directory. They must therefore be
// the actual generated frontend files, never empty placeholders.
const publicAsset = (filename: string): string =>
  readFileSync(new URL("../../public/" + filename, import.meta.url), "utf8");

export const APP_HTML = publicAsset("index.html");
export const APP_CSS = publicAsset("styles.css");
export const APP_JS = publicAsset("app.js");
