import { useState } from "react";
import type { GameState } from "../../game/economy.ts";
import { refundMemoryStudy } from "../../game/camp/memory.ts";
import {
  memoryBookGrowth, memoryPages, memoryRanks, memoryStats, studyMemory, type MemoryStat,
} from "../../game/camp/memoryBook.ts";
import "./memory-book.css";

type Props = {
  game: GameState;
  busy: boolean;
  revision: number;
  onCommit: (change: (game: GameState) => GameState, revision: number) => Promise<void>;
};

const pageKey = "monopomo-memory-book-page";
const format = (n: number) => n.toLocaleString("zh-CN");
const narrativeArtwork: Partial<Record<(typeof memoryPages)[number]["id"], string>> = {
  force: "/jrpg/assets/scenes/memory-book/force-v1.webp",
  tempo: "/jrpg/assets/scenes/memory-book/tempo-v1.webp",
  casting: "/jrpg/assets/scenes/memory-book/casting-v1.webp",
  bulwark: "/jrpg/assets/scenes/memory-book/bulwark-v1.webp",
  ward: "/jrpg/assets/scenes/memory-book/ward-v1.webp",
};

function lastPage() {
  try {
    return Math.max(0, memoryPages.findIndex(page => page.id === sessionStorage.getItem(pageKey)));
  } catch { return 0; }
}

