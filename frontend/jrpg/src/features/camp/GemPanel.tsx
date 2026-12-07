import CampSamples from "./CampSamples.tsx";
import { useRef, useState } from "react";
import { heroStats, type GameState } from "../../game/economy.ts";
import { jobNames } from "../../game/camp/catalog.ts";
import {
  gemFamilies,
  gemRecipes,
  gemKey,
  gemName,
  parseGem,
  availableGemSlots,
  equippedGemSelection,
  ownedGemQuantity,
  equipGem,
  combineGem,
  upgradeGem,
  gemEffectsNotice,
  gemReverseDisabledReason,
  type GemFamily,
  type GemTier,
  type GemSlot,
} from "../../game/camp/gems.ts";
import "./tavern.css";
import { CampHeroPicker, CampItemMark } from "./CampArtwork.tsx";
import {ItemPages} from "../PageTurns.tsx";
import "./gem-workbench.css";
type Props = {
  game: GameState;
  busy: boolean;
  revision: number;
  view?: string;
  hidden?: boolean;
  recentProduct?: string;
  onChange: (title: string, change: (g: GameState) => GameState) => void;
  onCommit: (change: (g: GameState) => GameState, revision: number) => Promise<void>;
};
const slotNames: Record<string, string> = {
  helmet: "头盔",
  armor: "盔甲",
  shield: "盾牌",
  accessory1: "饰品Ⅰ",
  accessory2: "饰品Ⅱ",
};
const slotArtwork: Partial<Record<GemSlot, string>> = {
  剑: "/jrpg/assets/action-icons/sword.webp",
  枪: "/jrpg/assets/action-icons/spear.webp",
  弓: "/jrpg/assets/action-icons/bow.webp",
  扇: "/jrpg/assets/action-icons/fan.webp",
  斧: "/jrpg/assets/action-icons/axe.webp",
  杖: "/jrpg/assets/action-icons/staff.webp",
  shield: "/jrpg/assets/action-icons/shield.webp",
};
const stockTiers = [1, 2, 3, 4] as const;
const stockTierLabels = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ"] as const;

function readGemStock(game: GameState) {
  const mounted = equippedGemSelection(game);
  return gemFamilies.flatMap(family => stockTiers.flatMap(rank => {
    const total = ownedGemQuantity(game, family, rank);
    const key = gemKey(family, rank);
    return total ? [{ key, rank, total, mounted: mounted[key] ?? 0 }] : [];
  }));
}

function GemStock({ game }: { game: GameState }) {
  const [filter, setFilter] = useState<GemTier | "all">("all");
  const [inspection, setInspection] = useState("");
  const inventory = readGemStock(game);
  const visible = inventory.filter(entry => filter === "all" || entry.rank === filter);
  const selected = visible.find(entry => entry.key === inspection) ?? visible[0];

  return <section className="gem-stock-room" aria-label="尘玉陈列">
    <nav className="gem-stock-tabs" aria-label="筛选尘玉阶级">
      <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>全部</button>
      {stockTiers.map(rank => <button key={rank} type="button" aria-pressed={filter === rank}
        onClick={() => setFilter(rank)}>{stockTierLabels[rank - 1]} 阶</button>)}
    </nav>
    {inventory.length > 0 ? <div className="gem-stock-workspace" data-single={visible.length === 1}>
      {visible.length !== 1 && <div className="gem-stock-trays">
      {visible.length > 0 ? <ItemPages label="尘玉库存" size={6} resetKey={filter} className="gem-stock-grid">
        {visible.map(entry => <button type="button" key={entry.key} className="gem-stock-card"
          aria-pressed={selected?.key === entry.key} onClick={() => setInspection(entry.key)}>
          <span className="gem-stock-rank">{stockTierLabels[entry.rank - 1]} 阶</span>
          <strong className="gem-stock-count" aria-label={`持有 ${entry.total} 件`}>×{entry.total}</strong>
          <CampItemMark id={entry.key}/>
          <span className="gem-stock-name">{gemName(entry.key)}</span>
        </button>)}
      </ItemPages> : <p className="gem-stock-empty">暂无{filter === "all" ? "" : stockTierLabels[filter - 1] + "阶"}尘玉。</p>}
      </div>}
      {selected && <aside className="gem-stock-inspector" aria-label="所选尘玉" aria-live="polite">
        <div className="forge-tier-mark" data-rank={selected.rank}><CampItemMark id={selected.key}/></div>
        <div className="gem-stock-description">
          <h3>{gemName(selected.key)}</h3>
          <dl>
            <div><dt>持有</dt><dd>{selected.total}</dd></div>
            <div><dt>已镶嵌</dt><dd>{selected.mounted}</dd></div>
            <div><dt>可用</dt><dd>{selected.total - selected.mounted}</dd></div>
          </dl>
          <p>可用尘玉可镶嵌、合成或升阶。</p>
        </div>
      </aside>}
    </div> : <><p>仓库暂无尘玉。</p><CampSamples kind="gems"/></>}
    <p className="gem-stock-note">{gemReverseDisabledReason}</p>
  </section>;
}

