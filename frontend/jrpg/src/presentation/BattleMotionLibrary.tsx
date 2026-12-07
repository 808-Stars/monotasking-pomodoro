import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BattleEffects } from "./BattleEffects.tsx";
import { ActionIcon } from "./Motion.tsx";
import { theatreEffects } from "./battleVfx.ts";
import { effectNames } from "./motion.ts";

const feedbackNames: Record<string, string> = { evade: "回避", critical: "会心", debuff: "削弱", ko: "倒地" };
const actionIcons: Record<string, string> = {
  sword: "剑", spear: "枪", bow: "弓", fan: "扇", axe: "斧", staff: "杖",
  fire: "火", water: "水", wood: "木", wind: "风", earth: "土", thunder: "雷",
  heal: "治疗", potion: "道具", shield: "防御", boost: "强化",
};
const spriteKeys = [...new Set([...theatreEffects, ...Object.keys(effectNames)])];
const weaponSprites = ["physical", "spear", "bow", "fan", "axe", "staff"];
const elementSprites = ["fire", "water", "wood", "wind", "earth", "thunder"];
const groups = [
  { name: "武器命中", type: "sprite", keys: weaponSprites },
  { name: "元素命中", type: "sprite", keys: elementSprites },
  { name: "战斗反馈与异常", type: "sprite", keys: spriteKeys.filter(key => !weaponSprites.includes(key) && !elementSprites.includes(key)) },
  { name: "起手图标", type: "icon", keys: Object.keys(actionIcons) },
] as const;

const nameOf = (key: string, type: "sprite" | "icon") =>
  type === "icon" ? actionIcons[key] : feedbackNames[key] ?? effectNames[key] ?? key;

export function BattleMotionLibrary() {
  const [selection, setSelection] = useState<{ key: string; type: "sprite" | "icon" }>({ key: "physical", type: "sprite" });
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [speed, setSpeed] = useState(1);
  const clock = useRef(.5);
  const [progress, setProgress] = useState(clock.current);
  const duration = selection.type === "icon" ? 360 : 440;
  const label = nameOf(selection.key, selection.type);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous: number | undefined;
    const tick = (now: number) => {
      const next = clock.current + (now - (previous ?? now)) * speed / duration;
      clock.current = loop ? next % 1 : Math.min(next, 1);
      previous = now;
      setProgress(clock.current);
      if (clock.current < 1) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, loop, playing, speed]);

  function seek(value: number) {
    clock.current = Math.max(0, Math.min(1, value));
    setProgress(clock.current);
  }

  return <section className="motion-lab-library" aria-label="动效库">
    <nav className="motion-lab-index" aria-label="动效目录">
      {groups.map(group => <section key={group.name}>
        <h2>{group.name}</h2>
        <div className="motion-lab-swatch-list">
          {group.keys.map(key => <button key={key} type="button"
            aria-pressed={key === selection.key && group.type === selection.type}
            onClick={() => {
              setPlaying(false);
              setSelection({ key, type: group.type });
              seek(.5);
            }}>{nameOf(key, group.type)}</button>)}
        </div>
      </section>)}
    </nav>
    <div className="motion-lab-viewer">
      <div className="motion-lab-screen" aria-label={`预览 ${label}`}>
        <div className="motion-lab-screen-heading"><h2>{label}</h2><span>{selection.type === "icon" ? "起手图标" : "像素特效"}</span></div>
        <div className="motion-lab-specimen" style={{ "--lab-time": `-${duration * progress}ms` } as CSSProperties}>
          {selection.type === "sprite"
            ? <BattleEffects effects={[selection.key]} token={selection.key} duration={duration} progress={progress} />
            : <ActionIcon icon={selection.key} token={selection.key} duration={duration} />}
        </div>
      </div>
      <div className="motion-lab-transport">
        <label className="motion-lab-position">
          <span>播放进度</span>
          <input type="range" aria-label="播放进度" min={0} max={100} value={Math.round(progress * 100)}
            onChange={event => { setPlaying(false); seek(Number(event.target.value) / 100); }} />
          <output>{Math.round(duration * progress)} / {duration} ms</output>
        </label>
        <div className="motion-lab-buttons">
          <button type="button" className="primary" onClick={() => {
            if (!playing && clock.current >= 1) seek(0);
            setPlaying(!playing);
          }}>{playing ? "暂停" : "播放"}</button>
          <button type="button" onClick={() => { seek(0); setPlaying(true); }}>从头播放</button>
          <label>速度
            <select value={speed} onChange={event => setSpeed(Number(event.target.value))}>
              <option value={1}>1×</option><option value={.5}>0.5×</option><option value={.25}>0.25×</option>
            </select>
          </label>
          <label><input type="checkbox" checked={loop} onChange={event => setLoop(event.target.checked)} />循环</label>
        </div>
      </div>
    </div>
  </section>;
}
