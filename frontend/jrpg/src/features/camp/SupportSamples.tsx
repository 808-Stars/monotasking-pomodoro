import { useState } from "react";

const samples = [
  { name: "蓄势待发", tag: "开幕", condition: "战斗开始时", effect: "获得 10 AP。" },
  { name: "余音", tag: "增益", effect: "自己施加的速度提升延长 1 回合。" },
  { name: "守望相助", tag: "支援", condition: "队友受到单体攻击后，且 HP 低于上限的一半", effect: "为该队友恢复少量 HP。", limit: "每轮最多触发一次" },
  { name: "见隙而动", tag: "破防", condition: "击破敌方护盾后", effect: "下次行动的速度提升。" },
];

export default function SupportSamples() {
  const [index, select] = useState(0);
  const skill = samples[index];
  return <section className="support-samples" aria-label="辅助技能排布样例">
    <header><h4>辅助技能</h4><small>排布样例 · 仅供预览</small></header>
    <div className="support-sample-columns">
      <nav aria-label="选择样例技能">{samples.map((entry, i) =>
        <button key={entry.name} type="button" aria-pressed={i === index} onClick={() => select(i)}>
          {entry.name}<small>{entry.tag}</small>
        </button>)}</nav>
      <article aria-live="polite"><small>{skill.tag} · 被动效果</small><h3>{skill.name}</h3>{skill.condition && <p className="support-trigger">{skill.condition}</p>}
        <p className="support-outcome">{skill.effect}</p>
        {skill.limit && <small className="support-limit">{skill.limit}</small>}</article>
    </div>
  </section>;
}
