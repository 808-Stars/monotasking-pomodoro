import { ppCapacity } from "../../game/confirmedSkills.ts";
import { jobNames } from "../../game/camp/catalog.ts";
import { ppDescriptions } from "../../game/camp/runtimeStatus.ts";
import type { GameState } from "../../game/economy.ts";

const liveSignatures = new Set(["warrior", "dancer", "cleric", "hunter", "apothecary"]);

export default function CampSignature({ game, hero }: { game: GameState; hero: string }) {
  const [name, ...effect] = ppDescriptions[hero].split("：");
  const capacity = ppCapacity({ supports: game.camp?.supports[hero] });
  const enabled = liveSignatures.has(hero);
  return <article className="camp-signature" aria-label={`${jobNames[hero]}PP专属指令`}>
    <figure>
      <img src={`/jrpg/assets/characters/${hero}.webp`} alt={jobNames[hero]} />
    </figure>
    <div className="camp-signature-rule">
      <header><span data-live={enabled}>{enabled ? "战斗可用" : "待接入战斗"}</span><h3>{name}</h3></header>
      <p className="signature-effect">{effect.join("：")}</p>
      <dl>
        <div><dt>释放条件</dt><dd>满槽 · <strong>{capacity}</strong> PP</dd></div>
        <div><dt>积累方式</dt><dd>受伤、造成 Break</dd></div>
      </dl>
      <p className="signature-caveat">{capacity === 50 ? "当前已装备「观众效应」，PP 容量降至 50。 " : ""}专属指令随主职业决定。</p>
    </div>
  </article>;
}
