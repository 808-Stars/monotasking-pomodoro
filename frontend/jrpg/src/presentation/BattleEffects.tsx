import { useEffect, useRef } from "react";
import { battleEffectSprite } from "./battleEffectSprites.ts";
import { effectFrame } from "./battleVfx.ts";
import { rasterMarks } from "./pixelPaint.ts";

const images=new Map<string,HTMLImageElement>();
const layeredFeedback = new Set(["critical", "evade", "debuff", "ko"]);
const risingEffects = new Set(["heal", "energy", "boost", "cleanse", "reward"]);
const paintedAccents = new Map<string, HTMLCanvasElement>();

function paintedAccent(effect: string, progress: number) {
  const pose = Math.min(9, Math.floor(progress * 10));
  const key = effect + ":" + pose;
  const existing = paintedAccents.get(key);
  if (existing) return existing;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d")!;
  for (const span of rasterMarks(effectFrame(effect, (pose + .5) / 10))) {
    context.globalAlpha = span.alpha;
    context.fillStyle = span.color;
    context.fillRect(span.x, span.y, span.width, span.height);
  }
  paintedAccents.set(key, canvas);
  return canvas;
}
function imageFor(src:string) {
  let image=images.get(src);
  if(!image){image=new Image();images.set(src,image);image.src=src;}
  return image;
}

/** Animate the existing pixel sheets and their small, rasterized event accents. */
export function BattleEffects({effects,token,duration,progress,emphasis=false}: {
  effects: string[]; token: string | number; duration: number; progress?: number; emphasis?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const signature = effects.join(",");
  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if(!ctx || !element) return;
    let raf = 0, start: number | null = null, cancelled=false;
    let currentProgress=progress??0;
    const layers=signature.split(",").map(effect=>{
      const source=battleEffectSprite(effect,.5)?.src;
      return {effect,image:source?imageFor(source):null};
    });
    const shatter=layers.length>1 && layers.some(layer=>layer.effect==="break");
    const paint = (p: number) => {
      if(cancelled)return;
      currentProgress=p;
      ctx.clearRect(0,0,256,256);
      ctx.imageSmoothingEnabled = false;
      for(const {effect,image} of layers) {
        // Let the hit read first. Give shards the remaining beat to expand.
        const q = !shatter ? p : effect === "break" ? (p-.18)/.82 : effect==="critical" ? p : p/.58;
        if(q<=0||q>=1) continue;
        const sprite=battleEffectSprite(effect,q);
        const rise=risingEffects.has(effect), down=effect==="debuff"||effect==="ko";
        const snap=Math.min(1,q/.22), grow=1-(1-snap)*(1-snap);
        const edge=Math.round((.80+.17*grow+(emphasis ? .06 : 0))*128)*2;
        const offsetX=(256-edge)/2+(effect==="evade"?Math.round(q*9)*2:0);
        const offsetY=(256-edge)/2+Math.round((rise?12-q*25:down?q*16:17-q*11)/2)*2;
        const opacity=Math.min(1,q/(rise ? .12 : .06))*Math.min(1,(1-q)/(rise ? .28 : .22));
        if(sprite&&image?.complete&&image.naturalWidth){
          const width=image.naturalWidth/2,height=image.naturalHeight/sprite.rows;
          ctx.globalAlpha=opacity*(layeredFeedback.has(effect) ? .24 : .91);
          ctx.save();
          if(effect==="debuff"){ ctx.translate(0,offsetY*2+edge);ctx.scale(1,-1); }
          ctx.drawImage(image,(sprite.frame%2)*width,Math.floor(sprite.frame/2)*height,
            width,height,offsetX,offsetY,edge,edge);
          ctx.restore();
        }
        if(layeredFeedback.has(effect)){
          ctx.globalAlpha=opacity*(effect==="ko" ? .63 : .94);
          ctx.drawImage(paintedAccent(effect,q),offsetX,offsetY,edge,edge);
        }
      }
      ctx.globalAlpha = 1;
      element.dataset.progress = String(Math.round(p*100));
    };
    // Late loads repaint the current beat, never restart or extend its duration.
    const loaded=()=>paint(currentProgress);
    for(const {image} of layers)image?.addEventListener("load",loaded);
    if(progress !== undefined) paint(progress);
    else if(duration > 0) {
      const tick = (now: number) => {
        start ??= now;
        const p = Math.min(1,(now-start)/duration);
        paint(p);
        if(p < 1) raf = requestAnimationFrame(tick);
      };
      raf=requestAnimationFrame(tick);
    }
    return () => {
      cancelled=true;cancelAnimationFrame(raf);
      for(const {image} of layers)image?.removeEventListener("load",loaded);
      ctx.clearRect(0,0,256,256);
    };
  },[signature,token,duration,progress,emphasis]);
  return <canvas ref={canvas} width={256} height={256} className="theatre-effect"
    data-effects={signature} aria-hidden="true" />;
}
