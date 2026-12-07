import { skillBook } from "../../game/battle.ts";
import { jobNames } from "../../game/camp/catalog.ts";
import { demoExAccess, jobSkills } from "../../game/camp/jobs.ts";
import type { GameState } from "../../game/economy.ts";

export default function CampExRegistry({ game, hero, portrait }: { game: GameState; hero: string; portrait: boolean }) {
  const entries = jobSkills.filter(skill => skill.job === hero && skill.kind === "ex").map(skill => {
    const slot = skill.id.endsWith("1") ? 0 : 1;
    const progress = demoExAccess(game, hero, slot);
    const access = progress.unlocked ? (skillBook[skill.id] ? "ready" : "pending") : "locked";
    const effects = skill.description.split(/(?<=[。；])/u);
    return { skill, slot, progress, access, effects };
  });
  const ready = entries.filter(entry => entry.access === "ready").length;

  return <section className="camp-ex-registry" data-portrait={portrait} aria-label={`${jobNames[hero]}的 EX`}>
    {portrait && <div className="camp-ex-portrait">
      <img src={`/jrpg/assets/portraits/${hero}.webp`} alt="" draggable={false}/>
      <div><h3>{jobNames[hero]}</h3><p>战斗可用 <b>{ready} / {entries.length}</b></p></div>
    </div>}
    <div className="camp-ex-page">
      <div className="camp-ex-heading">
        <h3>{jobNames[hero]}的 EX</h3>
        <p>可用的 EX 会在下次入场时加入主职业技能菜单。</p>
      </div>
      <div className="ex-entries">
        {entries.map(({ skill, slot, progress, access, effects }) => <article className="camp-ex-entry" key={skill.id} data-access={access}>
          <header>
            <span className="ex-slot">{slot === 0 ? "EX Ⅰ" : "EX Ⅱ"}</span>
            <h4>{skill.name}</h4>
          </header>
          <span className="ex-status">
            {access === "ready" ? "战斗可用" : access === "pending" ? "资格已解锁 · 待接入战斗" : "未解锁"}
          </span>
          <div className="camp-ex-effect">{effects.map((line, index) => <p key={index}>{line}</p>)}</div>
          <footer className="ex-milestone">
            <div><b>主职常规主动</b><span>{access === "locked" ? `${progress.learned} / ${progress.required}` : "资格已解锁"}</span></div>
            <progress aria-label={`${skill.name}资格进度`} max={progress.required}
              value={Math.min(progress.learned, progress.required)}/>
          </footer>
        </article>)}
      </div>
    </div>
  </section>;
}
