import { useState } from "react";
import { confirmedById } from "../../game/confirmedSkills.ts";
import { jobNames } from "../../game/camp/catalog.ts";
import { availableSupports, jobSkills, learnedIds } from "../../game/camp/jobs.ts";
import { supportSlots } from "../../game/camp/memory.ts";
import { activeSupportHandlers } from "../../game/camp/runtimeStatus.ts";
import type { GameState } from "../../game/economy.ts";
import { ItemPages } from "../PageTurns.tsx";

const supportSkills = jobSkills.filter(skill => skill.kind === "support");
const supportNames = new Map(supportSkills.map(skill => [skill.id, skill.name]));

export default function CampSupportLoadout({ game, hero, busy, onEquip }: {
  game: GameState;
  hero: string;
  busy: boolean;
  onEquip: (next: string[], name: string) => void;
}) {
  const [inspected, setInspected] = useState("");
  const owners = [hero, ...(game.camp?.subjobUnlocks[hero] ?? [])];
  const equipped = game.camp?.supports[hero] ?? [];
  const available = new Set(availableSupports(game, hero));
  const slots = supportSlots(game);
  const catalog = supportSkills.filter(skill => owners.includes(skill.job));
  const status = (id: string) => {
    if (equipped.includes(id)) return "equipped";
    if (!available.has(id)) return "locked";
    return activeSupportHandlers.has(id) ? "available" : "pending";
  };
  const labels = { equipped: "已装配", locked: "未习得", available: "可装配", pending: "待接入" } as const;
  const selected = catalog.find(skill => skill.id === inspected) ?? catalog.find(skill => equipped.includes(skill.id)) ?? catalog[0];
  const selectedStatus = selected ? status(selected.id) : null;
  const equippedSlot = selected ? equipped.indexOf(selected.id) : -1;
  const requirement = selected ? supportSkills.filter(skill => skill.job === selected.job).findIndex(skill => skill.id === selected.id) + 4 : 0;
  const full = equipped.length >= slots;

  return <section className="support-loadout" aria-label={`${jobNames[hero]}辅助配置`}>
    <header className="support-loadout-header"><h3>辅助技能</h3>
      <span>已装配 <strong>{equipped.length} / {slots}</strong></span>
    </header>
    <div className="support-loadout-slots" role="group" aria-label="当前装配">
      {Array.from({ length: Math.max(slots, equipped.length) }, (_, index) => {
        const id = equipped[index];
        const number = <small className="support-slot-number" aria-hidden="true">{index + 1}</small>;
        return id ? <button key={id} type="button" onClick={() => setInspected(id)} aria-pressed={selected?.id === id}
          aria-label={`查看已装配的${supportNames.get(id) ?? id}`}>{number}<span>{supportNames.get(id) ?? id}</span></button> :
          <span key={`slot-${index}`} aria-label={`第 ${index + 1} 槽为空`}>{number}<span>空槽</span></span>;
      })}
      {slots === 0 && equipped.length === 0 && <span>尚未开启辅助栏</span>}
    </div>
    <div className="support-loadout-body">
      <nav aria-label="辅助技能目录">
        <ItemPages label="辅助技能" size={5} className="support-loadout-directory">
          {catalog.map(skill => <button key={skill.id} type="button" aria-pressed={selected?.id === skill.id}
            onClick={() => setInspected(skill.id)}>
            <span>{skill.name}</span><small data-access={status(skill.id)}>{labels[status(skill.id)]}</small>
          </button>)}
        </ItemPages>
      </nav>
      {selected && selectedStatus && <article className="support-loadout-detail" data-access={selectedStatus} aria-live="polite">
        <header><small>{jobNames[selected.job]}</small><h4>{selected.name}</h4>
          <span className="support-detail-status" data-access={selectedStatus}>
            {equippedSlot >= 0 ? `第 ${equippedSlot + 1} 槽 · ` : ""}{labels[selectedStatus]}
          </span></header>
        <p>{confirmedById[selected.id]?.description ?? selected.description}</p>
        {selectedStatus === "locked" && <p className="support-condition">
          已学习 {learnedIds(game, hero, selected.job).length} / {requirement} 项{jobNames[selected.job]}主动技能。
        </p>}
        {selectedStatus === "pending" && <p className="support-condition">效果待接入战斗。</p>}
        {selectedStatus === "available" && full && <p className="support-condition">辅助栏已满，卸下一个技能后可装配。</p>}
        {(selectedStatus === "available" || selectedStatus === "equipped") && <button
          type="button" disabled={busy || (selectedStatus === "available" && full)}
          onClick={() => onEquip(selectedStatus === "equipped" ?
            equipped.filter(id => id !== selected.id) : [...equipped, selected.id], selected.name)}>
          {selectedStatus === "equipped" ? "卸下" : "装配"}
        </button>}
      </article>}
    </div>
  </section>;
}
