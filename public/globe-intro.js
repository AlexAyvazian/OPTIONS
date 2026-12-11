// Globe.gl official arc-links example adapted with real Earth imagery.
// Paths connect known market cities for illustration; they are not transaction feeds.
// Original API: https://github.com/vasturiano/globe.gl/tree/master/example/random-arcs

const INTRO_KEY = "traders-receipts-normal-earth-intro-v1";
const STOPS = [
  { name: "New York", lat: 40.7128, lng: -74.0060 },
  { name: "London", lat: 51.5074, lng: -0.1278 },
  { name: "Frankfurt", lat: 50.1109, lng: 8.6821 },
  { name: "Tokyo", lat: 35.6762, lng: 139.6503 },
  { name: "Hong Kong", lat: 22.3193, lng: 114.1694 },
  { name: "Sydney", lat: -33.8688, lng: 151.2093 },
];

export function buildNetworkArcs() {
  const origin = STOPS[0];
  return STOPS.slice(1).map((point) => ({
    startLat: origin.lat, startLng: origin.lng,
    endLat: point.lat, endLng: point.lng,
    color: ["rgba(33,120,201,0.72)", "rgba(39,168,173,0.72)"],
  }));
}

function matrixTransition(canvas, duration = 1150) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const chars = "01アイウエオカキクケコサシスセソ";
  let columns = [];
  let lastTime = 0;
  const resize = () => {
    const density = window.devicePixelRatio || 1;
    canvas.width = Math.ceil(canvas.clientWidth * density);
    canvas.height = Math.ceil(canvas.clientHeight * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    columns = Array.from({ length: Math.ceil(canvas.clientWidth / 16) }, () => -Math.random() * 35);
  };
  resize();
  window.addEventListener("resize", resize);
  let frame = 0;
  let started = 0;
  const render = (time) => {
    if (!started) started = time;
    if (time - started >= duration) return;
    if (time - lastTime > 36) {
      ctx.fillStyle = "rgba(5, 12, 13, 0.16)";
      ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      ctx.fillStyle = "#88f6af";
      ctx.font = "13px ui-monospace, monospace";
      columns.forEach((y, i) => {
        ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * 16, y * 16);
        columns[i] = y * 16 > canvas.clientHeight + Math.random() * 400 ? 0 : y + 0.55;
      });
      lastTime = time;
    }
    frame = requestAnimationFrame(render);
  };
  frame = requestAnimationFrame(render);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
  };
}

export function mountEarthIntro() {
  const overlay = document.querySelector("#globe-intro");
  const host = document.querySelector("#earth-globe");
  const matrix = document.querySelector("#matrix-canvas");
  const dismiss = document.querySelector("#skip-intro");
  if (!overlay || !host) return null;
  let seen = false;
  try { seen = sessionStorage.getItem(INTRO_KEY) === "done"; } catch {}
  if (seen) {
    overlay.hidden = true;
    return null;
  }
  overlay.hidden = false;
  const finish = () => {
    if (overlay.hidden) return;
    try { sessionStorage.setItem(INTRO_KEY, "done"); } catch {}
    overlay.hidden = true;
    if (globe) globe.pauseAnimation();
    if (stopMatrix) stopMatrix();
    clearTimeout(globeTimer);
    clearTimeout(finishTimer);
  };
  dismiss?.addEventListener("click", finish, { once: true });
  let globe = null;
  let stopMatrix = null;
  let globeTimer = 0;
  let finishTimer = 0;
  if (typeof window.Globe !== "function") {
    const msg = overlay.querySelector("[data-globe-status]");
    if (msg) msg.textContent = "Interactive Earth unavailable. Continue to market data.";
    finishTimer = window.setTimeout(finish, 900);
    return null;
  }
  try {
    // The actual Globe.gl library is responsible for the globe's geometry and look.
    globe = new window.Globe(host)
      .globeImageUrl("https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-blue-marble.jpg")
      .bumpImageUrl("https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-topology.png")
      .arcsData(buildNetworkArcs())
      .arcColor("color")
      .arcDashLength(0.36)
      .arcDashGap(0.72)
      .arcDashAnimateTime(2600)
      .showAtmosphere(true)
      .atmosphereColor("#60a5fa")
      .width(host.clientWidth)
      .height(host.clientHeight);
    globe.pointOfView({ lat: 26, lng: -21, altitude: 2.5 });
    globe.controls().autoRotate = true;
    globe.controls().autoRotateSpeed = 0.5;
    const observer = new ResizeObserver(() => {
      if (!overlay.hidden && globe) globe.width(host.clientWidth).height(host.clientHeight);
      else observer.disconnect();
    });
    observer.observe(host);
  } catch (error) {
    const msg = overlay.querySelector("[data-globe-status]");
    if (msg) msg.textContent = "Earth visualization unavailable. Continuing.";
    finishTimer = window.setTimeout(finish, 1200);
    return null;
  }
  globeTimer = window.setTimeout(() => {
    if (matrix && !overlay.hidden) {
      overlay.classList.add("matrix-transitioning");
      stopMatrix = matrixTransition(matrix);
    }
  }, 2400);
  finishTimer = window.setTimeout(finish, 3800);
  return globe;
}

mountEarthIntro();
