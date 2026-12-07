import { useState } from "react";
import { bossAppearance } from "../../presentation/enemyArt.ts";
import { doorDiscovery, dungeonOrder, dungeons, resourceEncounter, type Difficulty } from "../../game/dungeons.ts";
import type { BattleState } from "../../game/battle.ts";
import type { GameState, Resource } from "../../game/economy.ts";
import { intentInfo } from "../BattleView.tsx";
import { ItemPages } from "../PageTurns.tsx";

const sections = [
  ["profile", "首领档案"],
  ["moves", "招式记录"],
  ["patterns", "行动规律"],
] as const;

type Props = {
  game: GameState;
  door: Resource;
  difficulty: Difficulty;
  battle: BattleState | null;
  onDoor: (door: Resource) => void;
  onDifficulty: (difficulty: Difficulty) => void;
};

export default function CampCodex({ game, door, difficulty, battle, onDoor, onDifficulty }: Props) {
  const [section, setSection] = useState<(typeof sections)[number][0]>("profile");
  const [search, setSearch] = useState("");
  const appearance = bossAppearance(door);
  const encounter = resourceEncounter(door, difficulty);
  const discovery = doorDiscovery(game, door, difficulty);
  const knownWeaknesses = battle?.discoveredWeaknesses ?? discovery.weaknesses;
  const knownSkills = battle?.discoveredSkills ?? discovery.skills;
  const moves = Object.entries(intentInfo).filter(([name, move]) => (name + move.detail).includes(search.trim()));

  return <section className="camp-codex">
    {!battle && <nav className="codex-collection" aria-label="首领目录">
      {dungeonOrder.map(id => {
        const boss = bossAppearance(id);
        return <button type="button" key={id} aria-pressed={id === door} onClick={() => onDoor(id)}>
          <img src={`/jrpg/assets/head-logos/${boss.portraitId.replace("-bust", "")}.webp`} alt="" />
          <span>{dungeons[id].boss}<small>{dungeons[id].name}</small></span>
        </button>;
      })}
    </nav>}
    <div className="codex-spread" data-difficulty={difficulty} data-door={door}>
      <figure className="codex-plate">
        <img className="codex-plate-scene" src={appearance.background} alt="" />
        <img className="codex-plate-portrait" src={`/jrpg/assets/portraits/${appearance.portraitId}.webp`} alt={encounter.boss} />
        <figcaption>{encounter.name}</figcaption>
      </figure>
      <div className="codex-reading">
        <header><h3>{encounter.boss}</h3>
          {battle ? <span>{difficulty === "advanced" ? "进阶资料" : "普通资料"}</span> :
            <div className="codex-difficulty" role="group" aria-label="图鉴难度">
              <button type="button" aria-pressed={difficulty === "normal"} onClick={() => onDifficulty("normal")}>普通资料</button>
              <button type="button" aria-pressed={difficulty === "advanced"} onClick={() => onDifficulty("advanced")}>进阶资料</button>
            </div>}
        </header>
        <nav className="codex-sections" aria-label="资料章节">
          {sections.map(([id, label]) => <button type="button" key={id} aria-pressed={section === id}
            onClick={() => setSection(id)}>{label}</button>)}
        </nav>
        {section === "profile" && <>
          <dl className="codex-metrics">
            <div><dt>生命值</dt><dd>{encounter.hp.toLocaleString("zh-CN")}</dd></div>
            <div><dt>护盾</dt><dd>{encounter.shield}</dd></div>
            <div><dt>副本星级</dt><dd className="codex-stars" aria-label={`${encounter.stars} 星`}>{"★".repeat(encounter.stars)}</dd></div>
          </dl>
          <section className="codex-weakness">
            <h4>已发现弱点 <small>{encounter.weaknesses.filter(weakness => knownWeaknesses.includes(weakness)).length} / {encounter.weaknesses.length}</small></h4>
            <ul>{encounter.weaknesses.map(weakness => {
              const known = knownWeaknesses.includes(weakness);
              return <li key={weakness} data-known={known} aria-label={known ? weakness : "尚未发现"}>{known ? weakness : "?"}</li>;
            })}</ul>
          </section>
        </>}
        {section === "moves" && <>
          <label className="codex-search"><span>检索招式</span>
            <input aria-label="检索图鉴" placeholder="技能名或机制" value={search} onChange={event => setSearch(event.target.value)} />
          </label>
          <p className="codex-rule-note">演示版共用招式库，已目击的招式会标出。</p>
          {moves.length ? <ItemPages size={3} label="首领招式" resetKey={search} className="codex-moves">
            {moves.map(([name, move]) => <article key={name} data-seen={knownSkills.includes(name)}>
              <h4>{name}</h4><small>{knownSkills.includes(name) ? "已目击" : "未目击"} · {move.tag}</small><p>{move.detail}</p>
            </article>)}
          </ItemPages> : <p>没有匹配的招式。</p>}
        </>}
        {section === "patterns" && <section className="codex-patterns">
          <p className="codex-rule-note">演示版共用行动规律，按下列顺序检查。</p>
          <ol>
            <li><span>已有待发重剑</span><strong>重剑清算</strong></li>
            <li><span>首领没有物攻提升</span><strong>核账</strong></li>
            <li><span>至少两名存活角色生命值不超过 60%，或有人防御</span><strong>金砂迸射</strong></li>
            <li><span>其余情况</span><strong>铸金斩</strong></li>
          </ol>
        </section>}
      </div>
    </div>
  </section>;
}
