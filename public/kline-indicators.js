const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
const AVAILABLE_OVERLAYS = ["MA", "EMA", "SMA", "BOLL", "BBI", "SAR", "CUSTOM_MID"];
const AVAILABLE_PANES = ["VOL", "MACD", "KDJ", "RSI", "BIAS", "BRAR", "CCI", "DMI", "CR", "PSY", "DMA", "TRIX", "OBV", "VR", "WR", "MTM", "EMV", "AO", "ROC", "PVT", "AVP"];

function normalizeBars(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const timestamp = Date.parse(row.timestamp);
    const { open, high, low, close, volume } = row;
    if (!Number.isFinite(timestamp) ||
        ![open, high, low, close].every((value) => Number.isFinite(value))) return [];
    const candle = { timestamp, open, high, low, close };
    if (Number.isFinite(row.turnover)) candle.turnover = row.turnover;
    if (Number.isFinite(volume)) candle.volume = volume;
    return [candle];
  }).sort((a, b) => a.timestamp - b.timestamp);
}

function registerCustomMid(klinecharts) {
  // Exact custom technical indicator supplied in KLineChart's documentation.
  klinecharts.registerIndicator({
    name: 'CUSTOM_MID',
    shortName: 'MID',
    series: 'price',
    calcParams: [14],
    figures: [
      { key: 'mid', title: 'MID: ', type: 'line' }
    ],
    calc: (dataList, indicator) => {
      const [period] = indicator.calcParams
      return dataList.map((k, i) => {
        if (i < period - 1) {
          return { mid: null }
        }
        const start = i - period + 1
        const slice = dataList.slice(start, i + 1)
        const sum = slice.reduce((acc, item) => acc + item.close, 0)
        return { mid: sum / period }
      })
    }
  })
}

export function mountTechnicalIndicators() {
  const host = document.querySelector("#kline-chart");
  const status = document.querySelector("#indicator-status");
  const symbolForm = document.querySelector("#symbol-form");
  const symbolInput = document.querySelector("#symbol-input");
  const overlaySelect = document.querySelector("#overlay-indicator");
  const paneSelect = document.querySelector("#pane-indicator");
  if (!host || !symbolForm || !overlaySelect || !paneSelect) return null;
  const library = window.klinecharts;
  if (!library) {
    status.textContent = "KLineChart could not load. Technical indicators are unavailable.";
    return null;
  }
  registerCustomMid(library);
  const chart = library.init(host);
  if (!chart) {
    status.textContent = "KLineChart could not initialize.";
    return null;
  }

  // Retain the original library chart styling; only use the permitted SF font override.
  chart.setStyles({
    xAxis: { tickText: { family: FONT } },
    yAxis: { tickText: { family: FONT } },
    candle: { tooltip: { title: { family: FONT }, legend: { family: FONT } } },
    indicator: { tooltip: { title: { family: FONT }, legend: { family: FONT } } },
  });

  const supported = new Set(library.getSupportedIndicators());
  const overlayOptions = [...AVAILABLE_OVERLAYS].filter((name) => name === "CUSTOM_MID" || supported.has(name));
  const paneOptions = AVAILABLE_PANES.filter((name) => supported.has(name));
  overlaySelect.replaceChildren(...overlayOptions.map((name) => new Option(name === "CUSTOM_MID" ? "MID (custom)" : name, name)));
  paneSelect.replaceChildren(...paneOptions.map((name) => {
    const needsTurnover = name === "EMV" || name === "AVP";
    const option = new Option(
      needsTurnover ? name + " (turnover required)" : name,
      name
    );
    // The currently configured 5-minute source provides OHLCV, not turnover.
    // Never display an indicator calculated from data that is unavailable.
    option.disabled = needsTurnover;
    if (needsTurnover) option.title = "Source lacks turnover; calculation unavailable";
    return option;
  }));
  overlaySelect.value = "MA";
  paneSelect.value = "VOL";

  let overlayId = null;
  let paneId = null;
  function setOverlay(name) {
    if (overlayId) chart.removeIndicator({ id: overlayId });
    overlayId = chart.createIndicator({ name, paneId: "candle_pane" }, true);
  }
  function setPane(name) {
    if (paneId) chart.removeIndicator({ id: paneId });
    paneId = chart.createIndicator(name);
  }
  overlaySelect.addEventListener("change", () => setOverlay(overlaySelect.value));
  paneSelect.addEventListener("change", () => setPane(paneSelect.value));
  setOverlay("MA");
  setPane("VOL");

  const apiBase = (document.querySelector('meta[name="market-api-base"]')?.content ?? "").replace(/\/$/, "");
  let symbol = "SPY";
  const polling = new Map();

  async function fetchBars(ticker) {
    const response = await fetch(apiBase + "/api/market?symbol=" + encodeURIComponent(ticker), { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Market API returned HTTP " + response.status);
    const result = await response.json();
    if (result.symbol !== ticker) throw new Error("Market API returned a different symbol");
    return normalizeBars(result.bars);
  }

  chart.setDataLoader({
    async getBars({ type, symbol: current, callback }) {
      if (type !== "init") {
        callback([], false);
        return;
      }
      const ticker = current.ticker.toUpperCase();
      try {
        const bars = await fetchBars(ticker);
        host.dataset.empty = bars.length ? "false" : "true";
        callback(bars, false);
        status.textContent = bars.length
          ? ticker + " · " + bars.length + " five-minute candles · Twelve Data"
          : ticker + " · No market bars available. Configure the Twelve Data feed to populate the chart.";
      } catch (error) {
        host.dataset.empty = "true";
        callback([], false);
        status.textContent = ticker + " · " + (error instanceof Error ? error.message : "Data unavailable");
      }
    },
    subscribeBar({ symbol: current, callback }) {
      const ticker = current.ticker.toUpperCase();
      const timer = setInterval(async () => {
        try {
          const bars = await fetchBars(ticker);
          if (bars.length) callback(bars[bars.length - 1]);
        } catch {
          status.textContent = ticker + " · Latest update unavailable; showing last received data.";
        }
      }, 60_000);
      polling.set(ticker, timer);
    },
    unsubscribeBar({ symbol: current }) {
      const ticker = current.ticker.toUpperCase();
      clearInterval(polling.get(ticker));
      polling.delete(ticker);
    },
  });
  chart.setSymbol({ ticker: symbol, pricePrecision: 2, volumePrecision: 0 });
  chart.setPeriod({ span: 5, type: "minute" });

  symbolForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const nextSymbol = symbolInput.value.trim().toUpperCase();
    if (!/^[A-Z0-9.^=-]{1,18}$/.test(nextSymbol)) {
      status.textContent = "Enter a valid market symbol.";
      return;
    }
    if (nextSymbol !== symbol) {
      symbol = nextSymbol;
      chart.setSymbol({ ticker: symbol, pricePrecision: 2, volumePrecision: 0 });
    } else {
      chart.resetData();
    }
  });
  const resize = new ResizeObserver(() => chart.resize());
  resize.observe(host);
  return { chart, resize, supportedIndicators: [...supported] };
}

export { normalizeBars, registerCustomMid };
