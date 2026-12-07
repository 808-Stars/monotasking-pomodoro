import { jobNames } from "../../game/camp/catalog.ts";
import { equipSubjob, unlockSubjob } from "../../game/camp/jobs.ts";
import type { GameState } from "../../game/economy.ts";
import { CampItemMark } from "./CampArtwork.tsx";

type Props = {
  game: GameState;
  hero: string;
  busy: boolean;
  onPreview: (label: string, change: (game: GameState) => GameState, details?: string[]) => void;
};

export default function CampSubjobRegistry({ game, hero, busy, onPreview }: Props) {
  const known = game.camp?.subjobUnlocks[hero] ?? [];
  const active = game.camp?.equippedSubjobs[hero];
  const activeName = active ? jobNames[active] : undefined;
  const occupations = Object.entries(jobNames).filter(([id]) => id !== hero);
  const certificates = occupations.map(([id, name]) => {
    const count = game.inventory[`certificate-${id}`] ?? 0;
    const state = id === active ? "equipped" : known.includes(id) ? "known" : count > 0 ? "learnable" : "missing";
    return { id, name, count, state };
  });
  const sections = [
    { title: "持有或已解锁", entries: certificates.filter(({ state }) => state !== "missing") },
    { title: "尚缺资格证", entries: certificates.filter(({ state }) => state === "missing") },
  ];

  function assign(id: string | null) {
    const title = id ? "装备副职业" : "卸下副职业";
    onPreview(title, state => equipSubjob(state, hero, id), [
      `${jobNames[hero]}的副职业：${activeName ?? "未装备"} → ${id ? jobNames[id] : "未装备"}`,
    ]);
  }

  return <section className="subjob-registry" aria-label={`${jobNames[hero]}的副职业资格`}>
    <aside className="subjob-profile">
      <div className="subjob-identity">
        <img src={`/jrpg/assets/portraits/${hero}.webp`} alt="" draggable={false}/>
        <div><small>主职业</small><h3>{jobNames[hero]}</h3><p>已解锁 {known.length} / {occupations.length} 项资格</p></div>
      </div>
      <section className="subjob-current" aria-label="当前副职业" data-equipped={Boolean(active)}>
        {active && <img src={`/jrpg/assets/head-logos/${active}.webp`} alt="" draggable={false}/>}
        <div><small>当前副职业</small><strong>{activeName ?? "尚未装备"}</strong></div>
        {active && <button type="button" disabled={busy} onClick={() => assign(null)}>卸下副职</button>}
      </section>
      <p className="subjob-rule" data-unlocked={true}>使用一张对应资格证解锁。解锁后可另行装备。</p>
    </aside>
    <section className="subjob-certificates" aria-label="副职业资格证">
      {sections.filter(section => section.entries.length > 0).map(({ title, entries }) => <div className="subjob-cert-group" data-count={entries.length} key={title}>
        <h4>{title}</h4>
        <div className="subjob-cert-grid">{entries.map(({ id, name, count, state }) =>
          <article className="subjob-certificate" key={id} data-state={state} aria-label={`${name}资格`}>
          <div className="subjob-certificate-heading">
            <CampItemMark id={`certificate-${id}`}/>
            <div><h5>{name}</h5>
              {state !== "missing" && <small>{state === "equipped" || state === "known" ? "资格已解锁" : `持有 ${count} 张资格证`}</small>}
            </div>
          </div>
          {state === "equipped" && <span className="subjob-state">已装备</span>}
          {state === "known" && <button type="button" disabled={busy} onClick={() => assign(id)}>装备</button>}
          {state === "learnable" && <button type="button" disabled={busy} onClick={() => onPreview("解锁副职业",
            input => unlockSubjob(input, hero, id), [
              `${jobNames[hero]}本周目获得${name}副职资格，可在驿站装备。`,
            ])}>使用资格证</button>}
          {state === "missing" && <span className="subjob-state">缺少资格证</span>}
          </article>
        )}</div>
      </div>)}
    </section>
  </section>;
}
