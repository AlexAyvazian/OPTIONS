export const APP_HTML = "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n  <meta name=\"color-scheme\" content=\"dark\" />\n  <title>OptionGuard — Options Insight Command Center</title>\n  <link rel=\"stylesheet\" href=\"/styles.css?v=tahoe-20261208-1\" />\n  <script src=\"/app.js\" defer></script>\n</head>\n<body>\n  <div class=\"shell\">\n    <header class=\"topbar\">\n      <div>\n        <div class=\"eyebrow\">OPTIONGUARD</div>\n        <h1>Options Insight Command Center</h1>\n        <p>Raw evidence first. Insight second. No brokerage connection.</p>\n      </div>\n      <div class=\"badge\">FREE-FIRST DATA STACK</div>\n    </header>\n\n    <main>\n      <section class=\"query-card\">\n        <form id=\"analysis-form\" autocomplete=\"off\">\n          <label>Ticker<input id=\"symbol\" name=\"symbol\" placeholder=\"NVDA\" required /></label>\n          <label>Expiration <span>(optional — auto-selects)</span><input id=\"expiration\" name=\"expiration\" type=\"date\" /></label>\n          <label>Account size <span>(optional)</span><input id=\"accountSize\" name=\"accountSize\" type=\"number\" min=\"1\" step=\"1\" placeholder=\"50000\" /></label>\n          <label>Risk % <span>(max 10)</span><input id=\"riskPct\" name=\"riskPct\" type=\"number\" min=\"0.1\" max=\"10\" step=\"0.1\" placeholder=\"1\" /></label>\n          <label>Social handles <span>(optional)</span><input id=\"social\" name=\"social\" placeholder=\"realDonaldTrump\" /></label>\n          <details class=\"advanced\">\n            <summary>Advanced</summary>\n            <div class=\"advanced-grid\">\n              <label>SEC CIK<input id=\"cik\" name=\"cik\" inputmode=\"numeric\" placeholder=\"Optional\" /></label>\n              <label>Macro series<input id=\"macro\" name=\"macro\" placeholder=\"Defaults: DGS10, VIXCLS, FEDFUNDS\" /></label>\n            </div>\n          </details>\n          <button class=\"analyze-button\" type=\"submit\">Analyze setup</button>\n        </form>\n        <div id=\"request-status\" class=\"request-status\" aria-live=\"polite\"></div>\n      </section>\n      <section class=\"scanner-panel\" id=\"market-scanner\">\n        <div class=\"section-heading\">\n          <div>\n            <div class=\"eyebrow\">DAILY SCANNER ADD-ON</div>\n            <h2>Bullish / Bearish Market Scanner</h2>\n            <p class=\"muted\">Scan stocks and futures first, then open only the setups worth a deeper look.</p>\n          </div>\n          <div class=\"scanner-controls\" role=\"group\" aria-label=\"Market scanner scope\">\n            <button class=\"scanner-button\" type=\"button\" data-scope=\"all\">Scan all</button>\n            <button class=\"scanner-button secondary-button\" type=\"button\" data-scope=\"stocks\">Stocks</button>\n            <button class=\"scanner-button secondary-button\" type=\"button\" data-scope=\"futures\">Futures</button>\n          </div>\n        </div>\n        <div id=\"scanner-status\" class=\"request-status\" aria-live=\"polite\">Ready to scan.</div>\n        <div class=\"scanner-summary\">\n          <div class=\"metric\"><span>Bullish</span><strong id=\"scanner-bullish-count\">—</strong></div>\n          <div class=\"metric\"><span>Bearish</span><strong id=\"scanner-bearish-count\">—</strong></div>\n          <div class=\"metric\"><span>Neutral</span><strong id=\"scanner-neutral-count\">—</strong></div>\n          <div class=\"metric\"><span>Failed symbols</span><strong id=\"scanner-failure-count\">—</strong></div>\n        </div>\n        <div class=\"scanner-columns\">\n          <div>\n            <h3 class=\"scan-heading scan-bullish\">Bullish today</h3>\n            <div id=\"scanner-bullish\" class=\"stack\"></div>\n          </div>\n          <div>\n            <h3 class=\"scan-heading scan-bearish\">Bearish today</h3>\n            <div id=\"scanner-bearish\" class=\"stack\"></div>\n          </div>\n          <div>\n            <h3 class=\"scan-heading\">Neutral / unclear</h3>\n            <div id=\"scanner-neutral\" class=\"stack\"></div>\n          </div>\n        </div>\n        <div id=\"scanner-failures\" class=\"scanner-failures\"></div>\n        <p id=\"scanner-method\" class=\"muted scanner-method\"></p>\n      </section>\n\n\n      <section class=\"provider-section\">\n        <div class=\"section-heading\">\n          <div><div class=\"eyebrow\">CONNECTIONS</div><h2>Evidence sources</h2></div>\n          <div id=\"configured-count\" class=\"muted\"></div>\n        </div>\n        <div id=\"provider-status\" class=\"provider-grid\"></div>\n      </section>\n\n      <section id=\"analysis-results\" class=\"hidden\">\n        <section class=\"panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">RAW SOURCE VIEW</div><h2>What the sources actually reported</h2></div>\n            <div id=\"generated-at\" class=\"muted\"></div>\n          </div>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>Source bias</span><strong id=\"bias-value\">—</strong></div>\n            <div class=\"metric\"><span>Source confidence</span><strong id=\"confidence-value\">—</strong></div>\n            <div class=\"metric\"><span>Conflict</span><strong id=\"conflict-value\">—</strong></div>\n            <div class=\"metric\"><span>Auto expiration</span><strong id=\"selected-expiration\">—</strong></div>\n          </div>\n          <div class=\"table-wrap\">\n            <table>\n              <thead><tr><th>Source</th><th>Category</th><th>Direction</th><th>Strength</th><th>Confidence</th></tr></thead>\n              <tbody id=\"signals-body\"></tbody>\n            </table>\n          </div>\n        </section>\n\n        <section class=\"panel\" id=\"social-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">DIRECT ANNOUNCEMENTS</div><h2>Social / public catalysts</h2></div>\n            <strong id=\"social-severity\">NONE</strong>\n          </div>\n          <p class=\"muted\">The original post stays visible. Topic/ticker mapping is OptionGuard-derived and is not attributed to the author.</p>\n          <div id=\"social-events\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"panel\" id=\"news-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">BREAKING NEWS</div><h2>Deduplicated recent coverage</h2></div>\n            <strong id=\"news-duplicate-count\">0 duplicates removed</strong>\n          </div>\n          <p class=\"muted\">Same syndicated story is merged across providers. Catalyst tags are descriptive; OptionGuard does not invent bullish/bearish direction.</p>\n          <div id=\"news-events\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"decision-card\" id=\"trade-decision\">\n          <div class=\"decision-head\">\n            <div>\n              <div class=\"eyebrow\">OPTIONGUARD INSIGHT</div>\n              <h2 id=\"decision-symbol\">—</h2>\n            </div>\n            <strong id=\"decision-action\" class=\"decision-action\">WAIT</strong>\n          </div>\n          <div class=\"decision-grid\">\n            <div><span>Direction</span><strong id=\"decision-direction\">—</strong></div>\n            <div><span>Entry underlying</span><strong id=\"decision-entry\">—</strong></div>\n            <div><span>Stop / invalidation</span><strong id=\"decision-stop\">—</strong></div>\n            <div><span>Target underlying</span><strong id=\"decision-target\">—</strong></div>\n            <div><span>Contract</span><strong id=\"decision-contract\">—</strong></div>\n            <div><span>Ask / max loss</span><strong id=\"decision-cost\">—</strong></div>\n            <div><span>Breakeven</span><strong id=\"decision-breakeven\">—</strong></div>\n            <div><span>Position size</span><strong id=\"decision-size\">—</strong></div>\n            <div><span>IV expected move</span><strong id=\"decision-expected-move\">—</strong></div>\n            <div><span>Expected range</span><strong id=\"decision-expected-range\">—</strong></div>\n            <div><span>Rough breakeven probability</span><strong id=\"decision-probability\">—</strong></div>\n          </div>\n          <div class=\"split\">\n            <div><h3>Why</h3><div id=\"decision-reasons\" class=\"stack\"></div></div>\n            <div><h3>Warnings / missing</h3><div id=\"decision-warnings\" class=\"stack\"></div></div>\n          </div>\n          <p id=\"decision-probability-method\" class=\"muted\"></p>\n          <div class=\"journal-actions\">\n            <button id=\"live-monitor-toggle\" type=\"button\">Start live context</button>\n            <button id=\"save-journal\" type=\"button\">Save this analysis to journal</button>\n          </div>\n        </section>\n\n        <section class=\"panel\" id=\"live-monitor-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">LIVE CONTEXT</div><h2>Underlying monitor & prompts</h2></div>\n            <strong id=\"live-monitor-status\">OFF</strong>\n          </div>\n          <p class=\"muted\">Finnhub underlying checks run every 15 seconds while enabled. No brokerage or live option execution feed is connected. News/social/technical context refreshes every 5 minutes, capped at 78 refreshes per session to protect free API limits.</p>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>Underlying now</span><strong id=\"live-underlying\">—</strong></div>\n            <div class=\"metric\"><span>Option execution quote</span><strong id=\"live-option\">Not connected</strong></div>\n            <div class=\"metric\"><span>Option spread</span><strong id=\"live-spread\">Not connected</strong></div>\n            <div class=\"metric\"><span>Last check</span><strong id=\"live-checked\">—</strong></div>\n          </div>\n          <div id=\"live-prompts\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"panel\" id=\"journal-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">LOCAL JOURNAL</div><h2>Saved analyses</h2></div>\n            <button id=\"clear-journal\" class=\"secondary-button\" type=\"button\">Clear journal</button>\n          </div>\n          <p class=\"muted\">Saved only in this browser using localStorage. No paid database or external account required.</p>\n          <div id=\"journal-list\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"panel\" id=\"technicals-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">OPTIONGUARD-DERIVED</div><h2>5-minute technical context</h2></div>\n            <strong id=\"technical-trend\">—</strong>\n          </div>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>RSI 14</span><strong id=\"technical-rsi\">—</strong></div>\n            <div class=\"metric\"><span>EMA 9 / 21</span><strong id=\"technical-ema\">—</strong></div>\n            <div class=\"metric\"><span>VWAP</span><strong id=\"technical-vwap\">—</strong></div>\n            <div class=\"metric\"><span>MACD / signal</span><strong id=\"technical-macd\">—</strong></div>\n            <div class=\"metric\"><span>Support</span><strong id=\"technical-support\">—</strong></div>\n            <div class=\"metric\"><span>Resistance</span><strong id=\"technical-resistance\">—</strong></div>\n          </div>\n          <p id=\"technical-method\" class=\"muted\"></p>\n        </section>\n\n        <section class=\"panel\" id=\"options-derived\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">OPTIONS STRUCTURE</div><h2>Historical options structure</h2></div>\n            <span class=\"muted\">Per-source summaries; no cross-provider double counting</span>\n          </div>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>Historical chain sources</span><strong id=\"options-source-count\">0</strong></div>\n            <div class=\"metric\"><span>Median spread</span><strong id=\"options-median-spread\">—</strong></div>\n            <div class=\"metric\"><span>Put/call volume</span><strong id=\"options-pc-volume\">—</strong></div>\n            <div class=\"metric\"><span>Put/call OI</span><strong id=\"options-pc-oi\">—</strong></div>\n          </div>\n          <div id=\"options-source-list\" class=\"stack\"></div>\n        </section>\n\n        <section class=\"panel\" id=\"ownership-derived\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">ACTIVITY — NOT A RECOMMENDATION</div><h2>Insider & congressional activity</h2></div>\n          </div>\n          <div class=\"metrics-grid\">\n            <div class=\"metric\"><span>Recent SEC Form 4 / 4-A filings</span><strong id=\"insider-form4\">0</strong></div>\n            <div class=\"metric\"><span>Latest Form 4 filing</span><strong id=\"insider-latest\">—</strong></div>\n            <div class=\"metric\"><span>Senate trades</span><strong id=\"senate-trades\">0</strong></div>\n            <div class=\"metric\"><span>House trades</span><strong id=\"house-trades\">0</strong></div>\n          </div>\n          <p id=\"ownership-detail\" class=\"muted\"></p>\n          <p id=\"congress-attribution\" class=\"muted\"></p>\n        </section>\n\n        <div class=\"split\">\n          <section class=\"panel\"><h2>Freshness gate</h2><div id=\"freshness-list\" class=\"stack\"></div></section>\n          <section class=\"panel\"><h2>Provider failures</h2><div id=\"failures-list\" class=\"stack\"></div></section>\n        </div>\n\n        <section class=\"panel raw-panel\">\n          <div class=\"section-heading\">\n            <div><div class=\"eyebrow\">RAW DATA</div><h2>Source-by-source payloads</h2></div>\n            <span class=\"muted\">Open any source to inspect the uncollapsed provider payload.</span>\n          </div>\n          <div id=\"raw-evidence\"></div>\n        </section>\n      </section>\n    </main>\n  </div>\n</body>\n</html>";
export const APP_CSS = `:root{
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","Helvetica Neue",Inter,system-ui,sans-serif;
  color:#f5f8ff;
  background:#05070b;
  --bg:#05070b;
  --text:#f5f8ff;
  --muted:rgba(222,231,247,.64);
  --accent:#b9dcff;
  --accent-strong:#72b7ff;
  --green:#63e6ad;
  --red:#ff8d99;
  --amber:#ffd27a;
  --glass:rgba(19,27,42,.48);
  --glass-strong:rgba(23,33,52,.62);
  --glass-soft:rgba(255,255,255,.055);
  --line:rgba(214,229,255,.20);
  --line-soft:rgba(255,255,255,.075);
  --shadow:0 26px 80px rgba(0,0,0,.42),0 8px 28px rgba(0,12,35,.30);
  --glow:0 0 0 1px rgba(255,255,255,.04) inset,0 0 34px rgba(80,166,255,.08);
  --radius:26px;
  color-scheme:dark;
}
*{box-sizing:border-box}
html{min-height:100%;background:#05070b}
body{
  margin:0;
  min-height:100vh;
  color:var(--text);
  background:
    radial-gradient(circle at 10% 0%,rgba(62,142,255,.20),transparent 34rem),
    radial-gradient(circle at 88% 14%,rgba(139,95,255,.14),transparent 30rem),
    radial-gradient(circle at 45% 86%,rgba(38,199,255,.08),transparent 34rem),
    linear-gradient(180deg,#07101d 0%,#05070b 38%,#080a10 100%);
  background-attachment:fixed;
  letter-spacing:-.01em;
  -webkit-font-smoothing:antialiased;
  text-rendering:optimizeLegibility;
}
body::before{
  content:"";
  position:fixed;
  inset:-20vh -15vw;
  pointer-events:none;
  z-index:-1;
  background:
    radial-gradient(ellipse at 22% 12%,rgba(119,190,255,.18),transparent 28%),
    radial-gradient(ellipse at 82% 28%,rgba(117,95,255,.12),transparent 24%),
    radial-gradient(ellipse at 55% 70%,rgba(31,202,255,.07),transparent 26%);
  filter:blur(40px) saturate(130%);
  animation:ambientShift 18s ease-in-out infinite alternate;
}
@keyframes ambientShift{
  from{transform:translate3d(-1.5%,0,0) scale(1)}
  to{transform:translate3d(1.5%,1%,0) scale(1.035)}
}
button,input,summary{font:inherit}
button{-webkit-tap-highlight-color:transparent}
.shell{width:min(1500px,calc(100% - 30px));margin:auto;padding:26px 0 84px}
.topbar{
  position:relative;
  display:flex;
  justify-content:space-between;
  gap:22px;
  align-items:flex-start;
  padding:24px 26px;
  margin-bottom:4px;
  overflow:hidden;
  border:1px solid rgba(221,235,255,.24);
  border-radius:32px;
  background:
    linear-gradient(145deg,rgba(255,255,255,.095),rgba(255,255,255,.025) 38%,rgba(104,163,255,.045)),
    rgba(14,22,35,.46);
  backdrop-filter:blur(30px) saturate(185%);
  -webkit-backdrop-filter:blur(30px) saturate(185%);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.22),
    inset 0 -1px 0 rgba(255,255,255,.035),
    0 26px 65px rgba(0,0,0,.30),
    0 0 52px rgba(73,157,255,.08);
}
.topbar::before{
  content:"";
  position:absolute;
  inset:1px;
  pointer-events:none;
  border:1px solid rgba(255,255,255,.07);
  border-radius:30px;
}
.topbar::after{
  content:"";
  position:absolute;
  width:340px;
  height:160px;
  right:-80px;
  top:-105px;
  pointer-events:none;
  border-radius:999px;
  background:radial-gradient(circle,rgba(143,203,255,.24),transparent 67%);
  filter:blur(10px);
}
.eyebrow{
  color:var(--accent);
  font-size:11px;
  font-weight:750;
  letter-spacing:.17em;
  text-shadow:0 0 20px rgba(112,184,255,.34);
}
h1{
  font-size:clamp(31px,4vw,52px);
  line-height:1.03;
  letter-spacing:-.045em;
  margin:6px 0 9px;
  font-weight:730;
}
h2{font-size:22px;letter-spacing:-.025em;margin:4px 0;font-weight:680}
h3{font-size:15px;letter-spacing:-.012em}
p{margin:6px 0}
.muted{color:var(--muted)}
.badge{
  position:relative;
  z-index:1;
  border:1px solid rgba(213,231,255,.22);
  border-radius:999px;
  padding:9px 13px;
  font-size:11px;
  font-weight:700;
  letter-spacing:.04em;
  color:#dbeaff;
  background:linear-gradient(180deg,rgba(255,255,255,.11),rgba(255,255,255,.035));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.17),0 8px 26px rgba(0,0,0,.14);
  backdrop-filter:blur(16px);
  -webkit-backdrop-filter:blur(16px);
}
.glass-surface,
.query-card,.provider-section,.panel,.decision-card,.scanner-panel{
  position:relative;
  overflow:hidden;
  border:1px solid rgba(218,232,255,.19);
  border-radius:var(--radius);
  background:
    linear-gradient(145deg,rgba(255,255,255,.075),rgba(255,255,255,.018) 42%,rgba(99,161,255,.028)),
    var(--glass);
  backdrop-filter:blur(28px) saturate(180%);
  -webkit-backdrop-filter:blur(28px) saturate(180%);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.17),
    inset 0 -1px 0 rgba(255,255,255,.025),
    var(--shadow),
    var(--glow);
  padding:19px;
  margin-top:18px;
  transition:border-color .25s ease,box-shadow .25s ease,transform .25s ease,background .25s ease;
}
.query-card::before,.provider-section::before,.panel::before,.decision-card::before,.scanner-panel::before{
  content:"";
  position:absolute;
  inset:2px;
  pointer-events:none;
  border:1px solid rgba(255,255,255,.065);
  border-radius:calc(var(--radius) - 3px);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.04);
}
.query-card::after,.provider-section::after,.panel::after,.decision-card::after,.scanner-panel::after{
  content:"";
  position:absolute;
  width:280px;
  height:120px;
  right:-100px;
  top:-78px;
  pointer-events:none;
  border-radius:999px;
  background:radial-gradient(circle,rgba(116,185,255,.10),transparent 68%);
  filter:blur(8px);
}
.query-card:hover,.provider-section:hover,.panel:hover,.decision-card:hover,.scanner-panel:hover{
  border-color:rgba(212,231,255,.28);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.20),
    inset 0 -1px 0 rgba(255,255,255,.03),
    0 30px 88px rgba(0,0,0,.44),
    0 0 46px rgba(87,167,255,.10);
}
.topbar,.section-heading,.decision-head{display:flex;justify-content:space-between;gap:20px;align-items:flex-start}
#analysis-form{position:relative;z-index:1;display:grid;grid-template-columns:repeat(5,minmax(130px,1fr));gap:12px;align-items:end}
label{font-size:12px;font-weight:650;color:rgba(224,234,249,.78)}
label span{font-weight:500;color:var(--muted)}
input{
  width:100%;
  height:46px;
  margin-top:7px;
  border:1px solid rgba(216,232,255,.16);
  border-radius:14px;
  background:
    linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.025)),
    rgba(4,10,18,.42);
  color:var(--text);
  padding:0 13px;
  outline:none;
  backdrop-filter:blur(18px);
  -webkit-backdrop-filter:blur(18px);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 8px 24px rgba(0,0,0,.12);
  transition:border-color .2s ease,box-shadow .2s ease,background .2s ease;
}
input::placeholder{color:rgba(207,220,240,.34)}
input:focus{
  border-color:rgba(125,190,255,.62);
  background:linear-gradient(180deg,rgba(255,255,255,.095),rgba(255,255,255,.035)),rgba(8,17,29,.52);
  box-shadow:0 0 0 3px rgba(91,164,255,.12),inset 0 1px 0 rgba(255,255,255,.12),0 0 28px rgba(79,159,255,.12);
}
.advanced{grid-column:1/-2}
.advanced summary{cursor:pointer;color:var(--muted);font-size:12px}
.advanced-grid{display:grid;grid-template-columns:1fr 2fr;gap:12px;margin-top:10px}
.analyze-button,.scanner-button{
  position:relative;
  height:46px;
  border:1px solid rgba(255,255,255,.38);
  border-radius:15px;
  background:
    linear-gradient(180deg,rgba(255,255,255,.95),rgba(213,235,255,.82) 50%,rgba(184,219,255,.88));
  color:#07111f;
  font-weight:780;
  cursor:pointer;
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.95),
    inset 0 -1px 0 rgba(0,35,80,.10),
    0 12px 30px rgba(72,154,255,.20),
    0 0 22px rgba(105,186,255,.13);
  transition:transform .18s ease,filter .18s ease,box-shadow .18s ease;
}
.analyze-button:hover,.scanner-button:hover{transform:translateY(-1px);filter:brightness(1.035);box-shadow:inset 0 1px 0 #fff,0 15px 36px rgba(72,154,255,.28),0 0 26px rgba(105,186,255,.18)}
.analyze-button:active,.scanner-button:active{transform:translateY(1px) scale(.995)}
.request-status{position:relative;z-index:1;min-height:18px;margin-top:10px;color:var(--muted);font-size:12px}
.request-status.error{color:var(--red)}
.provider-grid{position:relative;z-index:1;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:14px}
.provider-chip,.metric,.decision-grid>div,.item,.scan-card,.raw-panel details{
  position:relative;
  border:1px solid rgba(216,232,255,.13);
  background:
    linear-gradient(145deg,rgba(255,255,255,.062),rgba(255,255,255,.012) 48%,rgba(96,164,255,.018)),
    rgba(5,12,22,.38);
  backdrop-filter:blur(18px) saturate(150%);
  -webkit-backdrop-filter:blur(18px) saturate(150%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.07),inset 0 0 0 1px rgba(255,255,255,.025),0 10px 30px rgba(0,0,0,.12);
}
.provider-chip{
  border-radius:17px;
  padding:12px;
}
.provider-chip::after,.metric::after,.decision-grid>div::after,.item::after,.scan-card::after{
  content:"";
  position:absolute;
  inset:2px;
  border:1px solid rgba(255,255,255,.035);
  border-radius:inherit;
  pointer-events:none;
}
.provider-chip.configured{
  border-color:rgba(99,230,173,.30);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 0 24px rgba(99,230,173,.045);
}
.provider-chip strong{display:block}
.provider-state{font-size:11px;color:var(--muted);margin-top:5px}
.hidden{display:none}
.metrics-grid,.decision-grid{position:relative;z-index:1;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px}
.metric,.decision-grid>div{border-radius:17px;padding:14px}
.metric span,.decision-grid span{display:block;color:var(--muted);font-size:10px;text-transform:uppercase;letter-spacing:.09em}
.metric strong,.decision-grid strong{display:block;margin-top:7px;font-size:17px;letter-spacing:-.02em}
.decision-card{
  border-color:rgba(144,198,255,.28);
  background:
    linear-gradient(145deg,rgba(114,183,255,.10),rgba(255,255,255,.02) 42%,rgba(113,84,255,.04)),
    rgba(15,25,42,.52);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.19),
    0 30px 88px rgba(0,0,0,.42),
    0 0 54px rgba(80,163,255,.11);
}
.decision-action{font-size:38px;letter-spacing:.025em;text-shadow:0 0 28px currentColor}
.action-enter{color:var(--green)}.action-wait{color:var(--amber)}.action-reject{color:var(--red)}
.split{position:relative;z-index:1;display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
.stack{display:grid;gap:9px;margin-top:10px}
.item{border-radius:15px;padding:12px}
.item-meta{color:var(--muted);font-size:11px;margin-top:5px}
.table-wrap{
  position:relative;
  z-index:1;
  overflow:auto;
  margin-top:14px;
  border:1px solid rgba(216,232,255,.10);
  border-radius:17px;
  background:rgba(5,12,22,.24);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.04);
}
table{width:100%;border-collapse:collapse}
th,td{padding:11px;border-bottom:1px solid rgba(216,232,255,.08);text-align:left;font-size:12px}
th{color:var(--muted);font-weight:650;background:rgba(255,255,255,.025)}
.raw-panel summary{cursor:pointer;font-weight:700}
.raw-panel pre{overflow:auto;max-height:520px;font-size:11px;white-space:pre-wrap;color:#dce7f8}
.signal-meter{height:8px;background:rgba(255,255,255,.07);border-radius:99px;overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.35)}
.journal-actions{position:relative;z-index:1;margin-top:14px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
#save-journal,.secondary-button,#live-monitor-toggle,.scan-action{
  border:1px solid rgba(216,232,255,.16);
  border-radius:14px;
  padding:10px 14px;
  background:
    linear-gradient(180deg,rgba(255,255,255,.075),rgba(255,255,255,.025)),
    rgba(10,18,30,.42);
  color:var(--text);
  font-weight:680;
  cursor:pointer;
  backdrop-filter:blur(16px);
  -webkit-backdrop-filter:blur(16px);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 8px 22px rgba(0,0,0,.12);
  transition:border-color .18s ease,background .18s ease,transform .18s ease,box-shadow .18s ease;
}
#save-journal:hover,.secondary-button:hover,#live-monitor-toggle:hover,.scan-action:hover{
  transform:translateY(-1px);
  border-color:rgba(148,201,255,.34);
  background:linear-gradient(180deg,rgba(255,255,255,.105),rgba(255,255,255,.035)),rgba(12,23,39,.48);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.11),0 10px 26px rgba(0,0,0,.14),0 0 24px rgba(80,165,255,.06);
}
.secondary-button{color:#cbd9ed}
.news-link{color:#acd8ff;text-decoration:none;text-shadow:0 0 20px rgba(95,178,255,.18)}
.news-link:hover{text-decoration:underline}
.scanner-panel{
  border-color:rgba(147,203,255,.26);
  background:
    linear-gradient(145deg,rgba(102,179,255,.08),rgba(255,255,255,.018) 42%,rgba(112,81,255,.03)),
    rgba(14,24,40,.52);
}
.scanner-controls{position:relative;z-index:1;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.scanner-button{height:auto;min-height:42px;padding:10px 14px}
.scanner-button.secondary-button{
  color:#eaf4ff;
  background:linear-gradient(180deg,rgba(255,255,255,.09),rgba(255,255,255,.028)),rgba(14,24,40,.40);
  border-color:rgba(216,232,255,.16);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.10),0 10px 24px rgba(0,0,0,.12);
}
.scanner-button:disabled{opacity:.55;cursor:wait;transform:none}
.scanner-summary{position:relative;z-index:1;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px}
.scanner-columns{position:relative;z-index:1;display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:16px}
.scan-heading{margin:0 0 8px;color:var(--muted)}
.scan-bullish{color:var(--green);text-shadow:0 0 20px rgba(99,230,173,.16)}
.scan-bearish{color:var(--red);text-shadow:0 0 20px rgba(255,141,153,.15)}
.scan-card{
  border-radius:18px;
  padding:13px;
  transition:border-color .18s ease,transform .18s ease,box-shadow .18s ease;
}
.scan-card:hover{
  transform:translateY(-1px);
  border-color:rgba(199,222,255,.22);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 14px 32px rgba(0,0,0,.16),0 0 24px rgba(88,166,255,.05);
}
.scan-card-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
.scan-symbol{font-size:18px;letter-spacing:-.025em}
.scan-score{font-size:18px;font-weight:780}
.scan-score.bullish{color:var(--green);text-shadow:0 0 22px rgba(99,230,173,.24)}
.scan-score.bearish{color:var(--red);text-shadow:0 0 22px rgba(255,141,153,.22)}
.scan-meta{color:var(--muted);font-size:11px;margin-top:5px}
.scan-reasons{margin:8px 0 0;padding-left:18px;color:#d3deee;font-size:12px}
.scanner-failures{position:relative;z-index:1;margin-top:12px;color:var(--amber);font-size:12px}
.scanner-method{position:relative;z-index:1;margin-top:12px}
::selection{background:rgba(115,181,255,.28);color:#fff}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:rgba(220,234,255,.14);border:3px solid transparent;background-clip:padding-box;border-radius:999px}
::-webkit-scrollbar-thumb:hover{background:rgba(220,234,255,.24);border:3px solid transparent;background-clip:padding-box}
@media(max-width:900px){
  #analysis-form{grid-template-columns:1fr 1fr}
  .advanced{grid-column:1/-1}
  .metrics-grid,.decision-grid{grid-template-columns:1fr 1fr}
  .split{grid-template-columns:1fr}
  .scanner-columns{grid-template-columns:1fr}
  .scanner-summary{grid-template-columns:1fr 1fr}
}
@media(max-width:560px){
  .shell{width:min(100% - 18px,1500px);padding-top:10px}
  .topbar{display:block;padding:20px;border-radius:27px}
  .topbar::before{border-radius:25px}
  .badge{display:inline-block;margin-top:13px}
  h1{font-size:34px}
  .query-card,.provider-section,.panel,.decision-card,.scanner-panel{border-radius:22px;padding:15px;margin-top:12px}
  .query-card::before,.provider-section::before,.panel::before,.decision-card::before,.scanner-panel::before{border-radius:19px}
  #analysis-form,.metrics-grid,.decision-grid{grid-template-columns:1fr}
  .advanced-grid{grid-template-columns:1fr}
  .scanner-summary{grid-template-columns:1fr 1fr}
  .scanner-controls{justify-content:flex-start}
  .section-heading,.decision-head{gap:12px;align-items:flex-start}
}
@media(prefers-reduced-motion:reduce){
  *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
}
`;
export const APP_JS = "(function () {\n  var form=document.getElementById(\"analysis-form\");\n  var status=document.getElementById(\"request-status\");\n  var button=form.querySelector(\"button[type=submit]\");\n  var results=document.getElementById(\"analysis-results\");\n  var lastPayload=null;\n  var API_BASE=\\\"https://optionguard-api.optionguard-alex.workers.dev\\\";\\n  function apiUrl(path){return API_BASE+path;}\\n\n  function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}\n  function make(tag,className,text){var n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;}\n  function money(value){var n=Number(value);return Number.isFinite(n)?\"$\"+n.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}):\"—\";}\n  function number(value,digits){var n=Number(value);return Number.isFinite(n)?n.toFixed(digits==null?2:digits):\"—\";}\n  function percent(value){var n=Number(value);return Number.isFinite(n)?Math.round(n)+\"%\":\"—\";}\n  function time(value){var d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString():\"—\";}\n\n  function renderProviders(items){\n    var root=document.getElementById(\"provider-status\");clear(root);\n    var configured=0;\n    (items||[]).forEach(function(item){\n      if(item.configured)configured+=1;\n      var card=make(\"div\",\"provider-chip\"+(item.configured?\" configured\":\"\"));\n      card.appendChild(make(\"strong\",\"\",item.name));\n      var state=item.configured?\"Ready\":(\"Missing: \"+(item.missing||[]).join(\", \"));\n      if(item.access)state+=\" · \"+item.access;\n      card.appendChild(make(\"div\",\"provider-state\",state));\n      root.appendChild(card);\n    });\n    document.getElementById(\"configured-count\").textContent=configured+\" / \"+(items||[]).length+\" ready\";\n  }\n\n  function renderSignals(items){\n    var body=document.getElementById(\"signals-body\");clear(body);\n    if(!items||!items.length){\n      var row=document.createElement(\"tr\");var cell=document.createElement(\"td\");cell.colSpan=5;cell.textContent=\"No explicit provider recommendation signal returned.\";row.appendChild(cell);body.appendChild(row);return;\n    }\n    items.forEach(function(item){\n      var row=document.createElement(\"tr\");\n      [item.source,item.category,item.direction,percent(Number(item.strength)*100),percent(Number(item.confidence)*100)].forEach(function(value){\n        row.appendChild(make(\"td\",\"\",String(value)));\n      });\n      body.appendChild(row);\n    });\n  }\n\n  function renderSocial(social){\n    social=social||{};var events=social.events||[];\n    document.getElementById(\"social-severity\").textContent=String(social.highestSeverity||\"none\").toUpperCase();\n    var root=document.getElementById(\"social-events\");clear(root);\n    if(!events.length){root.appendChild(make(\"div\",\"item\",\"No recent public social catalyst was returned.\"));return;}\n    events.forEach(function(event){\n      var card=make(\"div\",\"item\");\n      card.appendChild(make(\"strong\",\"\",(event.authorName||event.authorHandle||event.source)+\" · \"+String(event.severity).toUpperCase()));\n      card.appendChild(make(\"div\",\"\",event.rawText));\n      var meta=time(event.timestamp)+\" · topics: \"+((event.topics||[]).join(\", \")||\"none\")+\" · affected: \"+((event.affectedAssets||[]).join(\", \")||\"none\");\n      card.appendChild(make(\"div\",\"item-meta\",meta));\n      root.appendChild(card);\n    });\n  }\n\n  function renderNews(news){\n    news=news||{};var articles=news.articles||[];\n    document.getElementById(\"news-duplicate-count\").textContent=String(news.duplicatesRemoved||0)+\" duplicates removed\";\n    var root=document.getElementById(\"news-events\");clear(root);\n    if(!articles.length){root.appendChild(make(\"div\",\"item\",\"No recent deduplicated news was returned.\"));return;}\n    articles.slice(0,20).forEach(function(article){\n      var card=make(\"div\",\"item\");\n      if(article.url){\n        var link=document.createElement(\"a\");link.className=\"news-link\";link.href=article.url;link.target=\"_blank\";link.rel=\"noopener noreferrer\";link.textContent=article.title;card.appendChild(link);\n      }else{\n        card.appendChild(make(\"strong\",\"\",article.title));\n      }\n      if(article.description)card.appendChild(make(\"div\",\"\",article.description));\n      var tags=(article.catalystTypes||[]).join(\", \")||\"none\";\n      var providers=(article.providers||[]).join(\", \")||\"unknown\";\n      card.appendChild(make(\"div\",\"item-meta\",(article.publishedAt?time(article.publishedAt)+\" · \":\"\")+\"providers: \"+providers+\" · catalyst tags: \"+tags+\" · direction: not assigned\"));\n      root.appendChild(card);\n    });\n  }\n\n  function renderList(rootId,items,emptyText){\n    var root=document.getElementById(rootId);clear(root);\n    if(!items||!items.length){root.appendChild(make(\"div\",\"item\",emptyText));return;}\n    items.forEach(function(value){root.appendChild(make(\"div\",\"item\",String(value)));});\n  }\n\n  function renderTradePlan(plan){\n    plan=plan||{};\n    document.getElementById(\"decision-symbol\").textContent=plan.symbol||\"—\";\n    var action=document.getElementById(\"decision-action\");\n    action.textContent=String(plan.action||\"wait\").toUpperCase();\n    action.className=\"decision-action action-\"+String(plan.action||\"wait\");\n    document.getElementById(\"decision-direction\").textContent=plan.direction||\"—\";\n    document.getElementById(\"decision-entry\").textContent=money(plan.entryUnderlying);\n    document.getElementById(\"decision-stop\").textContent=money(plan.stopUnderlying);\n    document.getElementById(\"decision-target\").textContent=money(plan.targetUnderlying);\n    var c=plan.contract;\n    document.getElementById(\"decision-contract\").textContent=c?(String(c.type).toUpperCase()+\" \"+money(c.strike)+\" · \"+(c.expiration||\"—\")):\"—\";\n    document.getElementById(\"decision-cost\").textContent=c?(money(c.ask)+\" / \"+money(c.maxLossPerContract)):\"—\";\n    document.getElementById(\"decision-breakeven\").textContent=c?money(c.breakeven):\"—\";\n    var p=plan.positionSize;\n    document.getElementById(\"decision-size\").textContent=p?(p.contracts+\" contract\"+(p.contracts===1?\"\":\"s\")+\" · \"+money(p.plannedMaxLoss)+\" planned max loss\"):\"Not calculated\";\n    var expected=plan.expectedMove;\n    document.getElementById(\"decision-expected-move\").textContent=expected?(money(expected.move)+\" · \"+number(expected.movePct,2)+\"% · \"+expected.dte+\" DTE\"):\"—\";\n    document.getElementById(\"decision-expected-range\").textContent=expected?(money(expected.lower)+\" – \"+money(expected.upper)):\"—\";\n    var probability=plan.breakevenProbability;\n    document.getElementById(\"decision-probability\").textContent=probability?(number(probability.probabilityPct,2)+\"% above/below \"+money(probability.threshold)):\"—\";\n    document.getElementById(\"decision-probability-method\").textContent=probability?(probability.method||\"\"):\"\";\n    renderList(\"decision-reasons\",plan.reasons||[],\"No positive confirmation yet.\");\n    renderList(\"decision-warnings\",(plan.warnings||[]).concat((plan.missing||[]).map(function(v){return \"Missing: \"+v;})),\"No material warnings.\");\n  }\n\n  function renderTechnicals(t){\n    t=t||{};\n    document.getElementById(\"technical-trend\").textContent=String(t.trend||\"unavailable\").toUpperCase();\n    document.getElementById(\"technical-rsi\").textContent=number(t.rsi14,1);\n    document.getElementById(\"technical-ema\").textContent=number(t.ema9,2)+\" / \"+number(t.ema21,2);\n    document.getElementById(\"technical-vwap\").textContent=money(t.vwap);\n    document.getElementById(\"technical-macd\").textContent=number(t.macd,3)+\" / \"+number(t.macdSignal,3);\n    document.getElementById(\"technical-support\").textContent=money(t.support);\n    document.getElementById(\"technical-resistance\").textContent=money(t.resistance);\n    document.getElementById(\"technical-method\").textContent=t.method||\"\";\n  }\n\n  function renderOptions(options){\n    options=options||{};var cross=options.crossSource||{};var sources=options.sources||[];\n    document.getElementById(\"options-source-count\").textContent=String(cross.sourceCount||0);\n    document.getElementById(\"options-median-spread\").textContent=cross.medianSpreadPct==null?\"—\":number(cross.medianSpreadPct,2)+\"%\";\n    document.getElementById(\"options-pc-volume\").textContent=number(cross.medianPutCallVolumeRatio,2);\n    document.getElementById(\"options-pc-oi\").textContent=number(cross.medianPutCallOpenInterestRatio,2);\n    var root=document.getElementById(\"options-source-list\");clear(root);\n    if(!sources.length){root.appendChild(make(\"div\",\"item\",\"No historical options chain is available.\"));return;}\n    sources.forEach(function(s){\n      var card=make(\"div\",\"item\");\n      card.appendChild(make(\"strong\",\"\",s.source+\" · \"+s.contractCount+\" contracts · \"+s.liquidity));\n      card.appendChild(make(\"div\",\"item-meta\",\"spread \"+number(s.medianSpreadPct,2)+\"% · P/C volume \"+number(s.putCallVolumeRatio,2)+\" · P/C OI \"+number(s.putCallOpenInterestRatio,2)));\n      root.appendChild(card);\n    });\n  }\n\n  function renderOwnership(o){\n    var insider=(o&&o.insider)||{};var government=(o&&o.government)||{};var senate=government.senate||{};var house=government.house||{};\n    document.getElementById(\"insider-form4\").textContent=String(insider.form4Count||0);\n    document.getElementById(\"insider-latest\").textContent=insider.latestFilingDate||\"—\";\n    document.getElementById(\"senate-trades\").textContent=String(senate.recordCount||0);\n    document.getElementById(\"house-trades\").textContent=String(house.recordCount||0);\n    document.getElementById(\"ownership-detail\").textContent=(insider.method||\"Descriptive activity only.\")+\" Congressional disclosures are descriptive only; no bullish/bearish direction is assigned.\";\n    var attribution=document.getElementById(\"congress-attribution\");clear(attribution);\n    if(government.attributionRequired){\n      attribution.appendChild(document.createTextNode(\"Congressional disclosure normalization: \"));\n      var link=document.createElement(\"a\");link.className=\"news-link\";link.href=\"https://www.bargo.ai/free-apis/congress\";link.target=\"_blank\";link.rel=\"noopener noreferrer\";link.textContent=\"Bargo Congress API\";attribution.appendChild(link);\n      attribution.appendChild(document.createTextNode(\" · derived from official STOCK Act filings.\"));\n    }\n  }\n\n  function renderFreshness(items){\n    var root=document.getElementById(\"freshness-list\");clear(root);\n    if(!items||!items.length){root.appendChild(make(\"div\",\"item\",\"No freshness assessments.\"));return;}\n    items.forEach(function(item){\n      root.appendChild(make(\"div\",\"item\",item.source+\" · \"+item.category+\" · \"+item.status+(item.observedAt?\" · \"+time(item.observedAt):\"\")));\n    });\n  }\n\n  function renderFailures(items){\n    var root=document.getElementById(\"failures-list\");clear(root);\n    if(!items||!items.length){root.appendChild(make(\"div\",\"item\",\"No provider operations failed.\"));return;}\n    items.forEach(function(item){root.appendChild(make(\"div\",\"item\",item.source+\" · \"+item.operation+\" · \"+item.message));});\n  }\n\n  var JOURNAL_KEY=\"optionguard-journal-v1\";\n\n  function readJournal(){\n    try{\n      var raw=localStorage.getItem(JOURNAL_KEY);\n      var parsed=raw?JSON.parse(raw):[];\n      return Array.isArray(parsed)?parsed:[];\n    }catch(_error){return [];}\n  }\n\n  function renderJournal(){\n    var entries=readJournal();\n    var root=document.getElementById(\"journal-list\");clear(root);\n    if(!entries.length){root.appendChild(make(\"div\",\"item\",\"No saved analyses yet.\"));return;}\n    entries.slice().reverse().forEach(function(entry){\n      var card=make(\"div\",\"item\");\n      var plan=entry.tradePlan||{};\n      card.appendChild(make(\"strong\",\"\",(plan.symbol||\"—\")+\" · \"+String(plan.action||\"wait\").toUpperCase()+\" · \"+String(plan.direction||\"neutral\").toUpperCase()));\n      var contract=plan.contract;\n      var summary=(contract?(String(contract.type).toUpperCase()+\" \"+money(contract.strike)+\" \"+(contract.expiration||\"\")):\"No contract\")+\" · entry \"+money(plan.entryUnderlying)+\" · target \"+money(plan.targetUnderlying)+\" · stop \"+money(plan.stopUnderlying);\n      card.appendChild(make(\"div\",\"\",summary));\n      card.appendChild(make(\"div\",\"item-meta\",\"Saved \"+time(entry.savedAt)+\" · generated \"+time(entry.generatedAt)));\n      root.appendChild(card);\n    });\n  }\n\n  function saveJournalEntry(){\n    if(!lastPayload||!lastPayload.tradePlan)return;\n    var entries=readJournal();\n    entries.push({\n      savedAt:new Date().toISOString(),\n      generatedAt:lastPayload.snapshot&&lastPayload.snapshot.generatedAt,\n      tradePlan:lastPayload.tradePlan,\n      synthesis:lastPayload.analysis&&lastPayload.analysis.synthesis,\n      technicals:lastPayload.technicals,\n      social:lastPayload.social,\n      news:lastPayload.news\n    });\n    if(entries.length>100)entries=entries.slice(entries.length-100);\n    try{localStorage.setItem(JOURNAL_KEY,JSON.stringify(entries));}catch(_error){}\n    renderJournal();\n  }\n\n  function renderRawEvidence(items){\n    var root=document.getElementById(\"raw-evidence\");clear(root);\n    if(!items||!items.length){root.appendChild(make(\"div\",\"item\",\"No raw provider evidence.\"));return;}\n    items.forEach(function(item,index){\n      var details=document.createElement(\"details\");\n      var summary=document.createElement(\"summary\");\n      summary.textContent=item.source+\" · \"+item.category+\" · \"+(Array.isArray(item.data)?item.data.length+\" records\":\"object\");\n      details.appendChild(summary);\n      details.addEventListener(\"toggle\",function(){\n        if(!details.open||details.dataset.rendered===\"true\"||!lastPayload)return;\n        details.dataset.rendered=\"true\";\n        var pre=document.createElement(\"pre\");\n        pre.textContent=JSON.stringify(lastPayload.snapshot.evidence[index].raw,null,2);\n        details.appendChild(pre);\n      });\n      root.appendChild(details);\n    });\n  }\n\n  function render(data){\n    lastPayload=data;\n    renderProviders(data.providerStatus||[]);\n    var synthesis=(data.analysis&&data.analysis.synthesis)||{};\n    document.getElementById(\"bias-value\").textContent=synthesis.bias||\"neutral\";\n    document.getElementById(\"confidence-value\").textContent=percent(synthesis.confidence||0);\n    document.getElementById(\"conflict-value\").textContent=synthesis.conflict?\"YES\":\"NO\";\n    document.getElementById(\"selected-expiration\").textContent=data.snapshot.selectedExpiration||\"—\";\n    document.getElementById(\"generated-at\").textContent=\"Generated \"+time(data.snapshot.generatedAt);\n    renderSignals((data.analysis&&data.analysis.signals)||[]);\n    renderSocial(data.social||{});\n    renderNews(data.news||{});\n    renderTradePlan(data.tradePlan||{});\n    renderTechnicals(data.technicals||{});\n    renderOptions(data.options||{});\n    renderOwnership(data.ownership||{});\n    renderFreshness((data.analysis&&data.analysis.freshness)||[]);\n    renderFailures((data.snapshot&&data.snapshot.failures)||[]);\n    renderRawEvidence((data.snapshot&&data.snapshot.evidence)||[]);\n    results.classList.remove(\"hidden\");\n  }\n\n  var liveQuoteTimer=null;\n  var liveContextTimer=null;\n  var liveContextRefreshes=0;\n  var LIVE_CONTEXT_LIMIT=78;\n\n  function buildAnalysisParams(profile){\n    var data=new FormData(form);\n    var symbol=String(data.get(\"symbol\")||\"\").trim().toUpperCase();\n    if(!symbol)return null;\n    var params=new URLSearchParams();params.set(\"symbol\",symbol);\n    [\"expiration\",\"accountSize\",\"riskPct\",\"social\",\"cik\",\"macro\"].forEach(function(name){\n      var value=String(data.get(name)||\"\").trim();if(value)params.set(name,value);\n    });\n    if(profile)params.set(\"profile\",profile);\n    return params;\n  }\n\n  function mergeLiveContext(previous,next){\n    if(!previous)return next;\n    var staticCategories={\"filings\":true,\"fundamentals\":true,\"macro\":true,\"congress-trades\":true};\n    var oldEvidence=(previous.snapshot&&previous.snapshot.evidence)||[];\n    var staticEvidence=oldEvidence.filter(function(item){return staticCategories[item.category]===true;});\n    var liveEvidence=(next.snapshot&&next.snapshot.evidence)||[];\n    next.snapshot.evidence=liveEvidence.concat(staticEvidence);\n    if(\n      previous.ownership &&\n      next.ownership &&\n      !next.ownership.insider.source &&\n      !next.ownership.government.source\n    ){\n      next.ownership=previous.ownership;\n    }\n    return next;\n  }\n\n  async function runAnalysis(profile,silent){\n    var params=buildAnalysisParams(profile);\n    if(!params)return null;\n    if(!silent){\n      button.disabled=true;\n      status.className=\"request-status\";\n      status.textContent=\"Collecting live evidence, announcements and risk context…\";\n    }\n    try{\n      var response=await fetch(apiUrl(\"/api/analyze?\"+params.toString()),{headers:{Accept:\"application/json\"}});\n      var payload=await response.json();\n      if(!response.ok)throw new Error(payload.error||\"Analysis request failed\");\n      if(profile===\"live\")payload=mergeLiveContext(lastPayload,payload);\n      render(payload);\n      if(!silent){\n        status.textContent=\"Collected \"+payload.snapshot.evidence.length+\" evidence blocks; \"+payload.snapshot.failures.length+\" provider operations failed.\";\n      }\n      return payload;\n    }catch(error){\n      if(!silent){\n        status.className=\"request-status error\";\n        status.textContent=error instanceof Error?error.message:String(error);\n      }\n      return null;\n    }finally{\n      if(!silent)button.disabled=false;\n    }\n  }\n\n  function livePrompt(textValue,kind){\n    var root=document.getElementById(\"live-prompts\");\n    var item=make(\"div\",\"item\"+(kind?\" \"+kind:\"\"),textValue);\n    root.appendChild(item);\n  }\n\n  function renderLiveMonitor(payload){\n    var underlying=payload&&payload.underlying;\n    var option=payload&&payload.option;\n    document.getElementById(\"live-underlying\").textContent=underlying?money(underlying.last):\"—\";\n    document.getElementById(\"live-option\").textContent=option?(money(option.bid)+\" / \"+money(option.ask)):\"Not connected\";\n    document.getElementById(\"live-checked\").textContent=payload?time(payload.generatedAt):\"—\";\n    var spread=null;\n    if(option&&Number.isFinite(Number(option.bid))&&Number.isFinite(Number(option.ask))){\n      var bid=Number(option.bid),ask=Number(option.ask),mid=(bid+ask)/2;\n      if(mid>0)spread=((ask-bid)/mid)*100;\n    }\n    document.getElementById(\"live-spread\").textContent=spread==null?\"Not connected\":number(spread,2)+\"%\";\n\n    var root=document.getElementById(\"live-prompts\");clear(root);\n    if(!lastPayload||!lastPayload.tradePlan){\n      livePrompt(\"Run a full analysis before using live context.\");\n      return;\n    }\n    var plan=lastPayload.tradePlan;\n    var current=underlying&&Number(underlying.last);\n    var triggered=false;\n\n    if(underlying&&!underlying.fresh){\n      livePrompt(\"Underlying quote is stale — do not act on it.\",\"warning\");triggered=true;\n    }\n\n    if(Number.isFinite(current)){\n      var stop=Number(plan.stopUnderlying),target=Number(plan.targetUnderlying),entry=Number(plan.entryUnderlying);\n      if(plan.direction===\"bullish\"&&Number.isFinite(stop)&&current<=stop){\n        livePrompt(\"STOP / INVALIDATION HIT: underlying is at or below \"+money(stop)+\".\",\"danger\");triggered=true;\n      }\n      if(plan.direction===\"bearish\"&&Number.isFinite(stop)&&current>=stop){\n        livePrompt(\"STOP / INVALIDATION HIT: underlying is at or above \"+money(stop)+\".\",\"danger\");triggered=true;\n      }\n      if(plan.direction===\"bullish\"&&Number.isFinite(target)&&current>=target){\n        livePrompt(\"TARGET REACHED: underlying is at or above \"+money(target)+\". Reassess / take-profit rules.\",\"success\");triggered=true;\n      }\n      if(plan.direction===\"bearish\"&&Number.isFinite(target)&&current<=target){\n        livePrompt(\"TARGET REACHED: underlying is at or below \"+money(target)+\". Reassess / take-profit rules.\",\"success\");triggered=true;\n      }\n      if(Number.isFinite(entry)&&entry>0){\n        var movePct=((current-entry)/entry)*100;\n        if(Math.abs(movePct)>=1){\n          livePrompt(\"Underlying is \"+number(movePct,2)+\"% from the planned entry (\"+money(entry)+\").\");\n          triggered=true;\n        }\n      }\n    }\n\n    if(!triggered)livePrompt(\"No stop, target, stale-quote, or spread alert is active.\");\n  }\n\n  async function pollLiveQuotes(){\n    if(!lastPayload||!lastPayload.tradePlan)return;\n    var plan=lastPayload.tradePlan;\n    var params=new URLSearchParams();\n    params.set(\"symbol\",plan.symbol);\n    try{\n      var response=await fetch(apiUrl(\"/api/monitor?\"+params.toString()),{headers:{Accept:\"application/json\"}});\n      var payload=await response.json();\n      if(!response.ok)throw new Error(payload.error||\"Live monitor failed\");\n      renderLiveMonitor(payload);\n    }catch(error){\n      var root=document.getElementById(\"live-prompts\");clear(root);\n      livePrompt(error instanceof Error?error.message:String(error),\"warning\");\n    }\n  }\n\n  async function refreshLiveContext(){\n    if(liveContextRefreshes>=LIVE_CONTEXT_LIMIT){\n      stopLiveMonitor();\n      var root=document.getElementById(\"live-prompts\");clear(root);\n      livePrompt(\"Live mode stopped after 78 context refreshes to protect the free daily API budget.\");\n      return;\n    }\n    liveContextRefreshes+=1;\n    await runAnalysis(\"live\",true);\n  }\n\n  function startLiveMonitor(){\n    if(!lastPayload||!lastPayload.tradePlan){\n      status.className=\"request-status error\";\n      status.textContent=\"Run a full analysis before starting live context.\";\n      return;\n    }\n    if(liveQuoteTimer)return;\n    liveContextRefreshes=0;\n    document.getElementById(\"live-monitor-status\").textContent=\"ON\";\n    document.getElementById(\"live-monitor-toggle\").textContent=\"Stop live context\";\n    pollLiveQuotes();\n    liveQuoteTimer=setInterval(pollLiveQuotes,15000);\n    liveContextTimer=setInterval(refreshLiveContext,300000);\n  }\n\n  function stopLiveMonitor(){\n    if(liveQuoteTimer)clearInterval(liveQuoteTimer);\n    if(liveContextTimer)clearInterval(liveContextTimer);\n    liveQuoteTimer=null;liveContextTimer=null;\n    document.getElementById(\"live-monitor-status\").textContent=\"OFF\";\n    document.getElementById(\"live-monitor-toggle\").textContent=\"Start live context\";\n  }\n\n  document.getElementById(\"live-monitor-toggle\").addEventListener(\"click\",function(){\n    if(liveQuoteTimer)stopLiveMonitor();else startLiveMonitor();\n  });\n  document.getElementById(\"save-journal\").addEventListener(\"click\",saveJournalEntry);\n  document.getElementById(\"clear-journal\").addEventListener(\"click\",function(){\n    try{localStorage.removeItem(JOURNAL_KEY);}catch(_error){}\n    renderJournal();\n  });\n  renderJournal();\n\n  form.addEventListener(\"submit\",async function(event){\n    event.preventDefault();\n    stopLiveMonitor();\n    await runAnalysis(undefined,false);\n  });\n  function scanNumber(value,digits){\n    if(value==null||value===\"\")return \"—\";\n    var n=Number(value);\n    return Number.isFinite(n)?n.toFixed(digits==null?2:digits):\"—\";\n  }\n\n  function scanSigned(value){\n    var n=Number(value);\n    if(!Number.isFinite(n))return \"—\";\n    return (n>0?\"+\":\"\")+n.toFixed(2)+\"%\";\n  }\n\n  function renderScanList(items,rootId,emptyText){\n    var root=document.getElementById(rootId);clear(root);\n    if(!items||!items.length){\n      root.appendChild(make(\"div\",\"item\",emptyText));\n      return;\n    }\n    items.forEach(function(item){\n      var card=make(\"div\",\"scan-card\");\n      var head=make(\"div\",\"scan-card-head\");\n      var title=make(\"div\");\n      title.appendChild(make(\"strong\",\"scan-symbol\",item.symbol));\n      title.appendChild(make(\"div\",\"scan-meta\",(item.assetType===\"future\"?\"FUTURE\":\"STOCK\")+\" · \"+(item.latestTimestamp?time(item.latestTimestamp):\"timestamp unavailable\")));\n      var score=make(\"div\",\"scan-score \"+item.direction,(item.score>0?\"+\":\"\")+String(item.score));\n      head.appendChild(title);head.appendChild(score);card.appendChild(head);\n      card.appendChild(make(\"div\",\"scan-meta\",\"Price \"+scanNumber(item.price,2)+\" · Move \"+scanSigned(item.changePct)+\" · RSI \"+scanNumber(item.rsi14,1)+\" · Rel vol \"+scanNumber(item.relativeVolume,2)+\"×\"));\n      var reasons=document.createElement(\"ul\");reasons.className=\"scan-reasons\";\n      (item.reasons||[]).slice(0,4).forEach(function(reason){reasons.appendChild(make(\"li\",\"\",reason));});\n      card.appendChild(reasons);\n      if(item.assetType===\"stock\"){\n        var analyze=make(\"button\",\"scan-action\",\"Analyze stock in OptionGuard\");\n        analyze.type=\"button\";\n        analyze.addEventListener(\"click\",function(){\n          document.getElementById(\"symbol\").value=item.symbol;\n          document.querySelector(\".query-card\").scrollIntoView({behavior:\"smooth\",block:\"start\"});\n          document.getElementById(\"symbol\").focus();\n        });\n        card.appendChild(analyze);\n      }\n      root.appendChild(card);\n    });\n  }\n\n  function renderScanner(payload){\n    var result=payload&&payload.result?payload.result:{};\n    var bullish=result.bullish||[],bearish=result.bearish||[],neutral=result.neutral||[],failures=result.failures||[];\n    document.getElementById(\"scanner-bullish-count\").textContent=String(bullish.length);\n    document.getElementById(\"scanner-bearish-count\").textContent=String(bearish.length);\n    document.getElementById(\"scanner-neutral-count\").textContent=String(neutral.length);\n    document.getElementById(\"scanner-failure-count\").textContent=String(failures.length);\n    renderScanList(bullish,\"scanner-bullish\",\"No bullish setups cleared the threshold.\");\n    renderScanList(bearish,\"scanner-bearish\",\"No bearish setups cleared the threshold.\");\n    renderScanList(neutral,\"scanner-neutral\",\"No neutral setups in this scan.\");\n    var failuresRoot=document.getElementById(\"scanner-failures\");clear(failuresRoot);\n    if(failures.length){\n      failuresRoot.textContent=\"Unavailable in this scan: \"+failures.map(function(item){return item.symbol;}).join(\", \")+\". Successful symbols are still shown above.\";\n    }\n    document.getElementById(\"scanner-method\").textContent=result.methodology||\"\";\n  }\n\n  async function runScanner(scope){\n    var scannerStatus=document.getElementById(\"scanner-status\");\n    var buttons=Array.prototype.slice.call(document.querySelectorAll(\".scanner-button\"));\n    buttons.forEach(function(item){item.disabled=true;});\n    scannerStatus.className=\"request-status\";\n    scannerStatus.textContent=\"Scanning \"+(scope===\"all\"?\"stocks + futures\":scope)+\"…\";\n    try{\n      var response=await fetch(apiUrl(\"/api/scan?scope=\"+encodeURIComponent(scope)),{headers:{Accept:\"application/json\"}});\n      var payload=await response.json();\n      if(!response.ok)throw new Error(payload.error||(\"Scanner request failed (\"+response.status+\")\"));\n      renderScanner(payload);\n      scannerStatus.textContent=\"Scan updated \"+time(payload.result&&payload.result.generatedAt)+\". Ranked strongest signals first.\";\n    }catch(error){\n      scannerStatus.className=\"request-status error\";\n      scannerStatus.textContent=error instanceof Error?error.message:String(error);\n    }finally{\n      buttons.forEach(function(item){item.disabled=false;});\n    }\n  }\n\n  Array.prototype.slice.call(document.querySelectorAll(\".scanner-button\")).forEach(function(item){\n    item.addEventListener(\"click\",function(){runScanner(item.getAttribute(\"data-scope\")||\"all\");});\n  });\n\n}());";
