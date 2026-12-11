// Adapter only: the original ECharts nutrient matrix imports "echarts" as a module.
// Reuse the same official browser library instance already loaded by the page.
const echarts = window.echarts;
export const init = echarts.init;
export const color = echarts.color;
export const graphic = echarts.graphic;
export const registerMap = echarts.registerMap;
