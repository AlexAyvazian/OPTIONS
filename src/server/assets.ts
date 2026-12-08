export const APP_HTML = "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n  <meta name=\"color-scheme\" content=\"dark\" />\n  <title>OptionGuard — Options Insight Command Center</title>\n  <link rel=\"stylesheet\" href=\"/styles.css?v=liquid-glass-20261208-2\" />\n  <script src=\"/app.js?v=market-pulse-20261208-1\" defer></script>\n</head>\n<body>\n  <div class=\"shell\">\n    <header class=\"topbar\">\n      <div>\n        <div class=\"eyebrow\">OPTIONGUARD</div>\n        <h1>Options Insight Command Center</h1>\n        <p>Raw evidence first. Insight second. No brokerage connection.</p>\n      </div>\n      <div class=\"badge\">FREE-FIRST DATA STACK</div>\n    </header>\n\n    <main>\n      <section class=\"query-card\">\n        <form id=\"analysis-form\" autocomplete=\"off\">\n          <label>Ticker<input id=\"symbol\" name=\"symbol\" placeholder=\"NVDA\" required /></label>\n          <label>Expiration <span>(optional — auto-selects)</span><input id=\"expiration\" name=\"expiration\" type=\"date\" /></label>\n          <label>Account size <span>(optional)</span><input id=\"accountSize\" name=\"accountSize\" type=\"number\" min=\"1\" step=\"1\" placeholder=\"50000\" /></label>\n          <label>Risk % <span>(max 10)</span><input id=\"riskPct\" name=\"riskPct\" type=\"number\" min=\"0.1\" max=\"10\" step=\"0.1\" placeholder=\"1\" /></label>\n          <label>Social handles <span>(optional)</span><input id=\"social\" name=\"social\" placeholder=\"realDonaldTrump\" /></label>\n          <details class=\"advanced\">\n            <summary>Advanced</summary>\n            <div class=\"advanced-grid\">\n              <label>SEC CIK<input id=\"cik\" name=\"cik\" inputmode=\"numeric\" placeholder=\"Optional\" /></label>\n              <label>Macro series<input id=\"macro\" name=\"macro\" placeholder=\"Defaults: DGS10, VIXCLS, FEDFUNDS\" /></label>\n            </div>\n          </details>\n          <button class=\"analyze-button\" type=\"submit\">Analyze setup</button>\n        </form>\n        <div id=\"request-status\" class=\"request-status\" aria-live=\"polite\"></div>\n      </section>\n\n      <section class=\"panel pulse-dashboard\" id=\"market-pulse\">\n        <div class=\"section-heading\">\n          <div>\n            <div class=\"eyebrow\">MARKET PULSE</div>\n            <h2>Live Catalysts & Global Clock</h2>\n            <p class=\"muted\">Always-on public posts and official government announcements mapped to market topics and watch assets.</p>\n          </div>\n          <div id=\"pulse-status\" class=\"request-status\" aria-live=\"polite\">Loading market pulse…</div>\n        </div>\n\n        <div id=\"world-clocks\" class=\"clock-grid\" aria-label=\"World market clocks\"></div>\n\n        <div class=\"pulse-grid\">\n          <section class=\"pulse-subpanel\">\n            <div class=\"pulse-title-row\">\n              <div><div class=\"eyebrow\">PUBLIC POSTS</div><h3>Live Social Catalysts</h3></div>\n              <strong id=\"social-pulse-severity\">—</strong>\n            </div>\n            <div id=\"truth-social-feed\" class=\"pulse-feed\"></div>\n          </section>\n\n          <section class=\"pulse-subpanel\">\n            <div class=\"pulse-title-row\">\n              <div><div class=\"eyebrow\">OFFICIAL SOURCES</div><h3>Government & Agency Announcements</h3></div>\n              <span id=\"government-feed-count\" class=\"muted\">—</span>\n            </div>\n            <div id=\"government-feed\" class=\"pulse-feed\"></div>\n          </section>\n        </div>\n\n        <div class=\"spiderweb-grid\">\n          <section class=\"pulse-subpanel spiderweb-card\">\n            <div class=\"eyebrow\">SOCIAL SPIDERWEB</div>\n            <h3>Post → Topic → Market Exposure</h3>\n            <svg id=\"social-spiderweb\" class=\"spiderweb\" viewBox=\"0 0 620 360\" role=\"img\" aria-label=\"Social catalyst network\"></svg>\n          </section>\n          <section class=\"pulse-subpanel spiderweb-card\">\n            <div class=\"eyebrow\">GOVERNMENT SPIDERWEB</div>\n            <h3>Agency → Announcement → Topic → Market Exposure</h3>\n            <svg id=\"government-spiderweb\" class=\"spiderweb\" viewBox=\"0 0 620 360\" role=\"img\" aria-label=\"Government announcement network\"></svg>\n          </section>\n        </div>\n\n        <section class=\"pulse-subpanel x-live-panel\">\n          <div class=\"pulse-title-row\">\n            <div><div class=\"eyebrow\">LIVE X</div><h3>Public Timelines</h3></div>\n            <span class=\"muted\">Official X embedded timelines</span>\n          </div>\n          <div class=\"x-timeline-grid\">\n            <div class=\"x-timeline-card\">\n              <strong>@realDonaldTrump</strong>\n              <a class=\"twitter-timeline\" data-height=\"380\" data-theme=\"dark\" data-chrome=\"noheader nofooter transparent\" href=\"https://twitter.com/realDonaldTrump\">Posts by @realDonaldTrump</a>\n            </div>\n            <div class=\"x-timeline-card\">\n              <strong>@federalreserve</strong>\n              <a class=\"twitter-timeline\" data-height=\"380\" data-theme=\"dark\" data-chrome=\"noheader nofooter transparent\" href=\"https://twitter.com/federalreserve\">Posts by @federalreserve</a>\n            </div>\n            <div class=\"x-timeline-card\">\n              <strong>@SECGov</strong>\n              <a class=\"twitter-timeline\" data-height=\"380\" data-theme=\"dark\" data-chrome=\"noheader nofooter transparent\" href=\"https://twitter.com/SECGov\">Posts by @SECGov</a>\n            </div>\n            <div class=\"x-timeline-card\">\n              <strong>@USTreasury</strong>\n              <a class=\"twitter-timeline\" data-height=\"380\" data-theme=\"dark\" data-chrome=\"noheader nofooter transparent\" href=\"https://twitter.com/USTreasury\">Posts by @USTreasury</a>\n            </div>\n          </div>\n        </section>\n      </section>\n      <section class=\"scanner-panel\" id=\"market-scanner\">\n        <div class=\"section-heading\">\n          <div>\n            <div class=\"eyebrow\">DAILY SCANNER ADD-ON</div>\n            <h2>Bullish / Bearish Market Scanner</h2>\n            <p class=\"muted\">Latest available stocks and futures load automatically and refresh every 5 minutes. Open only the setups worth a deeper look.</p>\n          </div>\n          <div class=\"scanner-controls\" role=\"group\" aria-label=\"Market scanner scope\">\n            <button class=\"scanner-button\" type=\"button\" data-scope=\"all\">Scan all</button>\n            <button class=\"scanner-button secondary-button\" type=\"button\" data-scope=\"stocks\">Stocks</button>\n            <button class=\"scanner-button secondary-button\" type=\"button\" data-scope=\"futures\">Futures</button>\n          </div>\n        </div>\n        <div id=\"scanner-status\" class=\"request-status\" aria-live=\"polite\">Loading latest available market data…</div>\n        <div class=\"scanner-summary\">\n          <div class=\"metric\"><span>Bullish</span><strong id=\"scanner-bullish-count\">—</strong></div>\n          <div class=\"metric\"><span>Bearish</span><strong id=\"scanner-bearish-count\">—</strong></div>\n          <div class=\"metric\"><span>Neutral</span><strong id=\"scanner-neutral-count\">—</strong></div>\n          <div class=\"metric\"><span>Failed symbols</span><strong id=\"scanner-failure-count\">—</strong></div>\n        </div>\n        <div class=\"scanner-columns\">\n          <div>\n            <h3 class=\"scan-heading scan-bullish\">Bullish today</h3>\n            <div id=\"scanner-bullish\" class=\"stack\"></div>\n          </div>\n          <div>\n            <h3 class=\"scan-heading scan-bearish\">Bearish today</h3>\n            <div id=\"scanner-bearish\" class=\"stack\"></div>\n          </div>\n          <div>\n            <h3 class=\"scan-heading\">Neutral / unclear</h3>\n            <div id=\"scanner-neutral\" class=\"stack\"></div>\n          </div>\n        </div>\n        <div id=\"scanner-failures\" class=\"scanner-failures\"></div>\n        <p id=\"scanner-method\" class=\"muted scanner-method\"></p>\n      </section>\n\n\n      <section class=\"provider-section\">\n        <div class=\"section-heading\">\n          <div><div class=\"eyebrow\">CONNECTIONS</div><h2>Evidence sources</h2></div>\n          <div id=\"configured-count\" class=\"muted\"></div>\n        </div>\n        <div id=\"provider-status\" class=\"provider-grid\"></div>\n      </section>\n\n      <section id=\"analysis-results\" class=\"hidden\">\n        <section class=\"panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">RAW SOURCE VIEW</div><h2>What the sources actually reported</h2></div>\n            <div id=\"generated-at\" class=\"muted\"></div>\n          </div>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>Source bias</span><strong id=\"bias-value\">—</strong></div>\n            <div class=\"metric\"><span>Source confidence</span><strong id=\"confidence-value\">—</strong></div>\n            <div class=\"metric\"><span>Conflict</span><strong id=\"conflict-value\">—</strong></div>\n            <div class=\"metric\"><span>Auto expiration</span><strong id=\"selected-expiration\">—</strong></div>\n          </div>\n          <div class=\"table-wrap\">\n            <table>\n              <thead><tr><th>Source</th><th>Category</th><th>Direction</th><th>Strength</th><th>Confidence</th></tr></thead>\n              <tbody id=\"signals-body\"></tbody>\n            </table>\n          </div>\n        </section>\n\n        <section class=\"panel\" id=\"social-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">DIRECT ANNOUNCEMENTS</div><h2>Social / public catalysts</h2></div>\n            <strong id=\"social-severity\">NONE</strong>\n          </div>\n          <p class=\"muted\">The original post stays visible. Topic/ticker mapping is OptionGuard-derived and is not attributed to the author.</p>\n          <div id=\"social-events\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"panel\" id=\"news-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">BREAKING NEWS</div><h2>Deduplicated recent coverage</h2></div>\n            <strong id=\"news-duplicate-count\">0 duplicates removed</strong>\n          </div>\n          <p class=\"muted\">Same syndicated story is merged across providers. Catalyst tags are descriptive; OptionGuard does not invent bullish/bearish direction.</p>\n          <div id=\"news-events\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"decision-card\" id=\"trade-decision\">\n          <div class=\"decision-head\">\n            <div>\n              <div class=\"eyebrow\">OPTIONGUARD INSIGHT</div>\n              <h2 id=\"decision-symbol\">—</h2>\n            </div>\n            <strong id=\"decision-action\" class=\"decision-action\">WAIT</strong>\n          </div>\n          <div class=\"decision-grid\">\n            <div><span>Direction</span><strong id=\"decision-direction\">—</strong></div>\n            <div><span>Entry underlying</span><strong id=\"decision-entry\">—</strong></div>\n            <div><span>Stop / invalidation</span><strong id=\"decision-stop\">—</strong></div>\n            <div><span>Target underlying</span><strong id=\"decision-target\">—</strong></div>\n            <div><span>Contract</span><strong id=\"decision-contract\">—</strong></div>\n            <div><span>Ask / max loss</span><strong id=\"decision-cost\">—</strong></div>\n            <div><span>Breakeven</span><strong id=\"decision-breakeven\">—</strong></div>\n            <div><span>Position size</span><strong id=\"decision-size\">—</strong></div>\n            <div><span>IV expected move</span><strong id=\"decision-expected-move\">—</strong></div>\n            <div><span>Expected range</span><strong id=\"decision-expected-range\">—</strong></div>\n            <div><span>Rough breakeven probability</span><strong id=\"decision-probability\">—</strong></div>\n          </div>\n          <div class=\"split\">\n            <div><h3>Why</h3><div id=\"decision-reasons\" class=\"stack\"></div></div>\n            <div><h3>Warnings / missing</h3><div id=\"decision-warnings\" class=\"stack\"></div></div>\n          </div>\n          <p id=\"decision-probability-method\" class=\"muted\"></p>\n          <div class=\"journal-actions\">\n            <button id=\"live-monitor-toggle\" type=\"button\">Start live context</button>\n            <button id=\"save-journal\" type=\"button\">Save this analysis to journal</button>\n          </div>\n        </section>\n\n        <section class=\"panel\" id=\"live-monitor-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">LIVE CONTEXT</div><h2>Underlying monitor & prompts</h2></div>\n            <strong id=\"live-monitor-status\">OFF</strong>\n          </div>\n          <p class=\"muted\">Finnhub underlying checks run every 15 seconds while enabled. No brokerage or live option execution feed is connected. News/social/technical context refreshes every 5 minutes, capped at 78 refreshes per session to protect free API limits.</p>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>Underlying now</span><strong id=\"live-underlying\">—</strong></div>\n            <div class=\"metric\"><span>Option execution quote</span><strong id=\"live-option\">Not connected</strong></div>\n            <div class=\"metric\"><span>Option spread</span><strong id=\"live-spread\">Not connected</strong></div>\n            <div class=\"metric\"><span>Last check</span><strong id=\"live-checked\">—</strong></div>\n          </div>\n          <div id=\"live-prompts\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"panel\" id=\"journal-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">LOCAL JOURNAL</div><h2>Saved analyses</h2></div>\n            <button id=\"clear-journal\" class=\"secondary-button\" type=\"button\">Clear journal</button>\n          </div>\n          <p class=\"muted\">Saved only in this browser using localStorage. No paid database or external account required.</p>\n          <div id=\"journal-list\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"panel\" id=\"technicals-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">OPTIONGUARD-DERIVED</div><h2>5-minute technical context</h2></div>\n            <strong id=\"technical-trend\">—</strong>\n          </div>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>RSI 14</span><strong id=\"technical-rsi\">—</strong></div>\n            <div class=\"metric\"><span>EMA 9 / 21</span><strong id=\"technical-ema\">—</strong></div>\n            <div class=\"metric\"><span>VWAP</span><strong id=\"technical-vwap\">—</strong></div>\n            <div class=\"metric\"><span>MACD / signal</span><strong id=\"technical-macd\">—</strong></div>\n            <div class=\"metric\"><span>Support</span><strong id=\"technical-support\">—</strong></div>\n            <div class=\"metric\"><span>Resistance</span><strong id=\"technical-resistance\">—</strong></div>\n          </div>\n          <p id=\"technical-method\" class=\"muted\"></p>\n        </section>\n\n        <section class=\"panel\" id=\"options-derived\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">OPTIONS STRUCTURE</div><h2>Historical options structure</h2></div>\n            <span class=\"muted\">Per-source summaries; no cross-provider double counting</span>\n          </div>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>Historical chain sources</span><strong id=\"options-source-count\">0</strong></div>\n            <div class=\"metric\"><span>Median spread</span><strong id=\"options-median-spread\">—</strong></div>\n            <div class=\"metric\"><span>Put/call volume</span><strong id=\"options-pc-volume\">—</strong></div>\n            <div class=\"metric\"><span>Put/call OI</span><strong id=\"options-pc-oi\">—</strong></div>\n          </div>\n          <div id=\"options-source-list\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"panel\" id=\"ownership-derived\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">ACTIVITY — NOT A RECOMMENDATION</div><h2>Insider & congressional activity</h2></div>\n          </div>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>Recent SEC Form 4 / 4-A filings</span><strong id=\"insider-form4\">0</strong></div>\n            <div class=\"metric\"><span>Latest Form 4 filing</span><strong id=\"insider-latest\">—</strong></div>\n            <div class=\"metric\"><span>Senate trades</span><strong id=\"senate-trades\">0</strong></div>\n            <div class=\"metric\"><span>House trades</span><strong id=\"house-trades\">0</strong></div>\n          </div>\n          <p id=\"ownership-detail\" class=\"muted\"></p>\n          <p id=\"congress-attribution\" class=\"muted\"></p>\n        </section>\n\n        <div class=\"split\">\n          <section class=\"panel\"><h2>Freshness gate</h2><div id=\"freshness-list\" class=\"stack\"></div></section>\n          <section class=\"panel\"><h2>Provider failures</h2><div id=\"failures-list\" class=\"stack\"></div></section>\n        </div>\n\n        <section class=\"panel raw-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">RAW DATA</div><h2>Source-by-source payloads</h2></div>\n            <span class=\"muted\">Open any source to inspect the uncollapsed provider payload.</span>\n          </div>\n          <div id=\"raw-evidence\"></div>\n        </section>\n      </section>\n    </main>\n  </div>\n<script async src=\"https://platform.twitter.com/widgets.js\" charset=\"utf-8\"></script>\n</body>\n</html>";
export const APP_CSS = `:root{
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","Helvetica Neue",Inter,system-ui,sans-serif;
  color:#f7f9ff;
  background:#08111f;
  --text:#f7f9ff;
  --muted:rgba(235,241,252,.68);
  --muted-2:rgba(235,241,252,.46);
  --accent:#cbe6ff;
  --accent-strong:#8fcbff;
  --green:#73efbc;
  --red:#ff9aa6;
  --amber:#ffd989;
  --glass-fill:rgba(255,255,255,.070);
  --glass-fill-strong:rgba(255,255,255,.095);
  --glass-stroke:rgba(255,255,255,.26);
  --glass-stroke-inner:rgba(255,255,255,.14);
  --glass-stroke-soft:rgba(255,255,255,.08);
  --shadow-deep:0 28px 85px rgba(0,0,0,.34),0 10px 34px rgba(0,15,40,.20);
  --radius-xl:30px;
  --radius-lg:22px;
  --radius-md:16px;
  color-scheme:dark;
}
*{box-sizing:border-box}
html{min-height:100%;background:#08111f}
body{
  margin:0;
  min-height:100vh;
  color:var(--text);
  background:
    radial-gradient(42rem 32rem at 4% -2%,rgba(98,181,255,.42),transparent 66%),
    radial-gradient(38rem 30rem at 102% 8%,rgba(169,119,255,.30),transparent 66%),
    radial-gradient(32rem 26rem at 42% 45%,rgba(50,219,255,.13),transparent 72%),
    radial-gradient(30rem 24rem at 70% 82%,rgba(92,119,255,.17),transparent 70%),
    linear-gradient(145deg,#0a1730 0%,#07111f 38%,#0b1022 72%,#0a1421 100%);
  background-attachment:fixed;
  -webkit-font-smoothing:antialiased;
  text-rendering:optimizeLegibility;
  letter-spacing:-.01em;
  overflow-x:hidden;
}
body::before{
  content:"";
  position:fixed;
  inset:-15vh -10vw;
  z-index:-2;
  pointer-events:none;
  background:
    radial-gradient(20rem 20rem at 18% 24%,rgba(171,224,255,.18),transparent 68%),
    radial-gradient(24rem 24rem at 82% 32%,rgba(202,157,255,.15),transparent 68%),
    radial-gradient(22rem 22rem at 55% 78%,rgba(90,226,255,.10),transparent 70%);
  filter:blur(34px) saturate(140%);
  animation:glassDrift 18s ease-in-out infinite alternate;
}
body::after{
  content:"";
  position:fixed;
  inset:0;
  z-index:-1;
  pointer-events:none;
  background:
    linear-gradient(120deg,rgba(255,255,255,.018),transparent 34%,rgba(255,255,255,.012) 62%,transparent),
    radial-gradient(circle at 50% 0%,rgba(255,255,255,.05),transparent 36%);
  mix-blend-mode:screen;
}
@keyframes glassDrift{
  from{transform:translate3d(-1.5%,0,0) scale(1)}
  to{transform:translate3d(1.5%,1%,0) scale(1.035)}
}
button,input,summary{font:inherit}
button{-webkit-tap-highlight-color:transparent}
.shell{width:min(1500px,calc(100% - 34px));margin:auto;padding:26px 0 88px}
main{position:relative}
.topbar,.section-heading,.decision-head{display:flex;justify-content:space-between;gap:20px;align-items:flex-start}
.topbar{
  position:relative;
  overflow:hidden;
  padding:22px 24px;
  margin-bottom:6px;
  border:1px solid rgba(255,255,255,.34);
  border-radius:var(--radius-xl);
  background:
    linear-gradient(145deg,rgba(255,255,255,.16),rgba(255,255,255,.055) 34%,rgba(255,255,255,.025) 68%),
    rgba(25,40,63,.20);
  backdrop-filter:blur(42px) saturate(210%) brightness(1.06);
  -webkit-backdrop-filter:blur(42px) saturate(210%) brightness(1.06);
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,.42),
    inset 0 -1px 0 rgba(255,255,255,.07),
    0 0 0 1px rgba(83,153,255,.10),
    0 24px 70px rgba(0,0,0,.27),
    0 0 42px rgba(91,178,255,.10);
}
.topbar::before{
  content:"";
  position:absolute;
  inset:3px;
  border:1px solid rgba(255,255,255,.14);
  border-radius:calc(var(--radius-xl) - 4px);
  pointer-events:none;
}
.topbar::after{
  content:"";
  position:absolute;
  left:7%;
  right:7%;
  top:-1px;
  height:2px;
  pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.82) 24%,rgba(190,230,255,.92) 52%,rgba(228,207,255,.72) 76%,transparent);
  filter:blur(.2px);
  opacity:.72;
}
.eyebrow{
  color:var(--accent);
  font-size:11px;
  font-weight:760;
  letter-spacing:.17em;
  text-shadow:0 0 22px rgba(143,203,255,.34);
}
h1{
  font-size:clamp(30px,4vw,50px);
  line-height:1.04;
  letter-spacing:-.045em;
  margin:6px 0 9px;
  font-weight:720;
  text-shadow:0 1px 22px rgba(0,0,0,.14);
}
h2{font-size:22px;line-height:1.16;letter-spacing:-.025em;margin:4px 0;font-weight:680}
h3{font-size:15px;letter-spacing:-.012em}
p{margin:6px 0}
.muted{color:var(--muted)}
.badge{
  position:relative;
  z-index:2;
  border:1px solid rgba(255,255,255,.28);
  border-radius:999px;
  padding:9px 13px;
  font-size:11px;
  font-weight:700;
  letter-spacing:.04em;
  color:#f2f7ff;
  background:
    linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.05)),
    rgba(255,255,255,.035);
  backdrop-filter:blur(24px) saturate(190%);
  -webkit-backdrop-filter:blur(24px) saturate(190%);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.42),
    inset 0 -1px 0 rgba(255,255,255,.05),
    0 8px 30px rgba(0,0,0,.14),
    0 0 20px rgba(132,194,255,.08);
}

.glass-surface,
.query-card,.provider-section,.panel,.decision-card,.scanner-panel{
  position:relative;
  overflow:hidden;
  margin-top:18px;
  padding:18px;
  border:1px solid var(--glass-stroke);
  border-radius:var(--radius-xl);
  background:
    linear-gradient(145deg,rgba(255,255,255,.115),rgba(255,255,255,.035) 38%,rgba(255,255,255,.016) 68%),
    rgba(18,31,49,.23);
  backdrop-filter:blur(38px) saturate(210%) brightness(1.05);
  -webkit-backdrop-filter:blur(38px) saturate(210%) brightness(1.05);
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,.30),
    inset 0 -1px 0 rgba(255,255,255,.05),
    0 0 0 1px rgba(89,156,255,.055),
    var(--shadow-deep),
    0 0 38px rgba(104,184,255,.055);
  transition:transform .22s ease,border-color .22s ease,box-shadow .22s ease,background .22s ease;
}
.query-card::before,.provider-section::before,.panel::before,.decision-card::before,.scanner-panel::before{
  content:"";
  position:absolute;
  inset:3px;
  border:1px solid var(--glass-stroke-inner);
  border-radius:calc(var(--radius-xl) - 4px);
  pointer-events:none;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.06);
}
.query-card::after,.provider-section::after,.panel::after,.decision-card::after,.scanner-panel::after{
  content:"";
  position:absolute;
  left:7%;
  right:7%;
  top:-1px;
  height:2px;
  pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.68) 28%,rgba(191,228,255,.78) 54%,rgba(221,203,255,.55) 76%,transparent);
  opacity:.52;
  filter:blur(.15px);
}
.query-card:hover,.provider-section:hover,.panel:hover,.decision-card:hover,.scanner-panel:hover{
  border-color:rgba(255,255,255,.36);
  background:
    linear-gradient(145deg,rgba(255,255,255,.135),rgba(255,255,255,.045) 38%,rgba(255,255,255,.018) 68%),
    rgba(19,34,54,.25);
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,.34),
    inset 0 -1px 0 rgba(255,255,255,.06),
    0 0 0 1px rgba(109,179,255,.07),
    0 31px 90px rgba(0,0,0,.34),
    0 0 48px rgba(108,188,255,.08);
}
#analysis-form{position:relative;z-index:2;display:grid;grid-template-columns:repeat(5,minmax(130px,1fr));gap:12px;align-items:end}
label{font-size:12px;font-weight:650;color:rgba(239,245,255,.82)}
label span{font-weight:500;color:var(--muted-2)}
input{
  width:100%;
  height:46px;
  margin-top:7px;
  padding:0 13px;
  border:1px solid rgba(255,255,255,.20);
  border-radius:15px;
  outline:none;
  color:var(--text);
  background:
    linear-gradient(180deg,rgba(255,255,255,.09),rgba(255,255,255,.035)),
    rgba(8,18,30,.20);
  backdrop-filter:blur(24px) saturate(180%);
  -webkit-backdrop-filter:blur(24px) saturate(180%);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.17),
    inset 0 0 0 1px rgba(255,255,255,.025),
    0 8px 22px rgba(0,0,0,.10);
  transition:border-color .18s ease,box-shadow .18s ease,background .18s ease;
}
input::placeholder{color:rgba(234,241,252,.34)}
input:hover{border-color:rgba(255,255,255,.28)}
input:focus{
  border-color:rgba(174,220,255,.64);
  background:
    linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,.045)),
    rgba(10,22,36,.24);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.22),
    0 0 0 3px rgba(115,190,255,.12),
    0 0 28px rgba(106,184,255,.12);
}
.advanced{grid-column:1/-2}
.advanced summary{cursor:pointer;color:var(--muted);font-size:12px}
.advanced-grid{display:grid;grid-template-columns:1fr 2fr;gap:12px;margin-top:10px}

.analyze-button,.scanner-button{
  position:relative;
  isolation:isolate;
  min-height:44px;
  border:1px solid rgba(255,255,255,.38);
  border-radius:16px;
  color:#f9fbff;
  font-weight:760;
  cursor:pointer;
  background:
    linear-gradient(180deg,rgba(255,255,255,.20),rgba(255,255,255,.075)),
    rgba(161,211,255,.12);
  backdrop-filter:blur(24px) saturate(200%);
  -webkit-backdrop-filter:blur(24px) saturate(200%);
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,.54),
    inset 0 -1px 0 rgba(255,255,255,.06),
    0 0 0 1px rgba(121,190,255,.09),
    0 12px 30px rgba(0,0,0,.15),
    0 0 30px rgba(117,193,255,.14);
  text-shadow:0 1px 12px rgba(0,0,0,.28);
  transition:transform .17s ease,filter .17s ease,border-color .17s ease,box-shadow .17s ease;
}
.analyze-button::before,.scanner-button::before{
  content:"";
  position:absolute;
  inset:3px;
  z-index:-1;
  border:1px solid rgba(255,255,255,.14);
  border-radius:12px;
}
.analyze-button:hover,.scanner-button:hover{
  transform:translateY(-1px);
  border-color:rgba(255,255,255,.52);
  filter:brightness(1.06);
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,.62),
    inset 0 -1px 0 rgba(255,255,255,.07),
    0 0 0 1px rgba(130,200,255,.12),
    0 16px 38px rgba(0,0,0,.18),
    0 0 38px rgba(125,199,255,.20);
}
.analyze-button:active,.scanner-button:active{transform:translateY(1px) scale(.995)}
.request-status{position:relative;z-index:2;min-height:18px;margin-top:10px;color:var(--muted);font-size:12px}
.request-status.error{color:var(--red)}

.provider-grid{position:relative;z-index:2;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:14px}
.provider-chip,.metric,.decision-grid>div,.item,.scan-card,.raw-panel details{
  position:relative;
  border:1px solid rgba(255,255,255,.18);
  background:
    linear-gradient(145deg,rgba(255,255,255,.095),rgba(255,255,255,.025) 48%,rgba(255,255,255,.012)),
    rgba(12,24,39,.18);
  backdrop-filter:blur(24px) saturate(185%);
  -webkit-backdrop-filter:blur(24px) saturate(185%);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.16),
    inset 0 -1px 0 rgba(255,255,255,.025),
    0 10px 28px rgba(0,0,0,.10);
}
.provider-chip::before,.metric::before,.decision-grid>div::before,.item::before,.scan-card::before{
  content:"";
  position:absolute;
  inset:2px;
  border:1px solid rgba(255,255,255,.065);
  border-radius:inherit;
  pointer-events:none;
}
.provider-chip{border-radius:17px;padding:12px}
.provider-chip.configured{
  border-color:rgba(115,239,188,.32);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 26px rgba(115,239,188,.055),0 10px 28px rgba(0,0,0,.10);
}
.provider-chip strong{display:block}
.provider-state{font-size:11px;color:var(--muted);margin-top:5px}

.hidden{display:none}
.metrics-grid,.decision-grid{position:relative;z-index:2;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px}
.metric,.decision-grid>div{border-radius:17px;padding:14px}
.metric span,.decision-grid span{display:block;color:var(--muted);font-size:10px;text-transform:uppercase;letter-spacing:.09em}
.metric strong,.decision-grid strong{display:block;margin-top:7px;font-size:17px;letter-spacing:-.02em}

.decision-card{
  border-color:rgba(189,224,255,.33);
  background:
    linear-gradient(145deg,rgba(183,222,255,.13),rgba(255,255,255,.035) 42%,rgba(205,180,255,.04)),
    rgba(18,32,50,.23);
}
.decision-action{font-size:38px;letter-spacing:.025em;text-shadow:0 0 28px currentColor}
.action-enter{color:var(--green)}.action-wait{color:var(--amber)}.action-reject{color:var(--red)}

.split{position:relative;z-index:2;display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
.stack{display:grid;gap:9px;margin-top:10px}
.item{border-radius:16px;padding:12px}
.item-meta{color:var(--muted);font-size:11px;margin-top:5px}

.table-wrap{
  position:relative;
  z-index:2;
  overflow:auto;
  margin-top:14px;
  border:1px solid rgba(255,255,255,.15);
  border-radius:18px;
  background:rgba(7,18,30,.16);
  backdrop-filter:blur(22px) saturate(170%);
  -webkit-backdrop-filter:blur(22px) saturate(170%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.07);
}
table{width:100%;border-collapse:collapse}
th,td{padding:11px;border-bottom:1px solid rgba(255,255,255,.09);text-align:left;font-size:12px}
th{color:var(--muted);font-weight:650;background:rgba(255,255,255,.035)}
.raw-panel summary{cursor:pointer;font-weight:700}
.raw-panel pre{overflow:auto;max-height:520px;font-size:11px;white-space:pre-wrap;color:#e0eafa}
.signal-meter{height:8px;background:rgba(255,255,255,.08);border-radius:99px;overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.32)}

.journal-actions{position:relative;z-index:2;margin-top:14px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
#save-journal,.secondary-button,#live-monitor-toggle,.scan-action{
  position:relative;
  border:1px solid rgba(255,255,255,.20);
  border-radius:15px;
  padding:10px 14px;
  color:#f3f7ff;
  font-weight:680;
  cursor:pointer;
  background:
    linear-gradient(180deg,rgba(255,255,255,.105),rgba(255,255,255,.035)),
    rgba(255,255,255,.025);
  backdrop-filter:blur(22px) saturate(180%);
  -webkit-backdrop-filter:blur(22px) saturate(180%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 8px 22px rgba(0,0,0,.10);
  transition:transform .17s ease,border-color .17s ease,box-shadow .17s ease,background .17s ease;
}
#save-journal:hover,.secondary-button:hover,#live-monitor-toggle:hover,.scan-action:hover{
  transform:translateY(-1px);
  border-color:rgba(255,255,255,.32);
  background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,.045)),rgba(255,255,255,.03);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 10px 26px rgba(0,0,0,.12),0 0 22px rgba(112,188,255,.07);
}
.secondary-button{color:#e6eefb}
.news-link{color:#c4e4ff;text-decoration:none;text-shadow:0 0 20px rgba(95,178,255,.20)}
.news-link:hover{text-decoration:underline}

.scanner-panel{
  border-color:rgba(205,231,255,.30);
  background:
    linear-gradient(145deg,rgba(207,233,255,.12),rgba(255,255,255,.032) 42%,rgba(213,189,255,.035)),
    rgba(16,30,48,.22);
}
.scanner-controls{position:relative;z-index:2;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.scanner-button{height:auto;min-height:42px;padding:10px 14px}
.scanner-button.secondary-button{
  color:#f4f8ff;
  border-color:rgba(255,255,255,.20);
  background:
    linear-gradient(180deg,rgba(255,255,255,.10),rgba(255,255,255,.032)),
    rgba(255,255,255,.02);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 9px 24px rgba(0,0,0,.10);
}
.scanner-button:disabled{opacity:.55;cursor:wait;transform:none}
.scanner-summary{position:relative;z-index:2;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px}
.scanner-columns{position:relative;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:16px}
.scan-heading{margin:0 0 8px;color:var(--muted)}
.scan-bullish{color:var(--green);text-shadow:0 0 20px rgba(115,239,188,.16)}
.scan-bearish{color:var(--red);text-shadow:0 0 20px rgba(255,154,166,.16)}
.scan-card{
  border-radius:18px;
  padding:13px;
  transition:transform .17s ease,border-color .17s ease,box-shadow .17s ease;
}
.scan-card:hover{
  transform:translateY(-1px);
  border-color:rgba(255,255,255,.27);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 14px 32px rgba(0,0,0,.13),0 0 24px rgba(88,166,255,.06);
}
.scan-card-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
.scan-symbol{font-size:18px;letter-spacing:-.025em}
.scan-score{font-size:18px;font-weight:780}
.scan-score.bullish{color:var(--green);text-shadow:0 0 22px rgba(115,239,188,.24)}
.scan-score.bearish{color:var(--red);text-shadow:0 0 22px rgba(255,154,166,.23)}
.scan-meta{color:var(--muted);font-size:11px;margin-top:5px}
.scan-reasons{margin:8px 0 0;padding-left:18px;color:#e0e8f6;font-size:12px}
.scanner-failures{position:relative;z-index:2;margin-top:12px;color:var(--amber);font-size:12px}
.scanner-method{position:relative;z-index:2;margin-top:12px}

::selection{background:rgba(137,202,255,.28);color:#fff}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:rgba(235,244,255,.16);border:3px solid transparent;background-clip:padding-box;border-radius:999px}
::-webkit-scrollbar-thumb:hover{background:rgba(235,244,255,.26);border:3px solid transparent;background-clip:padding-box;border-radius:999px}


.pulse-dashboard{border-color:rgba(198,229,255,.30)}
.clock-grid{position:relative;z-index:2;display:grid;grid-template-columns:repeat(8,minmax(120px,1fr));gap:9px;margin-top:16px}
.clock-card{position:relative;border:1px solid rgba(255,255,255,.18);border-radius:17px;padding:12px;background:linear-gradient(145deg,rgba(255,255,255,.10),rgba(255,255,255,.025)),rgba(9,22,38,.18);backdrop-filter:blur(22px) saturate(180%);-webkit-backdrop-filter:blur(22px) saturate(180%);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 9px 24px rgba(0,0,0,.10)}
.clock-card::before{content:"";position:absolute;inset:2px;border:1px solid rgba(255,255,255,.055);border-radius:14px;pointer-events:none}
.clock-city{color:var(--muted);font-size:10px;text-transform:uppercase;letter-spacing:.09em}
.clock-time{display:block;margin-top:5px;font-size:19px;font-weight:760;letter-spacing:-.035em}
.clock-date{display:block;margin-top:2px;color:var(--muted);font-size:10px}
.pulse-grid,.spiderweb-grid{position:relative;z-index:2;display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
.pulse-subpanel{position:relative;overflow:hidden;border:1px solid rgba(255,255,255,.18);border-radius:22px;padding:15px;background:linear-gradient(145deg,rgba(255,255,255,.09),rgba(255,255,255,.023)),rgba(8,20,34,.18);backdrop-filter:blur(24px) saturate(185%);-webkit-backdrop-filter:blur(24px) saturate(185%);box-shadow:inset 0 1px 0 rgba(255,255,255,.15),0 12px 34px rgba(0,0,0,.12)}
.pulse-subpanel::before{content:"";position:absolute;inset:3px;border:1px solid rgba(255,255,255,.055);border-radius:18px;pointer-events:none}
.pulse-title-row{position:relative;z-index:2;display:flex;justify-content:space-between;gap:14px;align-items:flex-start}
.pulse-title-row h3,.spiderweb-card h3{margin:4px 0 0;font-size:17px}
.pulse-feed{position:relative;z-index:2;display:grid;gap:9px;margin-top:12px;max-height:430px;overflow:auto;padding-right:3px}
.pulse-event{border:1px solid rgba(255,255,255,.13);border-radius:15px;padding:11px;background:rgba(255,255,255,.035)}
.pulse-event-head{display:flex;justify-content:space-between;gap:10px;font-size:11px;color:var(--muted)}
.pulse-event strong{color:var(--text)}
.pulse-event-text{margin-top:7px;line-height:1.38;font-size:12px}
.pulse-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}
.pulse-tag{display:inline-flex;border:1px solid rgba(174,216,255,.16);border-radius:999px;padding:3px 7px;background:rgba(135,197,255,.055);font-size:9px;color:#d7eaff;letter-spacing:.02em}
.pulse-link{color:#c6e7ff;text-decoration:none}
.pulse-link:hover{text-decoration:underline}
.spiderweb-card{min-height:430px}
.spiderweb{position:relative;z-index:2;width:100%;height:360px;margin-top:8px;overflow:visible}
.web-edge{fill:none;stroke:rgba(154,204,255,.22);stroke-width:1.1}
.web-edge.web-government{stroke:rgba(203,172,255,.24)}
.web-node{stroke:rgba(255,255,255,.50);stroke-width:1.2}
.web-node-source{fill:rgba(136,203,255,.78)}
.web-node-event{fill:rgba(255,255,255,.42)}
.web-node-topic{fill:rgba(176,130,255,.72)}
.web-node-asset{fill:rgba(111,238,188,.76)}
.web-label{fill:#f3f7ff;font-size:9px;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif;paint-order:stroke;stroke:rgba(3,10,19,.72);stroke-width:3px;stroke-linejoin:round}
.web-empty{fill:rgba(235,241,252,.62);font-size:12px;text-anchor:middle}
.x-live-panel{position:relative;z-index:2;margin-top:14px}
.x-timeline-grid{display:grid;grid-template-columns:repeat(4,minmax(220px,1fr));gap:10px;margin-top:12px;overflow-x:auto}
.x-timeline-card{min-width:220px;border:1px solid rgba(255,255,255,.15);border-radius:18px;padding:10px;background:rgba(255,255,255,.025);min-height:430px}
.x-timeline-card>strong{display:block;margin:2px 3px 8px;font-size:12px}

@media(max-width:1200px){.clock-grid{grid-template-columns:repeat(4,1fr)}.x-timeline-grid{grid-template-columns:repeat(2,minmax(260px,1fr))}}
@media(max-width:900px){
  .pulse-grid,.spiderweb-grid{grid-template-columns:1fr}
  #analysis-form{grid-template-columns:1fr 1fr}
  .advanced{grid-column:1/-1}
  .metrics-grid,.decision-grid{grid-template-columns:1fr 1fr}
  .split{grid-template-columns:1fr}
  .scanner-columns{grid-template-columns:1fr}
  .scanner-summary{grid-template-columns:1fr 1fr}
}
@media(max-width:560px){
  .clock-grid{grid-template-columns:1fr 1fr}
  .x-timeline-grid{grid-template-columns:1fr}
  .shell{width:min(100% - 16px,1500px);padding-top:10px}
  .topbar{display:block;padding:19px;border-radius:26px}
  .topbar::before{border-radius:22px}
  .badge{display:inline-block;margin-top:13px}
  h1{font-size:32px}
  .query-card,.provider-section,.panel,.decision-card,.scanner-panel{border-radius:24px;padding:15px;margin-top:12px}
  .query-card::before,.provider-section::before,.panel::before,.decision-card::before,.scanner-panel::before{border-radius:20px}
  #analysis-form,.metrics-grid,.decision-grid{grid-template-columns:1fr}
  .advanced-grid{grid-template-columns:1fr}
  .scanner-summary{grid-template-columns:1fr 1fr}
  .scanner-controls{justify-content:flex-start}
  .section-heading,.decision-head{gap:12px;align-items:flex-start}
}
@media(prefers-reduced-motion:reduce){
  *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
}`;
export const APP_JS = "(function () {\n  var form=document.getElementById(\"analysis-form\");\n  var status=document.getElementById(\"request-status\");\n  var button=form.querySelector(\"button[type=submit]\");\n  var results=document.getElementById(\"analysis-results\");\n  var lastPayload=null;\n  var API_BASE=\"https://optionguard-api.optionguard-alex.workers.dev\";\n  function apiUrl(path){return API_BASE+path;}\n\n  function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}\n  function make(tag,className,text){var n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;}\n  function money(value){var n=Number(value);return Number.isFinite(n)?\"$\"+n.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}):\"—\";}\n  function number(value,digits){var n=Number(value);return Number.isFinite(n)?n.toFixed(digits==null?2:digits):\"—\";}\n  function percent(value){var n=Number(value);return Number.isFinite(n)?Math.round(n)+\"%\":\"—\";}\n  function time(value){var d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString():\"—\";}\n\n  function renderProviders(items){\n    var root=document.getElementById(\"provider-status\");clear(root);\n    var configured=0;\n    (items||[]).forEach(function(item){\n      if(item.configured)configured+=1;\n      var card=make(\"div\",\"provider-chip\"+(item.configured?\" configured\":\"\"));\n      card.appendChild(make(\"strong\",\"\",item.name));\n      var state=item.configured?\"Ready\":(\"Missing: \"+(item.missing||[]).join(\", \"));\n      if(item.detail)state+=\" · \"+item.detail;\n      else if(item.access)state+=\" · \"+item.access;\n      card.appendChild(make(\"div\",\"provider-state\",state));\n      root.appendChild(card);\n    });\n    document.getElementById(\"configured-count\").textContent=configured+\" / \"+(items||[]).length+\" ready\";\n  }\n\n  function renderSignals(items){\n    var body=document.getElementById(\"signals-body\");clear(body);\n    if(!items||!items.length){\n      var row=document.createElement(\"tr\");var cell=document.createElement(\"td\");cell.colSpan=5;cell.textContent=\"No explicit provider recommendation signal returned.\";row.appendChild(cell);body.appendChild(row);return;\n    }\n    items.forEach(function(item){\n      var row=document.createElement(\"tr\");\n      [item.source,item.category,item.direction,percent(Number(item.strength)*100),percent(Number(item.confidence)*100)].forEach(function(value){\n        row.appendChild(make(\"td\",\"\",String(value)));\n      });\n      body.appendChild(row);\n    });\n  }\n\n  function renderSocial(social){\n    social=social||{};var events=social.events||[];\n    document.getElementById(\"social-severity\").textContent=String(social.highestSeverity||\"none\").toUpperCase();\n    var root=document.getElementById(\"social-events\");clear(root);\n    if(!events.length){root.appendChild(make(\"div\",\"item\",\"No recent public social catalyst was returned.\"));return;}\n    events.forEach(function(event){\n      var card=make(\"div\",\"item\");\n      card.appendChild(make(\"strong\",\"\",(event.authorName||event.authorHandle||event.source)+\" · \"+String(event.severity).toUpperCase()));\n      card.appendChild(make(\"div\",\"\",event.rawText));\n      var meta=time(event.timestamp)+\" · topics: \"+((event.topics||[]).join(\", \")||\"none\")+\" · affected: \"+((event.affectedAssets||[]).join(\", \")||\"none\");\n      card.appendChild(make(\"div\",\"item-meta\",meta));\n      root.appendChild(card);\n    });\n  }\n\n  function renderNews(news){\n    news=news||{};var articles=news.articles||[];\n    document.getElementById(\"news-duplicate-count\").textContent=String(news.duplicatesRemoved||0)+\" duplicates removed\";\n    var root=document.getElementById(\"news-events\");clear(root);\n    if(!articles.length){root.appendChild(make(\"div\",\"item\",\"No recent deduplicated news was returned.\"));return;}\n    articles.slice(0,20).forEach(function(article){\n      var card=make(\"div\",\"item\");\n      if(article.url){\n        var link=document.createElement(\"a\");link.className=\"news-link\";link.href=article.url;link.target=\"_blank\";link.rel=\"noopener noreferrer\";link.textContent=article.title;card.appendChild(link);\n      }else{\n        card.appendChild(make(\"strong\",\"\",article.title));\n      }\n      if(article.description)card.appendChild(make(\"div\",\"\",article.description));\n      var tags=(article.catalystTypes||[]).join(\", \")||\"none\";\n      var providers=(article.providers||[]).join(\", \")||\"unknown\";\n      card.appendChild(make(\"div\",\"item-meta\",(article.publishedAt?time(article.publishedAt)+\" · \":\"\")+\"providers: \"+providers+\" · catalyst tags: \"+tags+\" · direction: not assigned\"));\n      root.appendChild(card);\n    });\n  }\n\n  function renderList(rootId,items,emptyText){\n    var root=document.getElementById(rootId);clear(root);\n    if(!items||!items.length){root.appendChild(make(\"div\",\"item\",emptyText));return;}\n    items.forEach(function(value){root.appendChild(make(\"div\",\"item\",String(value)));});\n  }\n\n  function renderTradePlan(plan){\n    plan=plan||{};\n    document.getElementById(\"decision-symbol\").textContent=plan.symbol||\"—\";\n    var action=document.getElementById(\"decision-action\");\n    action.textContent=String(plan.action||\"wait\").toUpperCase();\n    action.className=\"decision-action action-\"+String(plan.action||\"wait\");\n    document.getElementById(\"decision-direction\").textContent=plan.direction||\"—\";\n    document.getElementById(\"decision-entry\").textContent=money(plan.entryUnderlying);\n    document.getElementById(\"decision-stop\").textContent=money(plan.stopUnderlying);\n    document.getElementById(\"decision-target\").textContent=money(plan.targetUnderlying);\n    var c=plan.contract;\n    document.getElementById(\"decision-contract\").textContent=c?(String(c.type).toUpperCase()+\" \"+money(c.strike)+\" · \"+(c.expiration||\"—\")):\"—\";\n    document.getElementById(\"decision-cost\").textContent=c?(money(c.ask)+\" / \"+money(c.maxLossPerContract)):\"—\";\n    document.getElementById(\"decision-breakeven\").textContent=c?money(c.breakeven):\"—\";\n    var p=plan.positionSize;\n    document.getElementById(\"decision-size\").textContent=p?(p.contracts+\" contract\"+(p.contracts===1?\"\":\"s\")+\" · \"+money(p.plannedMaxLoss)+\" planned max loss\"):\"Not calculated\";\n    var expected=plan.expectedMove;\n    document.getElementById(\"decision-expected-move\").textContent=expected?(money(expected.move)+\" · \"+number(expected.movePct,2)+\"% · \"+expected.dte+\" DTE\"):\"—\";\n    document.getElementById(\"decision-expected-range\").textContent=expected?(money(expected.lower)+\" – \"+money(expected.upper)):\"—\";\n    var probability=plan.breakevenProbability;\n    document.getElementById(\"decision-probability\").textContent=probability?(number(probability.probabilityPct,2)+\"% above/below \"+money(probability.threshold)):\"—\";\n    document.getElementById(\"decision-probability-method\").textContent=probability?(probability.method||\"\"):\"\";\n    renderList(\"decision-reasons\",plan.reasons||[],\"No positive confirmation yet.\");\n    renderList(\"decision-warnings\",(plan.warnings||[]).concat((plan.missing||[]).map(function(v){return \"Missing: \"+v;})),\"No material warnings.\");\n  }\n\n  function renderTechnicals(t){\n    t=t||{};\n    document.getElementById(\"technical-trend\").textContent=String(t.trend||\"unavailable\").toUpperCase();\n    document.getElementById(\"technical-rsi\").textContent=number(t.rsi14,1);\n    document.getElementById(\"technical-ema\").textContent=number(t.ema9,2)+\" / \"+number(t.ema21,2);\n    document.getElementById(\"technical-vwap\").textContent=money(t.vwap);\n    document.getElementById(\"technical-macd\").textContent=number(t.macd,3)+\" / \"+number(t.macdSignal,3);\n    document.getElementById(\"technical-support\").textContent=money(t.support);\n    document.getElementById(\"technical-resistance\").textContent=money(t.resistance);\n    document.getElementById(\"technical-method\").textContent=t.method||\"\";\n  }\n\n  function renderOptions(options){\n    options=options||{};var cross=options.crossSource||{};var sources=options.sources||[];\n    document.getElementById(\"options-source-count\").textContent=String(cross.sourceCount||0);\n    document.getElementById(\"options-median-spread\").textContent=cross.medianSpreadPct==null?\"—\":number(cross.medianSpreadPct,2)+\"%\";\n    document.getElementById(\"options-pc-volume\").textContent=number(cross.medianPutCallVolumeRatio,2);\n    document.getElementById(\"options-pc-oi\").textContent=number(cross.medianPutCallOpenInterestRatio,2);\n    var root=document.getElementById(\"options-source-list\");clear(root);\n    if(!sources.length){root.appendChild(make(\"div\",\"item\",\"No historical options chain is available.\"));return;}\n    sources.forEach(function(s){\n      var card=make(\"div\",\"item\");\n      card.appendChild(make(\"strong\",\"\",s.source+\" · \"+s.contractCount+\" contracts · \"+s.liquidity));\n      card.appendChild(make(\"div\",\"item-meta\",\"spread \"+number(s.medianSpreadPct,2)+\"% · P/C volume \"+number(s.putCallVolumeRatio,2)+\" · P/C OI \"+number(s.putCallOpenInterestRatio,2)));\n      root.appendChild(card);\n    });\n  }\n\n  function renderOwnership(o){\n    var insider=(o&&o.insider)||{};var government=(o&&o.government)||{};var senate=government.senate||{};var house=government.house||{};\n    document.getElementById(\"insider-form4\").textContent=String(insider.form4Count||0);\n    document.getElementById(\"insider-latest\").textContent=insider.latestFilingDate||\"—\";\n    document.getElementById(\"senate-trades\").textContent=String(senate.recordCount||0);\n    document.getElementById(\"house-trades\").textContent=String(house.recordCount||0);\n    document.getElementById(\"ownership-detail\").textContent=(insider.method||\"Descriptive activity only.\")+\" Congressional disclosures are descriptive only; no bullish/bearish direction is assigned.\";\n    var attribution=document.getElementById(\"congress-attribution\");clear(attribution);\n    if(government.attributionRequired){\n      attribution.appendChild(document.createTextNode(\"Congressional disclosure normalization: \"));\n      var link=document.createElement(\"a\");link.className=\"news-link\";link.href=\"https://www.bargo.ai/free-apis/congress\";link.target=\"_blank\";link.rel=\"noopener noreferrer\";link.textContent=\"Bargo Congress API\";attribution.appendChild(link);\n      attribution.appendChild(document.createTextNode(\" · derived from official STOCK Act filings.\"));\n    }\n  }\n\n  function renderFreshness(items){\n    var root=document.getElementById(\"freshness-list\");clear(root);\n    if(!items||!items.length){root.appendChild(make(\"div\",\"item\",\"No freshness assessments.\"));return;}\n    items.forEach(function(item){\n      root.appendChild(make(\"div\",\"item\",item.source+\" · \"+item.category+\" · \"+item.status+(item.observedAt?\" · \"+time(item.observedAt):\"\")));\n    });\n  }\n\n  function renderFailures(items){\n    var root=document.getElementById(\"failures-list\");clear(root);\n    if(!items||!items.length){root.appendChild(make(\"div\",\"item\",\"No provider operations failed.\"));return;}\n    items.forEach(function(item){root.appendChild(make(\"div\",\"item\",item.source+\" · \"+item.operation+\" · \"+item.message));});\n  }\n\n  var JOURNAL_KEY=\"optionguard-journal-v1\";\n\n  function readJournal(){\n    try{\n      var raw=localStorage.getItem(JOURNAL_KEY);\n      var parsed=raw?JSON.parse(raw):[];\n      return Array.isArray(parsed)?parsed:[];\n    }catch(_error){return [];}\n  }\n\n  function renderJournal(){\n    var entries=readJournal();\n    var root=document.getElementById(\"journal-list\");clear(root);\n    if(!entries.length){root.appendChild(make(\"div\",\"item\",\"No saved analyses yet.\"));return;}\n    entries.slice().reverse().forEach(function(entry){\n      var card=make(\"div\",\"item\");\n      var plan=entry.tradePlan||{};\n      card.appendChild(make(\"strong\",\"\",(plan.symbol||\"—\")+\" · \"+String(plan.action||\"wait\").toUpperCase()+\" · \"+String(plan.direction||\"neutral\").toUpperCase()));\n      var contract=plan.contract;\n      var summary=(contract?(String(contract.type).toUpperCase()+\" \"+money(contract.strike)+\" \"+(contract.expiration||\"\")):\"No contract\")+\" · entry \"+money(plan.entryUnderlying)+\" · target \"+money(plan.targetUnderlying)+\" · stop \"+money(plan.stopUnderlying);\n      card.appendChild(make(\"div\",\"\",summary));\n      card.appendChild(make(\"div\",\"item-meta\",\"Saved \"+time(entry.savedAt)+\" · generated \"+time(entry.generatedAt)));\n      root.appendChild(card);\n    });\n  }\n\n  function saveJournalEntry(){\n    if(!lastPayload||!lastPayload.tradePlan)return;\n    var entries=readJournal();\n    entries.push({\n      savedAt:new Date().toISOString(),\n      generatedAt:lastPayload.snapshot&&lastPayload.snapshot.generatedAt,\n      tradePlan:lastPayload.tradePlan,\n      synthesis:lastPayload.analysis&&lastPayload.analysis.synthesis,\n      technicals:lastPayload.technicals,\n      social:lastPayload.social,\n      news:lastPayload.news\n    });\n    if(entries.length>100)entries=entries.slice(entries.length-100);\n    try{localStorage.setItem(JOURNAL_KEY,JSON.stringify(entries));}catch(_error){}\n    renderJournal();\n  }\n\n  function renderRawEvidence(items){\n    var root=document.getElementById(\"raw-evidence\");clear(root);\n    if(!items||!items.length){root.appendChild(make(\"div\",\"item\",\"No raw provider evidence.\"));return;}\n    items.forEach(function(item,index){\n      var details=document.createElement(\"details\");\n      var summary=document.createElement(\"summary\");\n      summary.textContent=item.source+\" · \"+item.category+\" · \"+(Array.isArray(item.data)?item.data.length+\" records\":\"object\");\n      details.appendChild(summary);\n      details.addEventListener(\"toggle\",function(){\n        if(!details.open||details.dataset.rendered===\"true\"||!lastPayload)return;\n        details.dataset.rendered=\"true\";\n        var pre=document.createElement(\"pre\");\n        pre.textContent=JSON.stringify(lastPayload.snapshot.evidence[index].raw,null,2);\n        details.appendChild(pre);\n      });\n      root.appendChild(details);\n    });\n  }\n\n  function render(data){\n    lastPayload=data;\n    renderProviders(data.providerStatus||[]);\n    var synthesis=(data.analysis&&data.analysis.synthesis)||{};\n    document.getElementById(\"bias-value\").textContent=synthesis.bias||\"neutral\";\n    document.getElementById(\"confidence-value\").textContent=percent(synthesis.confidence||0);\n    document.getElementById(\"conflict-value\").textContent=synthesis.conflict?\"YES\":\"NO\";\n    document.getElementById(\"selected-expiration\").textContent=data.snapshot.selectedExpiration||\"—\";\n    document.getElementById(\"generated-at\").textContent=\"Generated \"+time(data.snapshot.generatedAt);\n    renderSignals((data.analysis&&data.analysis.signals)||[]);\n    renderSocial(data.social||{});\n    renderNews(data.news||{});\n    renderTradePlan(data.tradePlan||{});\n    renderTechnicals(data.technicals||{});\n    renderOptions(data.options||{});\n    renderOwnership(data.ownership||{});\n    renderFreshness((data.analysis&&data.analysis.freshness)||[]);\n    renderFailures((data.snapshot&&data.snapshot.failures)||[]);\n    renderRawEvidence((data.snapshot&&data.snapshot.evidence)||[]);\n    results.classList.remove(\"hidden\");\n  }\n\n  var liveQuoteTimer=null;\n  var liveContextTimer=null;\n  var liveContextRefreshes=0;\n  var LIVE_CONTEXT_LIMIT=78;\n\n  function buildAnalysisParams(profile){\n    var data=new FormData(form);\n    var symbol=String(data.get(\"symbol\")||\"\").trim().toUpperCase();\n    if(!symbol)return null;\n    var params=new URLSearchParams();params.set(\"symbol\",symbol);\n    [\"expiration\",\"accountSize\",\"riskPct\",\"social\",\"cik\",\"macro\"].forEach(function(name){\n      var value=String(data.get(name)||\"\").trim();if(value)params.set(name,value);\n    });\n    if(profile)params.set(\"profile\",profile);\n    return params;\n  }\n\n  function mergeLiveContext(previous,next){\n    if(!previous)return next;\n    var staticCategories={\"filings\":true,\"fundamentals\":true,\"macro\":true,\"congress-trades\":true};\n    var oldEvidence=(previous.snapshot&&previous.snapshot.evidence)||[];\n    var staticEvidence=oldEvidence.filter(function(item){return staticCategories[item.category]===true;});\n    var liveEvidence=(next.snapshot&&next.snapshot.evidence)||[];\n    next.snapshot.evidence=liveEvidence.concat(staticEvidence);\n    if(\n      previous.ownership &&\n      next.ownership &&\n      !next.ownership.insider.source &&\n      !next.ownership.government.source\n    ){\n      next.ownership=previous.ownership;\n    }\n    return next;\n  }\n\n  async function runAnalysis(profile,silent){\n    var params=buildAnalysisParams(profile);\n    if(!params)return null;\n    if(!silent){\n      button.disabled=true;\n      status.className=\"request-status\";\n      status.textContent=\"Collecting live evidence, announcements and risk context…\";\n    }\n    try{\n      var response=await fetch(apiUrl(\"/api/analyze?\"+params.toString()),{headers:{Accept:\"application/json\"}});\n      var payload=await response.json();\n      if(!response.ok)throw new Error(payload.error||\"Analysis request failed\");\n      if(profile===\"live\")payload=mergeLiveContext(lastPayload,payload);\n      render(payload);\n      if(!silent){\n        status.textContent=\"Collected \"+payload.snapshot.evidence.length+\" evidence blocks; \"+payload.snapshot.failures.length+\" provider operations failed.\";\n      }\n      return payload;\n    }catch(error){\n      if(!silent){\n        status.className=\"request-status error\";\n        status.textContent=error instanceof Error?error.message:String(error);\n      }\n      return null;\n    }finally{\n      if(!silent)button.disabled=false;\n    }\n  }\n\n  function livePrompt(textValue,kind){\n    var root=document.getElementById(\"live-prompts\");\n    var item=make(\"div\",\"item\"+(kind?\" \"+kind:\"\"),textValue);\n    root.appendChild(item);\n  }\n\n  function renderLiveMonitor(payload){\n    var underlying=payload&&payload.underlying;\n    var option=payload&&payload.option;\n    document.getElementById(\"live-underlying\").textContent=underlying?money(underlying.last):\"—\";\n    document.getElementById(\"live-option\").textContent=option?(money(option.bid)+\" / \"+money(option.ask)):\"Not connected\";\n    document.getElementById(\"live-checked\").textContent=payload?time(payload.generatedAt):\"—\";\n    var spread=null;\n    if(option&&Number.isFinite(Number(option.bid))&&Number.isFinite(Number(option.ask))){\n      var bid=Number(option.bid),ask=Number(option.ask),mid=(bid+ask)/2;\n      if(mid>0)spread=((ask-bid)/mid)*100;\n    }\n    document.getElementById(\"live-spread\").textContent=spread==null?\"Not connected\":number(spread,2)+\"%\";\n\n    var root=document.getElementById(\"live-prompts\");clear(root);\n    if(!lastPayload||!lastPayload.tradePlan){\n      livePrompt(\"Run a full analysis before using live context.\");\n      return;\n    }\n    var plan=lastPayload.tradePlan;\n    var current=underlying&&Number(underlying.last);\n    var triggered=false;\n\n    if(underlying&&!underlying.fresh){\n      livePrompt(\"Underlying quote is stale — do not act on it.\",\"warning\");triggered=true;\n    }\n\n    if(Number.isFinite(current)){\n      var stop=Number(plan.stopUnderlying),target=Number(plan.targetUnderlying),entry=Number(plan.entryUnderlying);\n      if(plan.direction===\"bullish\"&&Number.isFinite(stop)&&current<=stop){\n        livePrompt(\"STOP / INVALIDATION HIT: underlying is at or below \"+money(stop)+\".\",\"danger\");triggered=true;\n      }\n      if(plan.direction===\"bearish\"&&Number.isFinite(stop)&&current>=stop){\n        livePrompt(\"STOP / INVALIDATION HIT: underlying is at or above \"+money(stop)+\".\",\"danger\");triggered=true;\n      }\n      if(plan.direction===\"bullish\"&&Number.isFinite(target)&&current>=target){\n        livePrompt(\"TARGET REACHED: underlying is at or above \"+money(target)+\". Reassess / take-profit rules.\",\"success\");triggered=true;\n      }\n      if(plan.direction===\"bearish\"&&Number.isFinite(target)&&current<=target){\n        livePrompt(\"TARGET REACHED: underlying is at or below \"+money(target)+\". Reassess / take-profit rules.\",\"success\");triggered=true;\n      }\n      if(Number.isFinite(entry)&&entry>0){\n        var movePct=((current-entry)/entry)*100;\n        if(Math.abs(movePct)>=1){\n          livePrompt(\"Underlying is \"+number(movePct,2)+\"% from the planned entry (\"+money(entry)+\").\");\n          triggered=true;\n        }\n      }\n    }\n\n    if(!triggered)livePrompt(\"No stop, target, stale-quote, or spread alert is active.\");\n  }\n\n  async function pollLiveQuotes(){\n    if(!lastPayload||!lastPayload.tradePlan)return;\n    var plan=lastPayload.tradePlan;\n    var params=new URLSearchParams();\n    params.set(\"symbol\",plan.symbol);\n    try{\n      var response=await fetch(apiUrl(\"/api/monitor?\"+params.toString()),{headers:{Accept:\"application/json\"}});\n      var payload=await response.json();\n      if(!response.ok)throw new Error(payload.error||\"Live monitor failed\");\n      renderLiveMonitor(payload);\n    }catch(error){\n      var root=document.getElementById(\"live-prompts\");clear(root);\n      livePrompt(error instanceof Error?error.message:String(error),\"warning\");\n    }\n  }\n\n  async function refreshLiveContext(){\n    if(liveContextRefreshes>=LIVE_CONTEXT_LIMIT){\n      stopLiveMonitor();\n      var root=document.getElementById(\"live-prompts\");clear(root);\n      livePrompt(\"Live mode stopped after 78 context refreshes to protect the free daily API budget.\");\n      return;\n    }\n    liveContextRefreshes+=1;\n    await runAnalysis(\"live\",true);\n  }\n\n  function startLiveMonitor(){\n    if(!lastPayload||!lastPayload.tradePlan){\n      status.className=\"request-status error\";\n      status.textContent=\"Run a full analysis before starting live context.\";\n      return;\n    }\n    if(liveQuoteTimer)return;\n    liveContextRefreshes=0;\n    document.getElementById(\"live-monitor-status\").textContent=\"ON\";\n    document.getElementById(\"live-monitor-toggle\").textContent=\"Stop live context\";\n    pollLiveQuotes();\n    liveQuoteTimer=setInterval(pollLiveQuotes,15000);\n    liveContextTimer=setInterval(refreshLiveContext,300000);\n  }\n\n  function stopLiveMonitor(){\n    if(liveQuoteTimer)clearInterval(liveQuoteTimer);\n    if(liveContextTimer)clearInterval(liveContextTimer);\n    liveQuoteTimer=null;liveContextTimer=null;\n    document.getElementById(\"live-monitor-status\").textContent=\"OFF\";\n    document.getElementById(\"live-monitor-toggle\").textContent=\"Start live context\";\n  }\n\n  document.getElementById(\"live-monitor-toggle\").addEventListener(\"click\",function(){\n    if(liveQuoteTimer)stopLiveMonitor();else startLiveMonitor();\n  });\n  document.getElementById(\"save-journal\").addEventListener(\"click\",saveJournalEntry);\n  document.getElementById(\"clear-journal\").addEventListener(\"click\",function(){\n    try{localStorage.removeItem(JOURNAL_KEY);}catch(_error){}\n    renderJournal();\n  });\n  renderJournal();\n\n  form.addEventListener(\"submit\",async function(event){\n    event.preventDefault();\n    stopLiveMonitor();\n    await runAnalysis(undefined,false);\n  });\n  function scanNumber(value,digits){\n    if(value==null||value===\"\")return \"—\";\n    var n=Number(value);\n    return Number.isFinite(n)?n.toFixed(digits==null?2:digits):\"—\";\n  }\n\n  function scanSigned(value){\n    var n=Number(value);\n    if(!Number.isFinite(n))return \"—\";\n    return (n>0?\"+\":\"\")+n.toFixed(2)+\"%\";\n  }\n\n  function renderScanList(items,rootId,emptyText){\n    var root=document.getElementById(rootId);clear(root);\n    if(!items||!items.length){\n      root.appendChild(make(\"div\",\"item\",emptyText));\n      return;\n    }\n    items.forEach(function(item){\n      var card=make(\"div\",\"scan-card\");\n      var head=make(\"div\",\"scan-card-head\");\n      var title=make(\"div\");\n      title.appendChild(make(\"strong\",\"scan-symbol\",item.symbol));\n      title.appendChild(make(\"div\",\"scan-meta\",(item.assetType===\"future\"?\"FUTURE\":\"STOCK\")+\" · \"+(item.latestTimestamp?time(item.latestTimestamp):\"timestamp unavailable\")));\n      var score=make(\"div\",\"scan-score \"+item.direction,(item.score>0?\"+\":\"\")+String(item.score));\n      head.appendChild(title);head.appendChild(score);card.appendChild(head);\n      card.appendChild(make(\"div\",\"scan-meta\",\"Price \"+scanNumber(item.price,2)+\" · Move \"+scanSigned(item.changePct)+\" · RSI \"+scanNumber(item.rsi14,1)+\" · Rel vol \"+scanNumber(item.relativeVolume,2)+\"×\"));\n      var reasons=document.createElement(\"ul\");reasons.className=\"scan-reasons\";\n      (item.reasons||[]).slice(0,4).forEach(function(reason){reasons.appendChild(make(\"li\",\"\",reason));});\n      card.appendChild(reasons);\n      if(item.assetType===\"stock\"){\n        var analyze=make(\"button\",\"scan-action\",\"Analyze stock in OptionGuard\");\n        analyze.type=\"button\";\n        analyze.addEventListener(\"click\",function(){\n          document.getElementById(\"symbol\").value=item.symbol;\n          document.querySelector(\".query-card\").scrollIntoView({behavior:\"smooth\",block:\"start\"});\n          document.getElementById(\"symbol\").focus();\n        });\n        card.appendChild(analyze);\n      }\n      root.appendChild(card);\n    });\n  }\n\n  function renderScanner(payload){\n    var result=payload&&payload.result?payload.result:{};\n    var bullish=result.bullish||[],bearish=result.bearish||[],neutral=result.neutral||[],failures=result.failures||[];\n    document.getElementById(\"scanner-bullish-count\").textContent=String(bullish.length);\n    document.getElementById(\"scanner-bearish-count\").textContent=String(bearish.length);\n    document.getElementById(\"scanner-neutral-count\").textContent=String(neutral.length);\n    document.getElementById(\"scanner-failure-count\").textContent=String(failures.length);\n    renderScanList(bullish,\"scanner-bullish\",\"No bullish setups cleared the threshold.\");\n    renderScanList(bearish,\"scanner-bearish\",\"No bearish setups cleared the threshold.\");\n    renderScanList(neutral,\"scanner-neutral\",\"No neutral setups in this scan.\");\n    var failuresRoot=document.getElementById(\"scanner-failures\");clear(failuresRoot);\n    if(failures.length){\n      failuresRoot.textContent=\"Unavailable in this scan: \"+failures.map(function(item){return item.symbol+(item.message?\" — \"+item.message:\"\");}).join(\" · \");\n    }\n    document.getElementById(\"scanner-method\").textContent=result.methodology||\"\";\n    if(payload&&Array.isArray(payload.providerStatus)){\n      renderProviders(payload.providerStatus);\n    }\n  }\n\n  var scannerRunning=false;\n\n  function setScannerLoading(){\n    [\"scanner-bullish-count\",\"scanner-bearish-count\",\"scanner-neutral-count\",\"scanner-failure-count\"].forEach(function(id){\n      document.getElementById(id).textContent=\"…\";\n    });\n    [[\"scanner-bullish\",\"Loading bullish signals…\"],[\"scanner-bearish\",\"Loading bearish signals…\"],[\"scanner-neutral\",\"Loading neutral signals…\"]].forEach(function(entry){\n      var root=document.getElementById(entry[0]);\n      clear(root);\n      root.appendChild(make(\"div\",\"item\",entry[1]));\n    });\n  }\n\n  async function runScanner(scope){\n    if(scannerRunning)return;\n    scannerRunning=true;\n    var scannerStatus=document.getElementById(\"scanner-status\");\n    var buttons=Array.prototype.slice.call(document.querySelectorAll(\".scanner-button\"));\n    buttons.forEach(function(item){item.disabled=true;});\n    scannerStatus.className=\"request-status\";\n    scannerStatus.textContent=\"Loading \"+(scope===\"all\"?\"stocks + futures\":scope)+\"…\";\n    setScannerLoading();\n    try{\n      var response=await fetch(apiUrl(\"/api/scan?scope=\"+encodeURIComponent(scope)),{headers:{Accept:\"application/json\"}});\n      var payload=await response.json();\n      if(!response.ok)throw new Error(payload.error||(\"Scanner request failed (\"+response.status+\")\"));\n      renderScanner(payload);\n      scannerStatus.textContent=\"Scan updated \"+time(payload.result&&payload.result.generatedAt)+\". Ranked strongest signals first.\";\n    }catch(error){\n      scannerStatus.className=\"request-status error\";\n      scannerStatus.textContent=error instanceof Error?error.message:String(error);\n    }finally{\n      scannerRunning=false;\n      buttons.forEach(function(item){item.disabled=false;});\n    }\n  }\n\n\n  var WORLD_CLOCKS=[\n    {city:\"Los Angeles\",zone:\"America/Los_Angeles\"},\n    {city:\"New York\",zone:\"America/New_York\"},\n    {city:\"Chicago\",zone:\"America/Chicago\"},\n    {city:\"London\",zone:\"Europe/London\"},\n    {city:\"Frankfurt\",zone:\"Europe/Berlin\"},\n    {city:\"Tokyo\",zone:\"Asia/Tokyo\"},\n    {city:\"Hong Kong\",zone:\"Asia/Hong_Kong\"},\n    {city:\"Sydney\",zone:\"Australia/Sydney\"}\n  ];\n\n  function renderWorldClocks(){\n    var root=document.getElementById(\"world-clocks\");\n    if(!root)return;\n    clear(root);\n    var nowValue=new Date();\n    WORLD_CLOCKS.forEach(function(clock){\n      var card=make(\"div\",\"clock-card\");\n      card.appendChild(make(\"div\",\"clock-city\",clock.city));\n      var timeValue=new Intl.DateTimeFormat(\"en-US\",{\n        timeZone:clock.zone,\n        hour:\"2-digit\",\n        minute:\"2-digit\",\n        second:\"2-digit\",\n        hour12:false\n      }).format(nowValue);\n      var dateValue=new Intl.DateTimeFormat(\"en-US\",{\n        timeZone:clock.zone,\n        weekday:\"short\",\n        month:\"short\",\n        day:\"numeric\"\n      }).format(nowValue);\n      card.appendChild(make(\"strong\",\"clock-time\",timeValue));\n      card.appendChild(make(\"span\",\"clock-date\",dateValue));\n      root.appendChild(card);\n    });\n  }\n\n  function pulseTags(root,topics,assets){\n    var values=[];\n    (topics||[]).forEach(function(value){values.push(value);});\n    (assets||[]).forEach(function(value){values.push(value);});\n    if(!values.length)return;\n    var tags=make(\"div\",\"pulse-tags\");\n    values.slice(0,12).forEach(function(value){\n      tags.appendChild(make(\"span\",\"pulse-tag\",String(value)));\n    });\n    root.appendChild(tags);\n  }\n\n  function renderSocialPulse(data){\n    var root=document.getElementById(\"truth-social-feed\");\n    clear(root);\n    var events=(data&&data.events)||[];\n    document.getElementById(\"social-pulse-severity\").textContent=\n      String((data&&data.highestSeverity)||\"none\").toUpperCase();\n\n    if(!events.length){\n      root.appendChild(make(\"div\",\"pulse-event\",\"No recent mapped public-post catalyst was returned.\"));\n      return;\n    }\n\n    events.slice(0,16).forEach(function(event){\n      var card=make(\"div\",\"pulse-event\");\n      var head=make(\"div\",\"pulse-event-head\");\n      head.appendChild(make(\"strong\",\"\",event.authorHandle?\"@\"+event.authorHandle:event.source));\n      head.appendChild(make(\"span\",\"\",event.timestamp?time(event.timestamp):\"\"));\n      card.appendChild(head);\n      card.appendChild(make(\"div\",\"pulse-event-text\",event.rawText||\"\"));\n      pulseTags(card,event.topics,event.affectedAssets);\n      if(event.url){\n        var link=document.createElement(\"a\");\n        link.className=\"pulse-link\";\n        link.href=event.url;\n        link.target=\"_blank\";\n        link.rel=\"noopener noreferrer\";\n        link.textContent=\"Open original post\";\n        card.appendChild(link);\n      }\n      root.appendChild(card);\n    });\n  }\n\n  function renderGovernmentPulse(data){\n    var root=document.getElementById(\"government-feed\");\n    clear(root);\n    var items=(data&&data.items)||[];\n    document.getElementById(\"government-feed-count\").textContent=String(items.length)+\" announcements\";\n\n    if(!items.length){\n      root.appendChild(make(\"div\",\"pulse-event\",\"No government announcements were returned.\"));\n      return;\n    }\n\n    items.slice(0,24).forEach(function(item){\n      var card=make(\"div\",\"pulse-event\");\n      var head=make(\"div\",\"pulse-event-head\");\n      head.appendChild(make(\"strong\",\"\",item.source||\"Official source\"));\n      head.appendChild(make(\"span\",\"\",item.publishedAt?time(item.publishedAt):\"\"));\n      card.appendChild(head);\n      var title=document.createElement(\"a\");\n      title.className=\"pulse-link pulse-event-text\";\n      title.href=item.url;\n      title.target=\"_blank\";\n      title.rel=\"noopener noreferrer\";\n      title.textContent=item.title||\"Announcement\";\n      card.appendChild(title);\n      if(item.summary){\n        card.appendChild(make(\"div\",\"pulse-event-text\",item.summary));\n      }\n      pulseTags(card,item.topics,item.affectedAssets);\n      root.appendChild(card);\n    });\n  }\n\n  function renderSpiderweb(svgId,nodes,edges,group){\n    var svg=document.getElementById(svgId);\n    if(!svg)return;\n    while(svg.firstChild)svg.removeChild(svg.firstChild);\n    var ns=\"http://www.w3.org/2000/svg\";\n    var selected=(nodes||[]).filter(function(node){return node.group===group;}).slice(0,48);\n    var selectedIds={};\n    selected.forEach(function(node){selectedIds[node.id]=true;});\n\n    if(!selected.length){\n      var empty=document.createElementNS(ns,\"text\");\n      empty.setAttribute(\"x\",\"310\");\n      empty.setAttribute(\"y\",\"180\");\n      empty.setAttribute(\"class\",\"web-empty\");\n      empty.textContent=\"Waiting for source relationships…\";\n      svg.appendChild(empty);\n      return;\n    }\n\n    var byType={source:[],event:[],topic:[],asset:[]};\n    selected.forEach(function(node){\n      if(byType[node.type])byType[node.type].push(node);\n    });\n\n    var radii={source:34,event:90,topic:145,asset:205};\n    var offsets={source:-1.15,event:-.35,topic:.35,asset:1.05};\n    var positions={};\n\n    Object.keys(byType).forEach(function(type){\n      var list=byType[type];\n      var count=list.length||1;\n      list.forEach(function(node,index){\n        var angle=(-Math.PI/2)+(index*(Math.PI*2/count))+(offsets[type]||0);\n        var radius=radii[type]||100;\n        positions[node.id]={\n          x:310+Math.cos(angle)*radius,\n          y:180+Math.sin(angle)*Math.min(radius,155)\n        };\n      });\n    });\n\n    (edges||[]).filter(function(edge){\n      return selectedIds[edge.source]&&selectedIds[edge.target];\n    }).forEach(function(edge){\n      var a=positions[edge.source],b=positions[edge.target];\n      if(!a||!b)return;\n      var path=document.createElementNS(ns,\"path\");\n      path.setAttribute(\"class\",\"web-edge \"+(group===\"government\"?\"web-government\":\"\"));\n      path.setAttribute(\n        \"d\",\n        \"M \"+a.x+\" \"+a.y+\" Q 310 180 \"+b.x+\" \"+b.y\n      );\n      svg.appendChild(path);\n    });\n\n    selected.forEach(function(node){\n      var pos=positions[node.id];\n      if(!pos)return;\n      var circle=document.createElementNS(ns,\"circle\");\n      circle.setAttribute(\"cx\",String(pos.x));\n      circle.setAttribute(\"cy\",String(pos.y));\n      circle.setAttribute(\"r\",node.type===\"asset\"||node.type===\"source\"?\"7\":\"5\");\n      circle.setAttribute(\"class\",\"web-node web-node-\"+node.type);\n      svg.appendChild(circle);\n\n      var label=document.createElementNS(ns,\"text\");\n      label.setAttribute(\"x\",String(pos.x+9));\n      label.setAttribute(\"y\",String(pos.y+3));\n      label.setAttribute(\"class\",\"web-label\");\n      var value=String(node.label||\"\");\n      label.textContent=value.length>24?value.slice(0,21)+\"…\":value;\n      svg.appendChild(label);\n    });\n  }\n\n  function renderPulse(payload){\n    renderSocialPulse(payload&&payload.social);\n    renderGovernmentPulse(payload&&payload.government);\n    var network=(payload&&payload.network)||{};\n    renderSpiderweb(\"social-spiderweb\",network.nodes||[],network.edges||[],\"social\");\n    renderSpiderweb(\"government-spiderweb\",network.nodes||[],network.edges||[],\"government\");\n    var failures=(payload&&payload.failures)||[];\n    var status=document.getElementById(\"pulse-status\");\n    status.className=\"request-status\"+(failures.length?\" error\":\"\");\n    status.textContent=failures.length\n      ?(\"Updated with \"+failures.length+\" source failure\"+(failures.length===1?\"\":\"s\")+\".\")\n      :(\"Pulse updated \"+time(payload&&payload.generatedAt)+\".\");\n  }\n\n  var pulseRunning=false;\n  async function loadPulse(){\n    if(pulseRunning)return;\n    pulseRunning=true;\n    var status=document.getElementById(\"pulse-status\");\n    if(status){\n      status.className=\"request-status\";\n      status.textContent=\"Loading market pulse…\";\n    }\n    try{\n      var response=await fetch(apiUrl(\"/api/pulse\"),{headers:{Accept:\"application/json\"}});\n      var payload=await response.json();\n      if(!response.ok)throw new Error(payload.error||(\"Pulse request failed (\"+response.status+\")\"));\n      renderPulse(payload);\n    }catch(error){\n      if(status){\n        status.className=\"request-status error\";\n        status.textContent=error instanceof Error?error.message:String(error);\n      }\n    }finally{\n      pulseRunning=false;\n    }\n  }\n\n  function loadDashboard(){\n    renderWorldClocks();\n    setInterval(renderWorldClocks,1000);\n    loadPulse();\n    setInterval(function(){\n      if(document.visibilityState===\"visible\"){\n        loadPulse();\n      }\n    },120000);\n    runScanner(\"all\");\n    setInterval(function(){\n      if(document.visibilityState===\"visible\"){\n        runScanner(\"all\");\n      }\n    },300000);\n  }\n\n  Array.prototype.slice.call(document.querySelectorAll(\".scanner-button\")).forEach(function(item){\n    item.addEventListener(\"click\",function(){runScanner(item.getAttribute(\"data-scope\")||\"all\");});\n  });\n\n  loadDashboard();\n\n}());";
