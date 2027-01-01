import { openingEase } from "./lunarDeparture.js";

export function updateOpeningStar(el, journey, first, camera, size, point) {
  if (!el) return;
  if (!first || journey.distance >= 0.14 || journey.screens <= 0) {
    if (el.style.opacity !== "0") el.style.opacity = "0";
    return;
  }
  const t = openingEase(0, journey.layout.introEnd, journey.screens);
  const meet = openingEase(0.015, 0.085, journey.distance);
  let x = size.width / 2 + Math.min(161, size.width * 0.34);
  let y = size.height / 2 + Math.min(29, size.width * 0.062);
  const targetX = size.width * 0.63;
  const targetY = size.height * 0.25;
  x = x + (targetX - x) * t;
  y = y + (targetY - y) * t;
  if (meet > 0) {
    point.set(...first.position).project(camera);
    const px = (point.x * 0.5 + 0.5) * size.width;
    const py = (-point.y * 0.5 + 0.5) * size.height;
    x = x + (px - x) * meet;
    y = y + (py - y) * meet;
  }
  const scale = 1.1 - 0.45 * t;
  el.style.transform = `translate3d(${x - 5}px, ${y - 5}px, 0) scale(${scale})`;
  const entryOpacity = openingEase(0, 0.045, journey.entry);
  const distanceFade = 1 - openingEase(0.092, 0.128, journey.distance);
  el.style.opacity = entryOpacity * distanceFade;
}