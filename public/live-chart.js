// Live data adapter for the user's original TradingView Candlestick example.
// The copied upstream example remains unmodified in examples/tradingview/candlestick.js.
// Styling, series choice, and colors are from that supplied example; only
// its seeded example data is replaced with verified market bars.
const chartOptions = {
    layout: {
        textColor: 'black',
        background: { type: 'solid', color: 'white' },
    },
    grid: {
        vertLines: { color: '#D6DCDE' },
        horzLines: { color: '#D6DCDE' },
    },
    autoSize: true,
};

const host = document.getElementById("container");
const status = document.getElementById("live-chart-status");
const symbols = document.getElementById("chart-symbols");
const apiBase = (document.querySelector('meta[name="market-api-base"]')?.content ?? "").replace(/\/$/, "");
const permitted = new Set(["SPY", "QQQ", "DIA", "IWM", "AAPL", "MSFT", "NVDA", "TSLA"]);

function marketCandles(rows) {
    if (!Array.isArray(rows)) return [];
    const unique = new Map();
    for (const row of rows) {
        const time = Date.parse(row?.timestamp) / 1000;
        const { open, high, low, close } = row ?? {};
        if (![time, open, high, low, close].every(Number.isFinite)) continue;
        if (high < Math.max(open, close) || low > Math.min(open, close)) continue;
        unique.set(time, { time, open, high, low, close });
    }
    return [...unique.values()].sort((a, b) => a.time - b.time);
}

if (host && status && symbols) {
    let chart;
    let series;
    let activeSymbol = "SPY";
    let lastTime = null;
    let requestVersion = 0;

    function selectSymbol(symbol) {
        for (const button of symbols.querySelectorAll("[data-market-symbol]")) {
            button.setAttribute("aria-pressed", String(button.dataset.marketSymbol === symbol));
        }
        const indicatorInput = document.getElementById("symbol-input");
        if (indicatorInput && indicatorInput.value.toUpperCase() !== symbol) {
            indicatorInput.value = symbol;
            indicatorInput.form?.requestSubmit();
        }
    }

    async function load(symbol, incremental = false) {
        if (!permitted.has(symbol)) return;
        const version = ++requestVersion;
        if (!incremental) {
            activeSymbol = symbol;
            selectSymbol(symbol);
            status.textContent = symbol + " · Retrieving market candles…";
            lastTime = null;
            series.setData([]);
        }
        try {
            const response = await fetch(apiBase + "/api/market?symbol=" + encodeURIComponent(symbol), {
                headers: { Accept: "application/json" },
            });
            if (!response.ok) throw new Error("Market data HTTP " + response.status);
            const result = await response.json();
            if (result.symbol !== symbol) throw new Error("Market API returned a mismatched symbol");
            if (version !== requestVersion || activeSymbol !== symbol) return;
            const candles = marketCandles(result.bars);
            if (!candles.length) {
                if (!incremental) {
                    const details = result.failures?.map((item) => item.source + ": " + item.message).join("; ");
                    status.textContent = symbol + " · No verified historical bars available" + (details ? " · " + details : "");
                }
                return;
            }
            if (incremental && lastTime !== null) {
                for (const candle of candles.filter((item) => item.time >= lastTime)) {
                    series.update(candle);
                }
            } else {
                series.setData(candles);
                chart.timeScale().fitContent();
            }
            lastTime = candles[candles.length - 1].time;
            const stamp = new Date(lastTime * 1000).toLocaleString();
            const quoted = result.quote && Number.isFinite(result.quote.price)
                ? " · Finnhub quote $" + result.quote.price.toFixed(2)
                : "";
            status.textContent = symbol + " · " + candles.length + " sourced 5-minute OHLC bars · " + (result.barSource || "Source unavailable") + " · Last bar " + stamp + quoted;
        } catch (error) {
            if (version !== requestVersion) return;
            if (!incremental) series.setData([]);
            status.textContent = symbol + " · Data unavailable: " +
                (error instanceof Error ? error.message : String(error));
        }
    }

    async function mount() {
        try {
            await import("/tradingview-engine.js");
            if (typeof window.createChart !== "function" || !window.CandlestickSeries) {
                throw new Error("TradingView library unavailable");
            }
            // Exact native TradingView example: chart + candlestick series.
            chart = window.createChart(host, chartOptions);
            series = chart.addSeries(window.CandlestickSeries, {
                upColor: '#26a69a',
                downColor: '#ef5350',
                wickUpColor: '#26a69a',
                wickDownColor: '#ef5350',
                borderVisible: false,
            });
            symbols.addEventListener("click", (event) => {
                const button = event.target.closest("[data-market-symbol]");
                if (button && symbols.contains(button)) void load(button.dataset.marketSymbol);
            });
            const search = new URL(window.location.href).searchParams.get("symbol")?.toUpperCase();
            await load(search && permitted.has(search) ? search : "SPY");
            setInterval(() => { if (!document.hidden) void load(activeSymbol, true); }, 60_000);
        } catch (error) {
            status.textContent = "TradingView chart unavailable: " + (error instanceof Error ? error.message : String(error));
        }
    }
    void mount();
}

export { marketCandles };
