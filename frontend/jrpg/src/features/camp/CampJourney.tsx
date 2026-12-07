import { useState } from "react";
import { dungeonOrder } from "../../game/dungeons.ts";
import { gemName, parseGem } from "../../game/camp/gems.ts";
import type { GameState } from "../../game/economy.ts";
import { ItemPages } from "../PageTurns.tsx";
import { CampItemMark } from "./CampArtwork.tsx";
import CampSamples from "./CampSamples.tsx";

function monthTitle(monthKey: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(monthKey);
  return match ? `${match[1]} 年 ${Number(match[2])} 月` : monthKey;
}

function discoveredGems(game: GameState) {
  const discoveries = new Set<string>();
  for (const inventory of [game.gems, ...(game.camp?.archives ?? []).map(archive => archive.gems)])
    for (const id of Object.keys(inventory)) {
      try { discoveries.add(parseGem(id).key); }
      catch { discoveries.add(id); }
    }
  return Array.from(discoveries);
}

function displayGemName(id: string) {
  try { return gemName(id); }
  catch { return id; }
}

export default function CampJourney({ game }: { game: GameState }) {
  const [selection, setSelection] = useState<string | null>(null);
  const archives = [...(game.camp?.archives ?? [])].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  const active = archives.find(archive => archive.monthKey === selection);
  const currentTitle = game.camp?.monthKey ? monthTitle(game.camp.monthKey) : "当前旅程";
  const firstWin = active ? active.firstWin : game.firstWin;
  const spent = active?.spent ?? game.spent;
  const battles = active?.battles ?? game.settledBattleIds.length;
  const days = active?.days.length ?? game.camp?.claimState.days.length ?? 0;
  const normalWins = active ? active.dungeonWins : game.dungeonWins;
  const advancedWins = active ? active.advancedWins : game.advancedWins;
  const cleared = dungeonOrder.filter(door => normalWins?.includes(door) || door === "coin" && firstWin).length;
  const advanced = dungeonOrder.filter(door => advancedWins?.includes(door)).length;
  const nodes = active?.nodes ?? game.camp?.purchasedNodes ?? {};
  const book = active ? active.memoryBook : game.camp?.memoryBook;
  const memorySpent = book ? memoryBookSpend(book) : Object.values(nodes).reduce((sum, amount) => sum + amount, 0);
  const discovered = discoveredGems(game);

  return <section className="camp-journey">
    <aside className="journey-cover">
      <img src="/jrpg/assets/items/camp/chronicle.webp" alt="" />
      <div className="journey-milestone-note" data-earned={firstWin}>
        <span>{active ? "该期里程碑" : "本期里程碑"}</span>
        <h3>初叩金门</h3>
        <strong>{firstWin ? "已达成" : "待达成"}</strong>
        <p>首次战胜普通铸金监守。</p>
      </div>
      <section className="journey-discoveries">
        <h4>已发现尘玉 <small>{discovered.length} 种</small></h4>
        {discovered.length ? <ItemPages label="已发现尘玉" size={8} className="journey-gems">
          {discovered.map(id => <div key={id}><CampItemMark id={id} /><span>{displayGemName(id)}</span></div>)}
        </ItemPages> : <p>获得第一枚尘玉后会记在这里。</p>}
      </section>
    </aside>
    <div className="journey-log" data-archived={Boolean(active)}>
      <header>
        <div><p>{active ? "归档旅程" : "当前旅程"}</p><h3>{active ? monthTitle(active.monthKey) : currentTitle}</h3></div>
        {active && <button type="button" className="journey-return" onClick={() => setSelection(null)}>返回本期</button>}
      </header>
      <dl className="journey-stats">
        <div><dt>完成战斗</dt><dd>{battles}<small> 场</small></dd></div>
        <div><dt>打卡</dt><dd>{days}<small> 天</small></dd></div>
        <div><dt>体力净消耗</dt><dd>{spent.toLocaleString("zh-CN")}</dd></div>
        <div><dt>旧忆投入</dt><dd>{memorySpent.toLocaleString("zh-CN")}</dd></div>
      </dl>
      <section className="journey-doors" aria-label="副本胜绩">
        <p><b>普通副本</b><span>{cleared} / {dungeonOrder.length}</span></p>
        <p><b>进阶副本</b><span>{active && !advancedWins ? "旧档未记录" : `${advanced} / ${dungeonOrder.length}`}</span></p>
      </section>
      <section className="journey-archive">
        <h4>已归档旅程</h4>
        {archives.length ? <ItemPages label="旅程归档" size={3} className="journey-months">
          {archives.map(archive => <button type="button" key={archive.monthKey}
            aria-pressed={active?.monthKey === archive.monthKey} onClick={() => setSelection(archive.monthKey)}>
            <span>{monthTitle(archive.monthKey)}</span><small>{archive.battles} 场 · {archive.firstWin ? "已达成首胜" : "未达成首胜"}</small>
          </button>)}
        </ItemPages> : <><p>周目结束后会在这里留下记录。</p><CampSamples kind="archive"/></>}
      </section>
    </div>
  </section>;
}
import { memoryBookSpend } from "../../game/camp/memoryBook.ts";
