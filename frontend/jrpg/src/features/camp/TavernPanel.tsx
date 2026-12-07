import CampSamples from "./CampSamples.tsx";
import CampSupportLoadout from "./CampSupportLoadout.tsx";
import { CampHeroPicker, CampHeroSheet } from "./CampArtwork.tsx";
import { useState } from "react";
import { type GameState, jobs } from "../../game/economy.ts";
import {
  snapshotBuild,
  findEntry,
  leaderboard,
  uploadRecord,
  interact,
  type BuildSnapshot,
  type TavernBoard,
  type BoardEntry,
  type DemonRecord,
} from "../../game/tavern.ts";
import { jobNames, itemName } from "../../game/camp/catalog.ts";
import {
  equipSupports,
  jobSkills,
} from "../../game/camp/jobs.ts";
import { transferItem, reconcileBackpack } from "../../game/camp/backpack.ts";
import CampPanel from "./CampPanel.tsx";
import BackpackEditor from "./BackpackEditor.tsx";
import {ItemPages} from "../PageTurns.tsx";
import "./tavern.css";
type Props = {
  game: GameState;
  revision: number;
  busy: boolean;
  initialTab?: string;
  onCommit: (
    change: (g: GameState) => GameState,
    revision: number,
  ) => Promise<void>;
};
const boards: Record<TavernBoard, string> = {
  achiever: "成就者",
  explorer: "探索者",
  social: "社交家",
  killer: "杀手",
};
const boardMetric = {
  achiever: "总轮次", explorer: "体力消耗", social: "热度", killer: "战斗耗时",
} as const;
const scoreOrder: TavernBoard[] = ["achiever", "killer", "explorer", "social"];

function victoryScores(record: DemonRecord, heat = 0) {
  return {
    achiever: { value: record.totalRounds, unit: "轮" },
    killer: { value: (record.elapsedMs / 1000).toFixed(1), unit: "秒" },
    explorer: { value: record.spent, unit: "点" },
    social: { value: heat, unit: "" },
  };
}

function VictoryStats({ record, board = "achiever", heat }: { record: DemonRecord; board?: TavernBoard; heat?: number }) {
  const scores = victoryScores(record, heat);
  const metrics = [board, ...scoreOrder.filter(key => key !== board && (key !== "social" || heat !== undefined))];
  return <dl className="tavern-victory-stats">
    {metrics.map(key => <div key={key} data-leading={board === key}>
      <dt>{boardMetric[key]}</dt><dd>{scores[key].value}{scores[key].unit && <small>{scores[key].unit}</small>}</dd>
    </div>)}
  </dl>;
}

type Ranking = BoardEntry & { rank: number };
function RankingTable({ entries, board, busy, onInspect }: {
  entries: Ranking[]; board: TavernBoard; busy: boolean; onInspect: (entry: Ranking) => void;
}) {
  const metrics = [board, ...scoreOrder.filter(key => key !== board)];
  return <table className="tavern-ranking">
    <caption>成绩未经充分验证</caption>
    <thead><tr>
      <th scope="col">名次</th><th scope="col">队长</th>
      {metrics.map(key => <th key={key} scope="col" data-leading={key === board}>{boardMetric[key]}</th>)}
      <th scope="col">阵容</th>
    </tr></thead>
    <tbody>{entries.map(entry => {
      const captain = entry.snapshot.teams[0]?.[0];
      const scores = victoryScores(entry, entry.heat);
      return <tr key={entry.id} data-rank={entry.rank} data-first={entry.rank === 1}>
        <th scope="row" aria-label={`第 ${entry.rank} 名`}><span className="ranking-place">{entry.rank}</span></th>
        <td><div className="ranking-captain">
          {captain && <img src={`/jrpg/assets/head-logos/${captain}.webp`} alt=""/>}
          <span>{jobNames[captain] ?? "—"}{entry.frozen && <small>历史冻结</small>}</span>
        </div></td>
        {metrics.map(key => <td key={key} data-leading={key === board}>
          <span className="ranking-score">{scores[key].value}</span>{scores[key].unit && <small>{scores[key].unit}</small>}
        </td>)}
        <td><button type="button" disabled={busy} onClick={() => onInspect(entry)}>展开阵容</button></td>
      </tr>;
    })}</tbody>
  </table>;
}

