import { existsSync, readFileSync } from "node:fs";

const FALLBACK_HTML = `<!doctype html>
<html lang="en" data-app="traders-receipts">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#050506" />
  <title>Traders Receipts App</title>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <div id="app"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

const FALLBACK_CSS = `
html,body,#app{margin:0;min-height:100%;background:#050506;color:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif}
body{min-height:100vh}
`;

const FALLBACK_JS = `
const root=document.getElementById("app");
if(root){
  root.innerHTML='<main style="min-height:100vh;display:grid;place-items:center;background:#050506;color:#a9adb4;font:12px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.08em">TRADERS RECEIPTS FRONTEND IS SERVED BY THE STATIC BUILD</main>';
}
`;

function builtAsset(path:string,fallback:string):string{
  try{
    return existsSync(path)?readFileSync(path,"utf8"):fallback;
  }catch{
    return fallback;
  }
}

export const APP_HTML = builtAsset("public/index.html",FALLBACK_HTML);
export const APP_CSS = builtAsset("public/styles.css",FALLBACK_CSS);
export const APP_JS = builtAsset("public/app.js",FALLBACK_JS);
