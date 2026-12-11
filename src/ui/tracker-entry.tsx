import React from "react";
import { createRoot } from "react-dom/client";
import { TrackerHero } from "./tracker-hero.js";

const mount = document.getElementById("tremor-tracker");
if (mount) {
  createRoot(mount).render(<TrackerHero />);
}
