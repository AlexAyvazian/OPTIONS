import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
describe("browser screenshot visual overlap regressions",()=>{
 it("keeps the original Floating Dock at the end of the wall, not over chart headings",()=>{
  const css=read("public/styles.css");
  expect(css).toContain("#floating-dock { grid-column: 1 / -1; justify-self: center; position: static;");
 });
 it("the original Earth intro paints above every source component including the Orbital Wheel's z-index 160 thumbnails",()=>{
  const css=read("public/styles.css");
  expect(css).toContain(".globe-intro { z-index: 10000;");
  expect(css).toContain("isolation: isolate;");
 });
 it("uses market-oriented section labels instead of presenting a component-library catalogue",()=>{
  const page=read("public/index.html");
  expect(page).not.toContain("SMOOTHUI · INFINITE SLIDER");
  expect(page).not.toContain("SMOOTHUI · ORBITAL IMAGE WHEEL");
  expect(page).toContain("MARKET SNAPSHOT");
  expect(page).toContain("DAILY FX");
  expect(page).toContain("LIVE MARKET DATA");
 });
});