export default function MemoryBook({ game, busy, revision, onCommit }: Props) {
  const [pageIndex, setPageIndex] = useState(lastPage);
  const [focus, setFocus] = useState<MemoryStat | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [reversing, setReversing] = useState(false);
  const page = memoryPages[pageIndex];
  const illustration = narrativeArtwork[page.id];
  const book = game.camp?.memoryBook ?? {};
  const ranks = book[page.id] ?? [];
  const next = memoryRanks[ranks.length];
  const last = ranks.at(-1);
  const growth = memoryBookGrowth(book);
  const chapterGrowth = next ? null : memoryBookGrowth({ [page.id]: ranks });
  const scrolls = game.inventory["memory-scroll"] ?? 0;
  const canAffordStudy = next !== undefined && game.exp >= next.cost;
  const guidance = next && !canAffordStudy ? `旧忆不足 · 还差 ${format(next.cost - game.exp)}` : "";

  function turnPage(index: number) {
    if (index === pageIndex) return;
    setPageIndex(index);
    setFocus(null);
    setMessage("");
    setError("");
    setReversing(false);
    try { sessionStorage.setItem(pageKey, memoryPages[index].id); }
    catch { /* The book remains usable without browser preferences. */ }
  }

  async function commit(change: (game: GameState) => GameState, status: string) {
    setMessage("");
    setError("");
    try {
      await onCommit(change, revision);
      setReversing(false);
      setMessage(status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  return <section className="memory-book" aria-label="旧忆册">
    <aside className="memory-book-index" data-page-count={memoryPages.length}>
      <h3>篇目</h3>
      <nav aria-label="旧忆篇目">
        {memoryPages.map((entry, index) => <button type="button" key={entry.id}
          aria-current={pageIndex === index ? "page" : undefined} onClick={() => turnPage(index)} disabled={busy}>
          <span className="memory-book-index-title"><strong>{entry.name}</strong><small>{entry.stats.map(stat => memoryStats[stat]).join(" · ")}</small></span>
          <span className="memory-book-count" data-empty={!book[entry.id]?.length}>{book[entry.id]?.length ?? 0} / {memoryRanks.length}</span>
        </button>)}
      </nav>
      <footer className="page-turns memory-book-turns" aria-label="旧忆册翻页">
        <button type="button" data-page-step="-1" disabled={busy || pageIndex === 0}
          onClick={() => turnPage(pageIndex - 1)}>上一页</button>
        <span>{pageIndex + 1} / {memoryPages.length}</span>
        <button type="button" data-page-step="1" disabled={busy || pageIndex === memoryPages.length - 1}
          onClick={() => turnPage(pageIndex + 1)}>下一页</button>
      </footer>
    </aside>
    <article className="memory-book-leaf" data-memory-page={page.id} aria-label={page.name}>
      <header className="memory-book-chapter">
        <div><h3>{page.name}</h3><p>{page.stats.map(stat => memoryStats[stat]).join(" · ")}</p></div>
        <div className="memory-book-wallet">
          <p>可用旧忆 <strong data-memory-balance>{format(game.exp)}</strong></p>
          {Boolean(game.camp?.migrationNotice && game.camp.memoryMigration?.refundedExp) && <small>
            旧网已退回 {format(game.camp!.memoryMigration!.refundedExp)} 旧忆
          </small>}
        </div>
      </header>
      <div className="memory-book-content">
        <div className="memory-book-reading">
          <figure className="memory-book-illustration">
            <div className="memory-book-print">
              <img key={page.id} src={illustration ?? `/jrpg/assets/scenes/camp-catgirl-20261026/${page.art}.webp`} alt="" />
            </div>
          <figcaption>{page.memory}</figcaption>
        </figure>
        <section className="memory-book-totals" aria-label="全队累计加成">
          <h4>全队累计加成</h4>
          <dl className="memory-book-growth">
            {Object.entries(memoryStats).map(([id, name]) => <div key={id}>
              <dt>{name}</dt><dd>+{growth[id as MemoryStat]}%</dd>
            </div>)}
          </dl>
        </section>
        </div>
        <section className="memory-book-study-panel" aria-label="研习">
          <h4>研习进度</h4>
        <ol className="memory-book-seals" aria-label="本页八阶">
          {memoryRanks.map((rank, index) => {
            const studied = ranks[index];
            const title = studied
              ? `研习 ${index + 1} · 侧重${memoryStats[studied.focus]} · 实付 ${format(studied.paid)} 旧忆`
              : `研习 ${index + 1} · ${format(rank.cost)} 旧忆 · 主 +${rank.major}%／副 +${rank.minor}%`;
            return <li key={index} title={title} aria-label={title}
              data-removing={reversing && index === ranks.length - 1 ? true : undefined}
              data-stamp={studied ? (studied.focus === page.stats[0] ? "first" : "second") : !reversing && index === ranks.length ? "next" : "empty"}>
              <span>{studied ? memoryStats[studied.focus] : `第 ${index + 1} 阶`}</span>
              <small>{format(studied?.paid ?? rank.cost)}</small>
            </li>;
          })}
        </ol>
        <div className="memory-book-decision" data-mode={reversing ? "reversal" : next ? "study" : "mastered"}>
        {reversing && last ? <section className="memory-book-reversal" aria-labelledby="memory-book-reversal-title">
          <h4 id="memory-book-reversal-title">撤回第 {ranks.length} 阶后的全队加成</h4>
          <dl>
            {page.stats.map(attribute => {
              const loss = attribute === last.focus ? last.major : last.minor;
              return <div key={attribute}>
                <dt>{memoryStats[attribute]}</dt>
                <dd>{growth[attribute]}% → <b>{growth[attribute] - loss}%</b></dd>
              </div>;
            })}
          </dl>
        </section> : next ? <section className="memory-book-choices" aria-labelledby="memory-book-choice-title">
          <h4 id="memory-book-choice-title">选择研习侧重</h4>
          {page.stats.map(stat => <button type="button" key={stat} aria-pressed={focus === stat}
            disabled={busy} onClick={() => { setFocus(stat); setReversing(false); }}>
            <strong>侧重{memoryStats[stat]}</strong>
            {page.stats.map(attribute => {
              const gain = attribute === stat ? next.major : next.minor;
              return <span key={attribute}>
                <span>{memoryStats[attribute]} <b>+{gain}%</b></span>
                <span>{growth[attribute]}% → <b>{growth[attribute] + gain}%</b></span>
              </span>;
            })}
          </button>)}
        </section> : <section className="memory-book-mastered" aria-label="本篇累计加成">
          <header><b>本页已研满</b><span>{ranks.length} / {memoryRanks.length} 阶</span></header>
          <p>本篇累计加成</p>
          <dl>
            {page.stats.map(attribute => <div key={attribute}>
              <dt>{memoryStats[attribute]}</dt><dd>+{chapterGrowth?.[attribute] ?? 0}%</dd>
            </div>)}
          </dl>
        </section>}
        <footer className="memory-book-actions" data-reversing={reversing}>
          {reversing && last ? <>
            <span className="memory-book-return-terms"><strong>退回 {format(last.paid)} 旧忆</strong>消耗 1 张溯流卷</span>
            <button type="button" className="memory-book-withdraw" disabled={busy || scrolls < 1}
              onClick={() => void commit(current => refundMemoryStudy(current, page.id), "已撤回本页最后一阶。")}>确认撤回</button>
            <button type="button" disabled={busy} onClick={() => setReversing(false)}>取消</button>
          </> : <>
            <button type="button" disabled={busy || !last || scrolls < 1}
              title={!last ? "本页尚未研习" : scrolls < 1 ? "需要 1 张溯流卷" : "撤回本页最后一阶"}
              onClick={() => { setMessage(""); setReversing(true); }}>溯流卷 · {scrolls}</button>
            {next && <button className="memory-book-study" type="button" disabled={busy || !focus || !canAffordStudy}
              onClick={() => focus && void commit(current => studyMemory(current, page.id, focus), `研习完成 · ${page.name}`)}>
              研习 · {format(next.cost)} 旧忆
            </button>}
          </>}
          <p role={error ? "alert" : "status"} data-quiet={!next && !error ? true : undefined}
            data-tone={error ? "warn" : message ? "success" : next && !canAffordStudy ? "warn" : undefined}>
            {error || message || (!reversing && guidance)}
          </p>
        </footer>
        </div>
      </section>
      </div>
    </article>
  </section>;
}
