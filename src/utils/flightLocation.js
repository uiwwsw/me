import { SIGNAL_DISTANCE } from "./secretSignal.js";

function parseDecimal(value, min, max) {
  if (!/^\d+(?:\.\d+)?$/.test(value)) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 1e6) / 1e6;
}

function parseSeed(value) {
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 0xffffffff) return null;
  return n;
}

export function parseFlightParams(searchParams) {
  const at = searchParams.has("at") ? parseDecimal(searchParams.get("at"), 0, SIGNAL_DISTANCE) : null;
  const entry = searchParams.has("entry") ? parseDecimal(searchParams.get("entry"), 0, 1) : null;
  const sky = searchParams.has("sky") ? parseSeed(searchParams.get("sky")) : null;
  return { at, entry, sky };
}
