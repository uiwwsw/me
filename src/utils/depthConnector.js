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
  const relative = !item.condensed && Number.isFinite(offsetX) && Number.isFinite(offsetY);
  const anchor = item.condensed ? item.rect : item.labelPlacement;
  // Ease changes to the layout only. Camera movement stays in sync with the star.
  const targetX = relative ? -offsetX : -anchor.x;
  const targetY = relative ? -offsetY : -anchor.y;
  const blend = reducedMotion || !Number.isFinite(delta) ? 1 : 1 - Math.exp(-22 * delta);
  const ease = (from, to) => !Number.isFinite(from) || blend === 1 || Math.abs(to-from) < .1
    ? to : from + (to-from) * blend;
  const fromX = relative ? previous.x : previous.x - screenX;
  const fromY = relative ? previous.y : previous.y - screenY;
  const x = relative ? ease(previous.x, targetX) : screenX + ease(previous.fixedX ?? fromX, targetX);
  const y = relative ? ease(previous.y, targetY) : screenY + ease(previous.fixedY ?? fromY, targetY);
  previous.fixedX = relative ? undefined : x - screenX;
  previous.fixedY = relative ? undefined : y - screenY;
  const width=item.rect?.width ?? (compact?156:198);
  const height=item.rect?.height ?? (compact?72:82);
  const x2=x<width/2?0:width, y2=Math.max(0,Math.min(height,y));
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