function GemSpecimen({ value }: { value?: string }) {
  return value ? <div className="forge-tier-mark" data-rank={parseGem(value).tier}><CampItemMark id={value}/></div>
    : <span className="gem-empty-socket" aria-hidden="true"/>;
}

function GemEquipment({ game, busy, revision, onCommit }: Pick<Props, "game" | "busy" | "revision" | "onCommit">) {
  const [hero, setHero] = useState("warrior");
  const [selectedSlot, setSelectedSlot] = useState<GemSlot>("helmet");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [draft, setDraft] = useState<{ before?: string; after?: string; slot: GemSlot; revision: number } | null>(null);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const settling = useRef(false);
  const available = availableGemSlots(game, hero);
  const shownSlots: GemSlot[] = ["helmet", "armor", ...(heroStats(hero, game).weapons as GemSlot[]),
    "shield", "accessory1", "accessory2"];
  const slot = available.includes(selectedSlot) ? selectedSlot : available[0];
  const equipment = game.camp?.gemEquipment?.[hero] ?? {};
  const equipped = slot ? equipment[slot] : undefined;
  const currentKey = equipped && parseGem(equipped).key;
  const inventory = readGemStock(game);
  const displayed = inventory.filter(entry => !onlyAvailable || entry.total > entry.mounted);

  function preview(after?: string) {
    if (busy || !slot || after === currentKey) return;
    setError("");
    setReceipt("");
    setDraft({ before: equipped, after, slot, revision });
  }

  async function confirm() {
    if (!draft || busy || settling.current) return;
    settling.current = true;
    setError("");
    try {
      const { slot, revision, after } = draft;
      await onCommit(state => equipGem(state, hero, slot, after ?? null), revision);
      setReceipt(`${jobNames[hero]} · ${slotNames[slot] ?? slot}已${after ? `镶嵌${gemName(after)}` : "卸下尘玉"}`);
      setDraft(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setDraft(null);
    } finally { settling.current = false; }
  }

  if (draft) return <section className="workshop-confirm gem-placement-confirm" aria-label="镶嵌确认">
    <header className="gem-placement-heading">
      <img src={`/jrpg/assets/head-logos/${hero}.webp`} alt="" />
      <div><h3>保存尘玉配置</h3><p>{jobNames[hero]} · {slotNames[draft.slot] ?? draft.slot}</p></div>
    </header>
    <div className="workshop-balance gem-placement-preview">
      <div><h4>当前</h4><GemSpecimen value={draft.before}/><b>{draft.before ? gemName(draft.before) : "空槽"}</b></div>
      <span aria-hidden="true">→</span>
      <div className="workshop-confirm-results"><h4>确认后</h4><GemSpecimen value={draft.after}/><b>{draft.after ? gemName(draft.after) : "空槽"}</b></div>
    </div>
    <div className="workshop-confirm-actions">
      <button type="button" disabled={busy} onClick={() => setDraft(null)}>取消</button>
      <button type="button" className="primary" disabled={busy} onClick={() => void confirm()}>确认提交</button>
    </div>
  </section>;

  return <>
    <CampHeroPicker value={hero} onSelect={id => { if (!busy) { setHero(id); setReceipt(""); setError(""); } }}/>
    {error && <p className="gem-feedback" role="alert">{error}</p>}
    <div className="gem-workbench-equipment">
      <aside className="gem-workbench-focus" aria-label="所选角色与部位">
        <div className="gem-equipment-portrait">
          <img src={`/jrpg/assets/portraits/${hero}.webp`} alt="" draggable={false}/>
          <div><h3>{jobNames[hero]}</h3><small>已镶嵌 {Object.keys(equipment).length} / {available.length} 槽</small></div>
        </div>
        <section className="gem-workbench-current" data-has-gem={Boolean(equipped)} aria-label="所选部位与尘玉" aria-live="polite">
          <strong className="gem-slot-focus">{slot ? slotNames[slot] ?? slot : "暂无开放栏位"}</strong>
          <GemSpecimen value={equipped}/>
          <h4>{equipped ? gemName(equipped) : "未镶嵌"}</h4>
          {slot && !equipped && <small>从库存选择一枚尘玉</small>}
          {equipped && <button type="button" disabled={busy} onClick={() => preview()}>卸下尘玉</button>}
          {receipt && <p className="gem-feedback" role="status">{receipt}</p>}
        </section>
      </aside>
      <div className="gem-workbench-body">
        <div className="gem-workbench-slots" role="group" aria-label={`${jobNames[hero]}尘玉装备栏`}>
          {shownSlots.map(part => {
            const unlocked = available.includes(part);
            const key = equipment[part];
            return <button type="button" key={part} disabled={!unlocked || busy} data-locked={!unlocked}
              aria-pressed={slot === part} data-mounted={Boolean(key)} onClick={() => { setReceipt(""); setSelectedSlot(part); }}>
              {slotArtwork[part] && <img className="gem-part-art" src={slotArtwork[part]} alt="" />}
              <span>{slotNames[part] ?? part}</span>
              <small>{unlocked ? (key ? gemName(key) : "空槽") : "当前装备不可用"}</small>
            </button>;
          })}
        </div>
        <div className="gem-workbench-inventory-heading">
          <h4>尘玉库存 <small>{displayed.length} 种</small></h4>
          <button type="button" aria-pressed={onlyAvailable}
            onClick={() => setOnlyAvailable(value => !value)}>仅看可镶嵌</button>
        </div>
        {displayed.length > 0 ? <ItemPages label="可镶嵌尘玉" size={6}
          resetKey={`${hero}:${slot ?? "locked"}:${onlyAvailable}`} className="gem-workbench-tiles">
          {displayed.map(entry => {
            const current = currentKey === entry.key;
            const free = entry.total - entry.mounted;
            const state = current ? "当前部位已镶嵌" : free ? "预览镶嵌" : "已全部镶嵌";
            return <button type="button" key={entry.key} className="gem-workbench-tile"
              disabled={!free || !slot || busy || current} aria-pressed={current} data-available={free > 0}
              aria-label={`${gemName(entry.key)}，可用 ${free}，库存 ${entry.total}，${state}`}
              onClick={() => preview(entry.key)}>
              <CampItemMark id={entry.key}/>
              <span><b>{gemName(entry.key)}</b><small>{state}</small></span>
              <span className="gem-available-count">{free}<small>可用</small></span>
            </button>;
          })}
        </ItemPages> : inventory.length ? <p className="gem-workbench-empty">暂无可镶嵌的尘玉。</p> : <CampSamples kind="gems"/>}
      </div>
    </div>
    <footer className="gem-equipment-foot">
      <p>{gemEffectsNotice}</p>
    </footer>
  </>;
}

export default function GemPanel({ game: g, busy, revision, onChange, onCommit, view, hidden, recentProduct }: Props) {
  const [tier, setTier] = useState<GemTier>(1),
    [family, setFamily] = useState<GemFamily>("火灼玉"),
    [count, setCount] = useState(1);
  const [localPage, setPage] = useState<"equip"|"forge"|"upgrade"|"inventory">("equip");
  const page = view === "equip" || view === "forge" || view === "upgrade" || view === "inventory" ? view : localPage;
  const equippedCounts = page === "upgrade" || page === "forge" ? equippedGemSelection(g) : {};
  const freeQuantity = (gemFamily: GemFamily) =>
    ownedGemQuantity(g, gemFamily, tier) - (equippedCounts[gemKey(gemFamily, tier)] ?? 0);
  const upgradeStock = page === "upgrade" || (!view && page === "forge") ? freeQuantity(family) : 0;
  const canCraft = Number.isSafeInteger(count) && count > 0;
  const formulas = page === "forge" ? gemRecipes.map(recipe => {
    const ingredients = recipe.inputs.map(input => ({ input, available: freeQuantity(input) }));
    return { ...recipe, ingredients, ready: canCraft && ingredients.every(({ available }) => available >= count) };
  }) : [];
  return (
    <section className="camp-gem-workbench gem-workbench" data-gem-view={page} hidden={hidden}>
      {!view && <nav className="camp-tabs" aria-label="尘玉工作台">
        {([["equip","装备镶嵌"],["forge","炼成与升阶"],["inventory","尘玉库存"]] as const).map(([id,label])=>
          <button type="button" key={id} aria-pressed={page===id} onClick={()=>setPage(id)}>{label}</button>)}
      </nav>}
      {page === "equip" && <GemEquipment game={g} busy={busy} revision={revision} onCommit={onCommit}/>}
      {(page==="forge" || page==="upgrade")&&<>
      <header className="forge-bench-heading">
        <div><h3>{page === "upgrade" ? "三合一升阶" : "同阶尘玉合成"}</h3>
          <p>{page === "upgrade" ? "三枚同族同阶的尘玉升为一枚高一阶尘玉。" : "按配方将不同家族的尘玉合为同阶新尘玉。"}</p>
        </div><small>已装备的尘玉不计入可用数量。</small>
      </header>
      <div className="camp-craft-tools">{(!view || page === "upgrade") && <label>
        升阶家族{" "}
        <select
          value={family}
          onChange={(e) => setFamily(e.target.value as GemFamily)}
        >
          {gemFamilies.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>}<label>
        阶级{" "}
        <select
          aria-label="炼玉阶级"
          value={tier}
          onChange={(e) => setTier(Number(e.target.value) as GemTier)}
        >
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ"][n - 1]}
            </option>
          ))}
        </select>
      </label>
      <label>
        数量{" "}
        <input
          aria-label="炼玉数量"
          type="number"
          min="1"
          step="1"
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
        />
      </label>
      {page === "forge" && <span className="forge-ready-count">可合成 <strong>{formulas.filter(recipe => recipe.ready).length} / {formulas.length}</strong></span>}
      </div>
      {page !== "upgrade" && <ItemPages label="炼玉配方" size={3} className="camp-gem-recipes">
      {formulas.map((r) => {
        const { ingredients, ready } = r;
        const outputKey = gemKey(r.output, tier);
        const outputName = gemName(outputKey);
        return <article className="camp-row gem-recipe" key={r.output} data-ready={ready} data-completed={recentProduct === outputKey}>
          <div className="gem-recipe-output">
            <CampItemMark id={r.output}/>
            <div><h3>{outputName}</h3><small>产出 ×{canCraft ? count : "—"}</small></div>
          </div>
          <div className="forge-equation">
            {ingredients.map(({ input, available }) => (
              <div key={input} className="gem-recipe-ingredient" data-shortage={canCraft && available < count}>
                <CampItemMark id={input}/>
                <b>{gemName(gemKey(input, tier))}</b>
                <small>可用 {available} / 需 {canCraft ? count : "—"}</small>
              </div>
            ))}
          </div>
          <div className="workshop-card-action">
          <span data-ready={ready}>{ready ? "材料齐备" : canCraft ? "材料不足" : "份数须为正整数"}</span>
          <button
            type="button" disabled={busy || !ready}
            aria-label={`预览合成${outputName}`}
            onClick={() =>
              onChange(`合成${r.output}×${count}`, (s) =>
                combineGem(s, r.output, tier, count),
              )
            }
          >
            预览合成
          </button>
          </div>
        </article>;
      })}
      </ItemPages>}
      {(!view || page === "upgrade") && <div className="forge-bench-upgrade" data-max-rank={tier === 4}>
      <div className="forge-upgrade-specimen">
        <small>{tier === 4 ? "当前阶级" : "升阶用料"}</small>
        <div className="forge-tier-mark" data-rank={tier}><CampItemMark id={family}/></div>
        <strong>{gemName(gemKey(family, tier))}</strong>
        {tier === 4 ? <span>已达最高阶</span> : <span data-shortage={canCraft && upgradeStock < 3 * count}>
          可用 {upgradeStock} 件 · 需要 {canCraft ? 3 * count : "—"} 件
        </span>}
      </div>
      {tier < 4 && <>
        <span className="forge-bench-direction">3 → 1</span>
        <div className="forge-upgrade-specimen forge-result" data-completed={recentProduct === gemKey(family, (tier + 1) as GemTier)}>
          <small>升阶产物</small>
          <div className="forge-tier-mark" data-rank={tier + 1}><CampItemMark id={family}/></div>
          <strong>{gemName(gemKey(family, (tier + 1) as GemTier))}</strong>
          <span>产出 {canCraft ? count : "—"} 件</span>
        </div>
      </>}
      <div className="workshop-card-action">
      <span data-ready={tier < 4 && canCraft && upgradeStock >= 3 * count}>
        {tier === 4 ? "已达最高阶" : !canCraft ? "份数须为正整数" : upgradeStock < 3 * count ? "材料不足" : "材料齐备"}
      </span>
      <button type="button"
        disabled={busy || tier === 4 || !canCraft || upgradeStock < 3 * count}
        onClick={() =>
          onChange("尘玉升阶", (s) =>
            upgradeGem(s, gemKey(family, tier), count),
          )
        }
      >
        预览三合一升阶
      </button>
      </div>
      </div>}
      </>}
      {page === "inventory" && <GemStock game={g} />}
    </section>
  );
}