const recordTime = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});
export function BuildDetails({ build, comparison = false }: { build: BuildSnapshot; comparison?: boolean }) {
  const nodes = Object.keys(build.nodes);
  const studies = memoryPages.flatMap(page => {
    const ranks = build.memoryBook?.[page.id];
    return ranks?.length ? [{ name: page.name, marks: ranks.map(rank => memoryStats[rank.focus]).join(" · ") }] : [];
  });
  return (
    <>

      {build.teams.map((t, i) => (
        <div className="build-team" key={i}>
          <small>第{i+1}队</small>
          <ul>{t.map(h => <li key={h}>
            <img src={`/jrpg/assets/head-logos/${h}.webp`} alt=""/><b>{jobNames[h]}</b>
            {(comparison || build.subjobs[h]) && <small className="build-subjob">{jobNames[build.subjobs[h]]}</small>}
          </li>)}</ul>
        </div>
      ))}
      <p>
        旧忆加成：
        {Object.entries(build.growth).filter(([, value]) => value !== 0)
          .map(
            ([k, v]) =>
              `${{ maxHp: "HP", maxSp: "SP", attack: "物攻", magic: "属攻", defense: "物防", resistance: "属防", speed: "速度", tenacity: "韧性" }[k] ?? k} +${Number((v * 100).toFixed(4))}%`,
          )
          .join("；") || "暂无属性加成"}
      </p>
      <p>
        背包：
        {Object.entries(build.backpack)
          .map(([id, n]) => `${itemName(id)}×${n}`)
          .join("；") || "空"}
      </p>

      <details className="tavern-build-details" name={comparison ? "camp-compare-detail" : undefined}>
        <summary>阵容配置详情</summary>
        <div className="tavern-build-edition"><time dateTime={build.monthKey}>{build.monthKey}</time><small>版本 {build.version}</small></div>
        <ItemPages label="阵容配置详情" size={comparison ? 1 : 2}>
        {jobs.map((h) => (
          <p key={h}>
            {jobNames[h]}：辅助{" "}
            {build.supports[h]
              ?.map((id) => jobSkills.find((s) => s.id === id)?.name ?? id)
              .join("、") || "无"}
            ；尘玉{" "}
            {Object.entries(build.gems[h] ?? {})
              .map(([slot, key]) => `${slot}=${key}`)
              .join("、") || "无"}
          </p>
        ))}
        {build.memoryBook && studies.map(study => <p key={study.name}>{study.name} · {study.marks}</p>)}
        {build.memoryBook && !studies.length && <p>旧忆册尚未研习。</p>}
        {!build.memoryBook && !nodes.length && <p>路线：未选旧忆节点。</p>}
        {!build.memoryBook && Array.from({ length: Math.ceil(nodes.length / 6) }, (_, page) =>
          <p key={`route-${page}`}>路线：{nodes.slice(page * 6, page * 6 + 6).join("、")}</p>,
        )}
        </ItemPages>
      </details>
    </>
  );
}
export default function TavernPanel({
  game: g,
  revision,
  busy,
  initialTab,
  onCommit,
}: Props) {
  const [tab, setTab] = useState(initialTab ?? "party"),
    [error, setError] = useState(""),
    [code, setCode] = useState(""),
    [reference, setReference] = useState<BoardEntry | null>(null),
    [editReference, setEditReference] = useState(false),
    [board, setBoard] = useState<TavernBoard>("achiever"),
    [expanded, setExpanded] = useState<string | null>(null),
    [replace, setReplace] = useState("");
  const [supportHero, setSupportHero] = useState(jobs[0]);
  const [overwrite, setOverwrite] = useState<{ recordId: string; entry: BoardEntry; revision: number } | null>(null);
  let current: BuildSnapshot | null = null;
  let configError = "";
  try {
    current = snapshotBuild(reconcileBackpack(g));
  } catch (e) {
    configError = (e as Error).message;
  }
  const [month, setMonth] = useState(g.camp!.monthKey);
  const months = [
    ...new Set([
      g.camp!.monthKey,
      ...(g.tavern?.entries ?? []).map((e) => e.monthKey),
    ]),
  ]
    .sort()
    .reverse();
  const records = g.tavern?.records ?? [];
  const activeEntries = (g.tavern?.entries ?? []).filter(e =>
    !e.frozen && e.invalidatedAt === undefined && e.monthKey === g.camp!.monthKey,
  );
  const ranked = tab === "boards" ? leaderboard(g, board, month) : [];
  const detailedEntry = ranked.find(entry => entry.id === expanded);
  const missingNodes = reference && !reference.snapshot.memoryBook ? Object.keys(reference.snapshot.nodes)
    .filter(id => g.camp!.purchasedNodes[id] === undefined) : [];
  async function change(fn: (s: GameState) => GameState, expectedRevision = revision) {
    setError("");
    try {
      await onCommit(fn, expectedRevision);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }
  async function importCode() {
    setError("");
    const entry = findEntry(g, code.trim());
    if (!entry) {
      setError("本地代码不存在或已被覆盖；云端公共代码尚未接入。");
      return;
    }
    try {
      await onCommit(
        (s) => interact(s, entry.id, s.tavern!.ownerId, "import", Date.now()),
        revision,
      );
      setReference(entry);
      setEditReference(false);
      setCode("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const importForm = <form className="tavern-code" onSubmit={event => { event.preventDefault(); void importCode(); }}>
    <input aria-label="阵容代码" placeholder="LOCAL-…" value={code} onChange={event => setCode(event.target.value)} />
    <button type="submit" disabled={busy}>导入只读对比</button>
  </form>;
  return (
    <section className="tavern-panel">
      {["boards","records","compare"].includes(tab) && <details className="tavern-local-note"><summary>榜单范围与成绩验证</summary><p className="local-label">
        本地酒馆原型：榜单与代码仅在此浏览器存档内有效，尚未连接跨玩家服务。所有成绩标记为未经充分验证。采用计数等待药品价值规则，不开启虚假的匹配。
      </p></details>}
      <div className={`camp-tavern-workspace${initialTab ? " camp-single-function" : ""}`}>
      {!initialTab && <nav className="tavern-tabs" aria-label="酒馆事务">
        {[
          ["party", "编队"],
          ["supports", "辅助技能"],
          ["bag", "背包"],
          ["gem", "尘玉"],
          ["compare", "阵容对比"],
          ["records", "魔王记录"],
          ["boards", "排行榜"],
        ].map(([id, label]) => (
          <button
            key={id}
            disabled={busy}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>}
      <div className="camp-tavern-body">
      {(error || configError) && (
        <p role="alert">{error || `配置需要修正：${configError}`}</p>
      )}
      {tab === "party" && (
        <CampPanel
          game={g}
          panel="party"
          view={initialTab === "party" ? "party" : undefined}
          tier={0}
          revision={revision}
          busy={busy}
          onCommit={onCommit}
        />
      )}
      {tab === "gem" && (
        <CampPanel
          game={g}
          panel="gem"
          view={initialTab === "gem" ? "equip" : undefined}
          tier={0}
          revision={revision}
          busy={busy}
          onCommit={onCommit}
        />
      )}
      {tab === "bag" && (
        <BackpackEditor
          game={g}
          busy={busy}
          onTransfer={(id, to) => onCommit(state => transferItem(state, id, to), revision)}
        />
      )}
      {tab === "supports" && <>
        <CampHeroPicker value={supportHero} onSelect={setSupportHero} />
        <div className="camp-character-workspace tavern-support-workspace">
          <CampHeroSheet game={g} hero={supportHero} profile="supports" />
          <CampSupportLoadout game={g} hero={supportHero} busy={busy} key={supportHero}
            onEquip={selection => void change(state => equipSupports(state, supportHero, selection))} />
        </div>
      </>}
      {tab === "compare" && (
        <>
          <div className="tavern-compare" data-has-reference={Boolean(reference)}>
            {reference && <div className="tavern-compare-form">
              {editReference ? importForm : <button type="button" onClick={() => setEditReference(true)}>更换参考阵容</button>}
            </div>}
            <article data-party-role="current">
              <h3>当前阵容</h3>
              {current && <BuildDetails build={current} comparison />}
            </article>
            <article data-party-role="reference">
              <h3>参考阵容 <small>只读</small></h3>
              {reference ? (
                <>
                  <BuildDetails build={reference.snapshot} comparison />
                  <details className="tavern-compare-gap" name="camp-compare-detail"><summary>与当前库存的差异</summary><p>
                    缺少药品：
                    {Object.entries(reference.snapshot.backpack)
                      .filter(([id, n]) => (g.inventory[id] ?? 0) < n)
                      .map(
                        ([id, n]) =>
                          `${itemName(id)}×${n - (g.inventory[id] ?? 0)}`,
                      )
                      .join("；") || "无"}
                  </p>
                  {!reference.snapshot.memoryBook && <p>未拥有的历史旧忆节点：{missingNodes.length} 个</p>}
                  {missingNodes.length > 0 && <ItemPages label="未拥有的旧忆节点" size={1}>
                    {Array.from({ length: Math.ceil(missingNodes.length / 6) }, (_, page) =>
                      <p key={page}>{missingNodes.slice(page * 6, page * 6 + 6).join("、")}</p>,
                    )}
                  </ItemPages>}</details>
                </>
              ) : (
                <div className="tavern-comparison-invite">
                  <img src="/jrpg/assets/items/camp/chronicle.webp" alt="" />
                  <p>导入阵容代码即可比较两队配置。</p>
                  {importForm}
                </div>
              )}
            </article>
          </div>
        </>
      )}
      {tab === "records" && (
        <>
          {overwrite && <section className="tavern-overwrite" aria-label="覆盖榜单确认">
            <img src="/jrpg/assets/head-logos/final-aberration.webp" alt=""/>
            <div>
              <h3>覆盖这条双战胜绩？</h3>
              <p className="tavern-overwrite-record">原战绩 <time dateTime={new Date(overwrite.entry.ended[1]).toISOString()}>{recordTime.format(overwrite.entry.ended[1])}</time></p>
              <p className="tavern-overwrite-warning">覆盖后，原战绩的分享代码与热度将失效。</p>
              <p>所选胜绩会生成新的分享代码。</p>
              <div className="tavern-score-actions">
                <button type="button" disabled={busy} onClick={() => setOverwrite(null)}>取消</button>
                <button type="button" className="primary" disabled={busy} onClick={async () => {
                  const saved = await change(state => uploadRecord(state, overwrite.recordId, crypto.randomUUID(), overwrite.entry.id), overwrite.revision);
                  if (saved) {
                    setOverwrite(null);
                    setReplace("");
                  }
                }}>覆盖并保存</button>
              </div>
            </div>
          </section>}
          <div hidden={Boolean(overwrite)}>
          <div className="tavern-score-toolbar tavern-record-toolbar">
            <div className="tavern-record-opponent">
              <img src="/jrpg/assets/head-logos/final-aberration.webp" alt=""/>
              <div><h3>终刻魔王</h3><p>本月双战胜绩 <b>{records.length} / 4</b></p></div>
            </div>
            {activeEntries.length > 0 && <label className="tavern-score-select">
              覆盖榜单条目
              <select aria-label="覆盖榜单条目" value={replace} onChange={(e) => setReplace(e.target.value)}>
                <option value="">不覆盖</option>
                {activeEntries.filter(e => e.ownerId === g.tavern?.ownerId).map(e => <option key={e.id} value={e.id}>{e.code}</option>)}
              </select>
            </label>}
          </div>
          <ItemPages label="魔王记录" size={2} className="tavern-record-pages">{[...records].reverse().map((r) => {
            const published = activeEntries.some(e => e.recordId === r.id);
            const captain = r.snapshot.teams[0]?.[0];
            return <article className="tavern-score-card tavern-victory-card" data-published={published} key={r.id}>
              <header className="tavern-score-identity">
                {captain && <img src={`/jrpg/assets/head-logos/${captain}.webp`} alt=""/>}
                <div>
                  <h3><time dateTime={new Date(r.ended[1]).toISOString()}>{recordTime.format(r.ended[1])}</time></h3>
                  <small>首战队长 · {jobNames[captain] ?? "—"}</small>
                </div>
                <span className="tavern-record-status">{published ? "已保存到榜单" : "尚未保存到榜单"}</span>
              </header>
              <VictoryStats record={r}/>
              <ol className="tavern-battle-ledger" aria-label="双战用时与轮次">
                {r.rounds.map((rounds,index) => <li key={index}>
                  <span>{index === 0 ? "首战" : "终战"}</span><b>{rounds} 轮</b>
                  <small>{((r.ended[index] - r.started[index]) / 1000).toFixed(1)} 秒</small>
                </li>)}
              </ol>
              <div className="tavern-score-actions">
                {!published && <button
                className="primary"
                disabled={busy}
                onClick={() => {
                  const entry = activeEntries.find(candidate => candidate.id === replace);
                  if (entry) {
                    setOverwrite({ recordId: r.id, entry, revision });
                    return;
                  }
                  if (replace) {
                    setError("原榜单条目已失效，请重新选择。");
                    return;
                  }
                  void change((s) =>
                    uploadRecord(
                      s,
                      r.id,
                      crypto.randomUUID(),
                    ),
                  );
                }}
              >
                保存到本地榜单并生成代码
              </button>}
              </div>
            </article>;
          })}</ItemPages>
          {!records.length && <><p className="tavern-score-empty">完成终刻魔王的两场战斗后，胜绩会记在这里。</p><CampSamples kind="records"/></>}
          </div>
        </>
      )}
      {tab === "boards" && (
        <>
          <div className="tavern-score-toolbar">
          <label className="tavern-score-select">
            月份
            <select value={month} onChange={(e) => { setMonth(e.target.value); setExpanded(null); }}>
              {months.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <nav className="tavern-tabs" aria-label="计分榜">
            {Object.entries(boards).map(([id, label]) => (
              <button
                key={id}
                aria-pressed={board === id}
                onClick={() => { setBoard(id as TavernBoard); setExpanded(null); }}
              >
                {label}
              </button>
            ))}
          </nav>
          {!detailedEntry && board === "social" && (
            <details className="tavern-scoring-note">
              <summary>热度算法</summary>
              <aside className="tavern-scoring-card" aria-label="热度计分规则">
                <dl>
                  <div><dt>查看</dt><dd>×1</dd></div>
                  <div><dt>收藏</dt><dd>×3</dd></div>
                  <div><dt>导入</dt><dd>×6</dd></div>
                  <div><dt>采用</dt><dd>×10</dd></div>
                </dl>
                <p>自己查看、收藏和导入不增热度，历史条目冻结。</p>
              </aside>
            </details>
          )}
          </div>
          {!detailedEntry && ranked.length > 0 && <ItemPages label="榜单名次" size={1} resetKey={`${month}:${board}`}>
            {Array.from({length: Math.ceil(ranked.length / 4)}, (_, index) =>
              <RankingTable key={index} entries={ranked.slice(index * 4, index * 4 + 4)} board={board} busy={busy}
                onInspect={entry => { void change(s => interact(s, entry.id, s.tavern!.ownerId, "view", Date.now()))
                  .then(saved => { if (saved) setExpanded(entry.id); }); }} />
            )}
          </ItemPages>}
          {detailedEntry && <div className="tavern-ranking-detail">
            <article className="tavern-score-card" data-first={detailedEntry.rank===1}>
              <header className="tavern-score-identity">
                <span className="tavern-rank" aria-label={`第 ${detailedEntry.rank} 名`}>#{detailedEntry.rank}</span>
                {detailedEntry.snapshot.teams[0]?.[0] && <img src={`/jrpg/assets/head-logos/${detailedEntry.snapshot.teams[0][0]}.webp`} alt=""/>}
                <div><h3>{boards[board]} · {boardMetric[board]}</h3><small>{detailedEntry.frozen ? "历史冻结 · " : ""}成绩未经充分验证</small></div>
                <button type="button" className="tavern-ranking-back" onClick={() => setExpanded(null)}>返回榜单</button>
              </header>
              <VictoryStats record={detailedEntry} board={board} heat={detailedEntry.heat}/>
              <div className="tavern-score-actions">
                <button type="button"
                  disabled={busy}
                  onClick={() =>
                    void change((s) =>
                      interact(
                        s,
                        detailedEntry.id,
                        s.tavern!.ownerId,
                        "favorite",
                        Date.now(),
                      ),
                    )
                  }
                >
                  收藏 / 取消收藏
                </button>
              </div>
              <details className="tavern-code-details">
                <summary>查看阵容代码</summary>
                <div className="tavern-code-copy">
                  <input className="tavern-readonly-code" aria-label="可复制阵容代码" value={detailedEntry.code} readOnly onFocus={event=>event.currentTarget.select()}/>
                  <button type="button" onClick={() =>
                    void navigator.clipboard.writeText(detailedEntry.code)
                      .catch(() => setError("复制失败。请选中显示的阵容代码后手动复制。"))
                  }>复制代码</button>
                </div>
              </details>
            </article>
            <article className="tavern-score-card tavern-ranked-build">
              <h3>出战阵容</h3>
              <BuildDetails build={detailedEntry.snapshot} />
            </article>
          </div>}
          {!ranked.length && <><p className="tavern-score-empty">本月暂无榜单条目。可从魔王记录保存一条双战胜绩。</p><CampSamples kind="board"/></>}
        </>
      )}
      </div>
      </div>
    </section>
  );
}
import { memoryPages, memoryStats } from "../../game/camp/memoryBook.ts";
