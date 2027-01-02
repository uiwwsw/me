import { createScrollSmoothing, stepScrollSmoothing } from "./scrollSmoothing.js";

// Reach 90% of a new placement in about 560 ms.
const OMEGA = 6.95;

// Smoothstep opacity from 1 at minLen to 0.06 at maxLen.
// compact: 90px -> 235px, desktop: 120px -> 320px
export function connectorOpacity(length, compact) {
  const minLen = compact ? 90 : 120;
  const maxLen = compact ? 235 : 320;
  const t = Math.min(1, Math.max(0, (length - minLen) / (maxLen - minLen)));
  // smoothstep: 3t^2 - 2t^3
  const smooth = t * t * (3 - 2 * t);
  return 1 - smooth * 0.94; // 1 at t=0, 0.06 at t=1
}

// Preserve full sub-pixel precision. Cache exact numeric values, so only
// unchanged SVG attributes are skipped (no throttling or visual quantization).
export function updateDepthConnector(record,camera,size,compact,point,delta,reducedMotion) {
  const {item,line,dot}=record;
  if(!line || !dot)return 0;
  point.set(...item.position).project(camera);
  if (record.keepInView && !(Math.abs(point.x) <= 1 &&
      Math.abs(point.y) <= 1 && Math.abs(point.z) <= 1)) return 0;
  const {offsetX, offsetY} = item.labelPlacement;
  const previous=record.previous || (record.previous={});
  const screenX=(point.x+1)*size.width/2, screenY=(1-point.y)*size.height/2;
  const fixed = item.condensed || item.fixed;
  const relative = !fixed && Number.isFinite(offsetX) && Number.isFinite(offsetY);
  const anchor = fixed ? item.rect : item.labelPlacement;
  // Ease changes to the layout only. Camera movement stays in sync with the star.
  const targetX = relative ? -offsetX : -anchor.x;
  const targetY = relative ? -offsetY : -anchor.y;
  const snap = reducedMotion || !Number.isFinite(delta) || delta <= 0;
  const baseX = relative ? 0 : screenX;
  const baseY = relative ? 0 : screenY;
  if (!previous.motionX) {
    previous.motionX = createScrollSmoothing(targetX);
    previous.motionY = createScrollSmoothing(targetY);
  } else if (previous.relative !== relative) {
    // Switch coordinate systems at the rendered position, keeping velocity.
    previous.motionX.value = previous.x - baseX;
    previous.motionY.value = previous.y - baseY;
  }
  previous.relative = relative;
  let x = baseX + stepScrollSmoothing(previous.motionX, targetX, delta, snap, OMEGA);
  let y = baseY + stepScrollSmoothing(previous.motionY, targetY, delta, snap, OMEGA);
  const width=item.rect?.width ?? (compact?156:198);
  const height=item.rect?.height ?? (compact?72:82);
  if (record.keepInView && item.rect) {
    x = Math.max(screenX - size.width + width + 4, Math.min(screenX - 4, x));
    y = Math.max(screenY - size.height + height + 4, Math.min(screenY - 4, y));
  }
  const x2=x<width/2?0:width, y2=Math.max(0,Math.min(height,y));
  // Compute connector opacity based on actual line length after clamp
  const length = Math.hypot(x - x2, y - y2);
  const targetAlpha = connectorOpacity(length, compact);
  if (!Number.isFinite(previous.distanceAlpha)) previous.distanceAlpha = targetAlpha;
  if (snap || Math.abs(previous.distanceAlpha - targetAlpha) < 0.001) {
    previous.distanceAlpha = targetAlpha;
  } else {
    const factor = -Math.expm1(-12 * Math.min(delta, 0.05));
    previous.distanceAlpha += (targetAlpha - previous.distanceAlpha) * factor;
  }
  let writes=0;
  const root = line.parentElement?.parentElement;
  if (root && (x !== previous.x || y !== previous.y)) {
    root.style.translate = `${-x}px ${-y}px`;
    writes++;
  }
  if(x!==previous.x){
    line.setAttribute('x1',x);dot.setAttribute('cx',x);writes+=2;previous.x=x;
  }
  if(y!==previous.y){
    line.setAttribute('y1',y);dot.setAttribute('cy',y);writes+=2;previous.y=y;
  }
  if(x2!==previous.x2){
    line.setAttribute('x2',x2);writes++;previous.x2=x2;
    // Planned titles already have their alignment from the first render.
    // For an unplanned anchor, choose once even if the line later flips.
    if (!Number.isFinite(item.labelPlacement.offsetX) && !previous.side) {
      previous.side = x2 > 0 ? 'right' : 'left';
      line.ownerSVGElement?.nextElementSibling?.setAttribute('data-side', previous.side);
    }
  }
  if(y2!==previous.y2){line.setAttribute('y2',y2);writes++;previous.y2=y2;}
  return writes;
}
