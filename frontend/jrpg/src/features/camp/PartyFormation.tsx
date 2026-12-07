import { useId, useLayoutEffect, useRef, useState } from "react";
import { heroStats, type GameState } from "../../game/economy.ts";
import { jobNames } from "../../game/camp/catalog.ts";

const seats = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ"];

type Props = {
  game: GameState;
  party: string[];
  onDraft: (ids: string[]) => void;
  onSave: () => void;
  busy: boolean;
};

function VitalMeter({ label, value, max }: { label: "HP" | "SP"; value: number; max: number }) {
  return <span className="formation-vital" data-vital={label}>
    <span>{label}</span>
    <meter min={0} max={max} value={value} aria-label={label}/>
    <span><b>{value}</b><small> / {max}</small></span>
  </span>;
}

/** The caller previews and commits the selected four members through setParty. */
export default function PartyFormation({ game, party, onDraft, onSave, busy }: Props) {
  const [editing, setEditing] = useState<number | null>(null);
  const formationId = useId();
  const seatButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const lastReplacement = useRef<number | null>(null);
  const saved = game.camp?.party ?? [];
  const changedSeats = seats.filter((_, index) => party[index] !== saved[index]).length;
  const missing = seats.length - party.length;
  const target = editing === null ? (missing ? party.length : null) : Math.min(editing, party.length);
  const destination = target === null ? "" : jobNames[party[target]] ?? "";
  const candidates = Object.entries(jobNames).filter(([id]) => !party.includes(id));

  useLayoutEffect(() => {
    if (lastReplacement.current === null) return;
    seatButtons.current[lastReplacement.current]?.focus({ preventScroll: true });
    lastReplacement.current = null;
  }, [party]);

  function selectReserve(id: string) {
    if (target === null || busy) return;
    const next = [...party];
    next[target] = id;
    lastReplacement.current = target;
    onDraft(next);
    setEditing(null);
  }

  return <section className="formation-stage" aria-label="四人编队">
    <div className="formation-main">
      <div className="formation-heading"><h3>同行四席</h3><span>{party.length} / {seats.length} 人</span></div>
      <div className="formation-seats">
        {seats.map((number, index) => {
          const id = party[index], previous = saved[index];
          const stats = id ? heroStats(id, game) : null;
          const vitals = id ? game.heroes[id] : undefined;
          const open = index <= party.length;
          const picked = editing !== null && target === index;
          const changed = id !== previous;
          const subjob = jobNames[game.camp?.equippedSubjobs[id] ?? ""];
          return <article className={`formation-seat${picked ? " seat-selected" : ""}`}
            data-hero={id} data-changed={changed} key={number}>
            <button type="button" aria-label={`选择第${index + 1}席：${id ? jobNames[id] : "空位"}`}
              aria-describedby={id ? `${formationId}-seat-${index}` : undefined}
              aria-pressed={picked} disabled={busy || !open}
              ref={button => { seatButtons.current[index] = button; }}
              onClick={() => setEditing(picked ? null : index)}>
              <span className="formation-seat-cap">
                <span className="seat-number">{number}</span>
                {picked ? <span className="seat-change-label">正在调整</span>
                  : changed && <span className="seat-change-label">{previous ? `原席 · ${jobNames[previous]}` : "新入队"}</span>}
              </span>
              {id && stats && vitals ? <>
                <img src={`/jrpg/assets/portraits/${id}.webp`} alt="" draggable={false}/>
                <strong>{jobNames[id]}</strong>
                <small className="seat-subjob">{subjob ? `副职 · ${subjob}` : "未配置副职"}</small>
                <span className="seat-vitals" id={`${formationId}-seat-${index}`}>
                  <VitalMeter label="HP" value={vitals.hp} max={stats.maxHp}/>
                  <VitalMeter label="SP" value={vitals.sp} max={stats.maxSp}/>
                </span>
              </> : <span className="seat-empty"><i aria-hidden="true"/>{open ? "选择一位候补" : "空席"}</span>}
            </button>
            <button type="button" className="seat-remove" disabled={!id || busy}
              aria-label={id ? `${jobNames[id]}转为候补` : undefined}
              onClick={() => { onDraft(party.filter(member => member !== id)); setEditing(null); }}>
              {id ? "转为候补" : "空席"}
            </button>
          </article>;
        })}
      </div>
      <aside className="formation-reserves" data-picking={target !== null} aria-label="候补旅人">
        <header>
          <h3>候补旅人</h3>
          <p aria-live="polite">{target === null ? "点选一个席位即可换人。"
            : destination ? `替换第 ${target + 1} 席 · ${destination}` : `补上第 ${target + 1} 席`}</p>
        </header>
        <div className="formation-reserve-list">
          {candidates.map(([id, name]) => <button type="button" key={id}
            disabled={busy || target === null} onClick={() => selectReserve(id)}>
            <img src={`/jrpg/assets/head-logos/${id}.webp`} alt="" draggable={false}/><span>{name}</span>
          </button>)}
        </div>
      </aside>
      <div className="formation-confirm" data-draft={changedSeats > 0}>
        <div className="formation-message" aria-live="polite">
          <b>{changedSeats ? `${changedSeats} 个席位待保存` : "当前出战队伍"}</b>
          <span>{missing ? `补足 ${missing} 席后可保存。` : changedSeats ? "保存后在下一场战斗生效。" : "改动席位后可保存。"}</span>
        </div>
        <div className="formation-actions">
          {changedSeats > 0 && <button type="button" disabled={busy} className="formation-reset"
            onClick={() => { onDraft([...saved]); setEditing(null); }}>还原已保存队伍</button>}
          <button type="button" className="primary" disabled={busy || missing > 0 || !changedSeats} onClick={onSave}>保存配队</button>
        </div>
      </div>
    </div>
  </section>;
}
