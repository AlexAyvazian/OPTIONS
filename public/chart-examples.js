// Mount the exact, already-vendored examples in their original DOM container.
// One example at a time: no iframe, decorative card, or restyled chart.
// These are original illustrative datasets, NOT live market feeds.
const tradingview = [
  ["candlestick", "Candlestick"],
  ["realtime-updates", "Realtime Updates"],
  ["multiple-panes", "Multiple Panes"],
  ["sync-crosshairs", "Synchronized Crosshairs"],
  ["options-chart", "Options Payoff"],
  ["price-and-volume", "Price and Volume"],
  ["series-markers", "Series Markers"],
  ["range-switcher", "Range Switcher"],
];
const echarts = [
  ["area-simple", "Large Area Chart"],
  ["area-stack-gradient", "Gradient Stacked Area Chart"],
  ["area-stack", "Stacked Area Chart"],
  ["line-stack", "Stacked Line Chart"],
  ["line-aqi", "Beijing AQI"],
  ["bar-animation-delay", "Animated Bars"],
  ["scatter-jitter", "Scatter with Jitter"],
  ["scatter-single-axis", "Single Axis Scatter"],
  ["scatter-nutrients", "Nutrients Scatter"],
  ["scatter-nutrients-matrix", "Nutrients Matrix"],
  ["map-usa-projection", "USA Projection"],
  ["radar", "Basic Radar"],
  ["radar-custom", "Custom Radar"],
  ["radar2", "Browser Radar"],
  ["gauge-grade", "Grade Gauge"],
  ["gauge-ring", "Ring Gauge"],
  ["gauge-clock", "Original ECharts Clock"],
];
const all = [
  ...tradingview.map(([id, label]) => ({ key: "tv-" + id, label: "TradingView · " + label, id, library: "tv" })),
  ...echarts.map(([id, label]) => ({ key: "ec-" + id, label: "ECharts · " + label, id, library: "ec" })),
];
const select = document.getElementById("chart-example-picker");
const host = document.getElementById("container");
const message = document.getElementById("chart-example-status");
const section = document.getElementById("chart-examples");
if (select && host && message && section) {
  const url = new URL(window.location.href);
  const requested = url.searchParams.get("chart");
  const chosen = all.find((item) => item.key === requested) || all[0];
  select.replaceChildren(...all.map((item) => new Option(item.label, item.key)));
  select.value = chosen.key;
  const attribution = document.getElementById("chart-attribution");
  if (attribution) attribution.hidden = chosen.library !== "tv";
  select.addEventListener("change", () => {
    const next = new URL(window.location.href);
    next.searchParams.set("chart", select.value);
    next.hash = "chart-examples";
    window.location.assign(next.href);
  });
  message.textContent = chosen.label + " · Original sample data (not a live market feed).";
  const fail = (error) => {
    message.textContent = chosen.label + " · This example could not load: " +
      (error instanceof Error ? error.message : String(error));
  };
  (async () => {
    try {
      if (chosen.library === "tv") {
        const LightweightCharts = await import(
          "https://cdn.jsdelivr.net/npm/lightweight-charts@5.3.0/dist/lightweight-charts.production.mjs"
        );
        for (const [name, value] of Object.entries(LightweightCharts)) {
          window[name] = value;
        }
        // Preserve each original script and its required document.getElementById("container").
        await import("/examples/tradingview/" + chosen.id + ".js");
      } else {
        if (!window.echarts) throw new Error("ECharts CDN failed to load");
        window.myChart = window.echarts.init(host);
        window.option = null;
        window.ROOT_PATH = "https://echarts.apache.org/examples";
        window.CDN_PATH = "https://echarts.apache.org/en/js/vendors/";
        if (!window.jQuery) {
          await import("https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js");
        }
        await import("/charts/echarts/" + chosen.id + ".js");
        // The original ECharts examples assign option and set it on myChart.
        if (window.option) window.myChart.setOption(window.option);
        const observer = new ResizeObserver(() => window.myChart.resize());
        observer.observe(host);
      }
    } catch (error) {
      fail(error);
    }
  })();
}
