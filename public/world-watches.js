import { originalClockOption } from "./clock-option.js";

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
const zones = [
  ["United States", "America/New_York"],
  ["United Kingdom", "Europe/London"],
  ["Germany", "Europe/Berlin"],
  ["Japan", "Asia/Tokyo"],
  ["Hong Kong", "Asia/Hong_Kong"],
  ["Australia", "Australia/Sydney"],
];

function zonedClockTime(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (part) => Number(parts.find((value) => value.type === part)?.value ?? 0);
  const second = get("second");
  const minute = get("minute") + second / 60;
  const hour = get("hour") % 12 + minute / 60;
  return { hour, minute, second };
}

export function mountWorldWatches() {
  const status = document.querySelector("#watch-status");
  if (!window.echarts) {
    if (status) status.textContent = "ECharts could not load. Clock faces are unavailable.";
    return [];
  }
  const instances = [];
  for (const [country, timeZone] of zones) {
    const element = [...document.querySelectorAll("[data-watch-zone]")].find(
      (node) => node.dataset.watchZone === timeZone
    );
    if (!element) continue;
    const chart = window.echarts.init(element, undefined, { renderer: "svg" });
    const original = originalClockOption();
    // Global typography is the only change to the original ECharts watch face.
    original.series[0].axisLabel.fontFamily = FONT;
    // Original demo adds a large "ECHARTS" brand path across the dial.
    // Keep the supplied clock's hands/rim/face while honoring a clean watch face.
    original.series[0].anchor.show = false;
    original.series[0].axisLabel.fontSize = Math.min(28, Math.max(19, Math.round(element.clientWidth * 0.105)));
    chart.setOption(original);
    const tick = () => {
      const { hour, minute, second } = zonedClockTime(new Date(), timeZone);
      chart.setOption({
        animationDurationUpdate: 300,
        series: [
          { name: "hour", animation: hour !== 0, data: [{ value: hour }] },
          { name: "minute", animation: minute !== 0, data: [{ value: minute }] },
          { name: "second", animation: second !== 0, data: [{ value: second }] },
        ],
      });
      element.setAttribute("aria-label", country + " analog clock");
    };
    tick();
    const timer = setInterval(tick, 1000);
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(element);
    instances.push({ chart, timer, observer, country });
  }
  if (status) status.textContent = "";
  return instances;
}

export { zonedClockTime, zones };
