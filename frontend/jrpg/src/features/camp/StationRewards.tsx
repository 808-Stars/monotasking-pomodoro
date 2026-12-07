import CampSamples from "./CampSamples.tsx";
import { useRef, useState } from "react";
import { dungeonOrder, dungeons } from "../../game/dungeons.ts";
import {
  lootBoxes, openLootBoxes, previewRefinement, refineRewards, resourceNames,
  rewardById, rewards, type GameState,
} from "../../game/economy.ts";
import { warehouseQuantity } from "../../game/camp/storage.ts";
import { gemName } from "../../game/camp/gems.ts";
import { ItemPages } from "../PageTurns.tsx";
import { LootBoxMark, WarehouseItem, WarehouseItemIcon, rewardItemDescription } from "./WarehouseItem.tsx";
import "./station-rewards.css";

type Props = {
  game: GameState;
  revision: number;
  busy: boolean;
  onCommit: (change: (game: GameState) => GameState, revision: number) => Promise<void>;
};

export function StationLootBoxes({ game, revision, busy, onCommit }: Props) {
  const [selection, setSelection] = useState<string | null>(null);
  const [amount, setAmount] = useState("1");
  const [result, setResult] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState("");
  const opening = useRef(false);
  const boxes = lootBoxes.filter(box => warehouseQuantity(game, box.id) > 0);
  const selectedBox = boxes.find(box => box.id === selection);
  const owned = selectedBox ? warehouseQuantity(game, selectedBox.id) : 0;
  const count = Number(amount);
  const validCount = Number.isSafeInteger(count) && count >= 1 && count <= owned;

  async function open() {
    if (busy || opening.current || !selectedBox || !validCount) return;
    opening.current = true;
    setError("");
    let opened: string[] = [];
    try {
      await onCommit(input => {
        const next = openLootBoxes(input, selectedBox.id, count);
        opened = next.rewards;
        return next.game;
      }, revision);
      const grouped: Record<string, number> = {};
      for (const item of opened) grouped[item] = (grouped[item] ?? 0) + 1;
      setResult(grouped);
      setSelection(null);
      setAmount("1");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      opening.current = false;
    }
  }

  return <section className="camp-panel station-rewards" aria-label="驿站开箱">
    <div className="station-reward-workbench">
      <section className="station-warehouse" aria-label="仓库战利品箱">
        <h3>仓库 · 战利品箱</h3>
        {boxes.length ? <ItemPages label="战利品箱" size={6} className="storage-grid station-warehouse-grid">
          {boxes.map(box => <WarehouseItem key={box.id} id={box.id} name={dungeons[box.door].name}
            aria-label={box.name} quantity={warehouseQuantity(game, box.id)}
            note={box.difficulty === "advanced" ? "进阶" : "普通"} disabled={busy}
            aria-pressed={selectedBox?.id === box.id} title={rewardItemDescription(box.id)}
            onClick={() => {
              if (selection === box.id) return;
              setSelection(box.id);
              setAmount("1");
              setError("");
              setResult(null);
            }}/>)}
        </ItemPages> : <><p>扫荡副本可获得战利品箱。</p><CampSamples kind="boxes"/></>}
      </section>
      <section className="station-machine station-opening" aria-label="开箱处" data-state={result ? "receipt" : selectedBox ? "selected" : "idle"}>
        {selectedBox ? <form className="station-opening-form" onSubmit={event => {
          event.preventDefault();
          void open();
        }}>
          <LootBoxMark box={selectedBox} large />
          <h3>{selectedBox.name}</h3>
          <label className="station-box-amount">
            开箱数量
            <input aria-label="开箱数量" type="number" min={1} max={owned} step={1} disabled={busy}
              value={amount} aria-invalid={!validCount} onChange={event => setAmount(event.target.value)}/>
            <span>库存 {owned} 箱</span>
          </label>
          <button className="primary" type="submit" disabled={busy || !validCount}>
            {validCount ? `开启 ${count} 箱` : "开启"}
          </button>
        </form> : result ? <div className="station-reward-receipt" data-count={Object.keys(result).length}>
          <div className="receipt-heading" role="status">
            <img src="/jrpg/assets/items/camp/opening-bench.webp" alt="" />
            <div>
              <h3>开箱所得 · 已入库</h3>
              <small>共 {Object.keys(result).length} 种 · {Object.values(result).reduce((total, quantity) => total + quantity, 0)} 件</small>
            </div>
          </div>
          <ItemPages label="开箱所得" size={5} className="station-open-results">
            {Object.entries(result).map(([id, quantity]) => <article key={id}>
              <WarehouseItemIcon id={id} /><span>{rewardById(id)?.name}</span><b className="receipt-quantity">×{quantity}</b>
            </article>)}
          </ItemPages>
        </div> : <>
          <img className="opening-bench" src="/jrpg/assets/items/camp/sealed-coffer.webp" alt="" />
          <h3>开箱处</h3>
          <p>{boxes.length ? "从左侧选择战利品箱" : "仓库暂无战利品箱"}</p>
        </>}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  </section>;
}

export function StationRefinery({ game, revision, busy, onCommit }: Props) {
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [receipt, setReceipt] = useState<{ totals: ReturnType<typeof previewRefinement>; gems: { name: string; count: number }[] } | null>(null);
  const [error, setError] = useState("");
  const available = rewards.filter(reward => warehouseQuantity(game, reward.id) > 0);
  const selected: Record<string, number> = Object.fromEntries(Object.entries(selection).flatMap(([id, count]) => {
    const remaining = Math.min(count, warehouseQuantity(game, id));
    return remaining > 0 ? [[id, remaining] as const] : [];
  }));
  const selectedCount = Object.values(selected).reduce((sum, count) => sum + count, 0);
  const totals = receipt?.totals ?? previewRefinement(game, selected);
  const outputs = dungeonOrder.filter(resource => totals[resource] > 0);

  function adjust(id: string, difference: number) {
    setReceipt(null);
    setError("");
    const owned = warehouseQuantity(game, id);
    setSelection(prior => {
      const previous = Math.min(owned, prior[id] ?? 0);
      return { ...prior, [id]: Math.max(0, Math.min(owned, previous + difference)) };
    });
  }

  async function refine() {
    setError("");
    let settledReceipt: typeof receipt = null;
    try {
      await onCommit(input => {
        const { game: next, totals: settled } = refineRewards(input, selected);
        const gems = Object.entries(next.gems).flatMap(([name, count]) => {
          const added = count - (input.gems[name] ?? 0);
          return added > 0 ? [{ name, count: added }] : [];
        });
        settledReceipt = { totals: settled, gems };
        return next;
      }, revision);
      setSelection({});
      setReceipt(settledReceipt);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  return <section className="camp-panel station-rewards" aria-label="驿站提炼机">
    <div className="station-reward-workbench">
      <section className="station-warehouse">
        <h3>仓库 · 奖励物品</h3>
        <p>点击物品，每次选取一件。</p>
        {available.length ? <ItemPages label="仓库奖励物品" size={8} className="storage-grid station-warehouse-grid">
          {available.map(reward => {
            const quantity = warehouseQuantity(game, reward.id);
            const count = selected[reward.id] ?? 0;
            return <WarehouseItem key={reward.id} id={reward.id} name={reward.name} quantity={quantity}
              note={count ? `已选 ${count}` : `${resourceNames[reward.resource]} · ${reward.rarity}`}
              aria-pressed={count > 0} disabled={busy || count === quantity} title={rewardItemDescription(reward.id)}
              onClick={() => adjust(reward.id, 1)} />;
          })}
        </ItemPages> : <><p>开箱所得可在这里提炼。</p><CampSamples kind="rewards"/></>}
      </section>
      <section className="station-machine refinery-machine" aria-label="提炼清单" data-state={receipt ? "complete" : selectedCount ? "ready" : "idle"}>
        <header className="refinery-machine-heading">
          <div><h3>{receipt ? "提炼完成" : selectedCount ? "提炼清单" : "提炼机"}</h3>
            <p>{receipt ? "所得已入库" : selectedCount ? `已选 ${selectedCount} 件奖励物品` : "从左侧选择可提炼的奖励物品。"}</p>
          </div>
          <img className="refinery-art" src="/jrpg/assets/items/camp/refiner.webp" alt=""/>
        </header>
        {selectedCount > 0 && <ItemPages label="已选奖励物品" size={4} className="station-selection">
          {Object.entries(selected).map(([id, count]) => <div key={id}>
            <span className="refinery-input"><WarehouseItemIcon id={id}/>{rewardById(id)?.name} <b>×{count}</b></span>
            <button type="button" disabled={busy} aria-label={`移回一件${rewardById(id)?.name}`} onClick={() => adjust(id, -1)}>−</button>
          </div>)}
        </ItemPages>}
        {outputs.length > 0 && <section className="refinery-output" aria-live="polite">
          <h4>{receipt ? "实际产出" : "预计产出"}</h4>
          <dl className="station-yields">
            {outputs.map(resource => <div key={resource} data-producing="true">
              <dt><WarehouseItemIcon id={resource+"-N"}/>{resource === "jp" ? "残响（每人）" : resourceNames[resource]}</dt>
              <dd>+{totals[resource].toLocaleString("zh-CN")}</dd>
            </div>)}
          </dl>
          {!!receipt?.gems.length && <ItemPages label="所得尘玉" size={4} className="refinery-gems">
            {receipt.gems.map(({ name, count }) => <span key={name}><WarehouseItemIcon id={name}/>{gemName(name)} ×{count}</span>)}
          </ItemPages>}
        </section>}
        {!receipt && selectedCount > 0 && <button type="button" className="primary" disabled={busy} onClick={() => void refine()}>确认提炼</button>}
      </section>
    </div>
    {error && <p role="alert">{error}</p>}
  </section>;
}
