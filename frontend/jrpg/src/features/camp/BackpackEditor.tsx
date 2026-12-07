import { useLayoutEffect, useRef, useState } from "react";
import { isRewardInventoryItem, lootBoxById, rewardById, type GameState } from "../../game/economy.ts";
import { dungeons } from "../../game/dungeons.ts";
import { battleBackpack, warehouseQuantity } from "../../game/camp/backpack.ts";
import { battleMedicines, medicineEffects } from "../../game/camp/medicineEffects.ts";
import { products, itemName } from "../../game/camp/catalog.ts";
import { WarehouseItem, WarehouseItemIcon, rewardItemDescription } from "./WarehouseItem.tsx";
import { ItemPages } from "../PageTurns.tsx";
import CampSamples from "./CampSamples.tsx";
import "./tavern.css";

type Side = "bag" | "warehouse";
const sideNames: Record<Side, string> = { bag: "背包", warehouse: "仓库" };
const moveTo: Record<Side, Side> = { bag: "warehouse", warehouse: "bag" };
const moveLabel: Record<Side, string> = { bag: "点击存回仓库 1 件", warehouse: "点击放入背包 1 件" };
const packLimit = 20;
const itemLimit = 5;

function label(id: string) {
  return battleMedicines.find(item => item.id === id)?.name ?? rewardById(id)?.name ?? lootBoxById(id)?.name ?? itemName(id);
}

function description(id: string) {
  return battleMedicines.find(item => item.id === id)?.description ?? products.find(item => item.id === id)?.description ??
    rewardItemDescription(id) ?? "仓库物品，在营地对应功能中使用。";
}

export default function BackpackEditor({ game, busy, onTransfer }: {
  game: GameState; busy: boolean; onTransfer: (id: string, to: Side) => Promise<void>;
}) {
  const bag = battleBackpack(game);
  const bagIds = Object.keys(bag);
  const total = Object.values(bag).reduce((sum, amount) => sum + amount, 0);
  const [category, setCategory] = useState<"general" | "rewards">("general");
  const warehouseIds = Object.keys(game.inventory).filter(id =>
    warehouseQuantity(game, id) > 0 && isRewardInventoryItem(id) === (category === "rewards"));
  const [inspected, setInspected] = useState<{ id: string; side: Side } | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const moving = useRef(false);
  const inspector = useRef<HTMLDivElement>(null);
  const inputFocus = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    if (!inputFocus.current) return;
    if (!inputFocus.current.isConnected) inspector.current?.focus({ preventScroll: true });
    inputFocus.current = null;
  }, [game]);

  const id = inspected?.id ?? (category === "rewards" ? warehouseIds[0] : bagIds[0] ?? warehouseIds[0]);
  const hasInBag = id ? (bag[id] ?? 0) > 0 : false;
  const hasInWarehouse = id ? warehouseQuantity(game, id) > 0 : false;
  const source = inspected?.side === "warehouse" && hasInWarehouse ? "warehouse" : hasInBag ? "bag" : "warehouse";
  const inspectionReason = id ? transferHint(id, source) : "";

  function transferHint(item: string, side: Side) {
    if (!Object.hasOwn(medicineEffects, item)) {
      if (lootBoxById(item)) return "在驿站开箱";
      if (rewardById(item)) return "在驿站提炼";
      return "成长物品 · 不可携带";
    }
    if (side === "bag") return bag[item] ? "" : "背包中已无该物品";
    if (warehouseQuantity(game, item) === 0) return "仓库中已无该物品";
    if (total >= packLimit) return "背包已满";
    return (bag[item] ?? 0) >= itemLimit ? `该药品已携带 ${itemLimit} 件` : "";
  }

  async function transfer(item: string, side: Side, button: HTMLButtonElement) {
    if (busy || moving.current || transferHint(item, side)) return;
    moving.current = true;
    setFeedback(null);
    const to = moveTo[side];
    inputFocus.current = button.ownerDocument.activeElement === button ? button : null;
    try {
      await onTransfer(item, to);
      setFeedback({ text: `${label(item)} ×1 已${to === "bag" ? "装入背包" : "存回仓库"}` });
    } catch (cause) {
      inputFocus.current = null;
      setFeedback({ text: cause instanceof Error ? cause.message : String(cause), error: true });
    } finally {
      moving.current = false;
    }
  }

  function cell(item: string, side: Side) {
    const combat = Object.hasOwn(medicineEffects, item);
    const reason = transferHint(item, side);
    const quantity = side === "bag" ? bag[item] : warehouseQuantity(game, item);
    const box = lootBoxById(item);
    const name = label(item);
    const note = combat ? (item.endsWith("-concentrated") ? "浓缩药品" : "战斗物品")
      : box ? (box.difficulty === "advanced" ? "进阶战利品箱" : "普通战利品箱")
      : rewardById(item) ? "提炼奖励" : "不可携带";
    const inspect = () => setInspected({ id: item, side });
    return <WarehouseItem key={item} id={item} name={box ? dungeons[box.door].name : name} quantity={quantity} note={note}
      aria-label={box ? `${name} · ${quantity} 件` : undefined}
      disabled={busy} aria-disabled={Boolean(reason)} data-inspected={id === item && source === side}
      data-transfer={reason ? "blocked" : moveTo[side]}
      title={`${name}\n${description(item)}\n背包 ${bag[item] ?? 0} · 仓库 ${warehouseQuantity(game, item)}\n${reason || moveLabel[side]}`}
      onMouseEnter={inspect} onFocus={inspect}
      onClick={event => { inspect(); void transfer(item, side, event.currentTarget); }}/>;
  }

  return <section className="storage-editor" data-warehouse-category={category}>
    <div className="storage-columns">
      <section aria-label="背包" data-storage-side="bag" data-compact={bagIds.length > 0 && bagIds.length <= 5}>
        <div className="storage-heading">
          <div className="storage-tray-title"><h3>背包</h3><small>带入下一场战斗</small></div>
          <div className="storage-capacity" data-full={total === packLimit}>
            <meter min={0} max={packLimit} value={total} aria-label="背包容量"/>
            <span>{total} / {packLimit} 件</span>
          </div>
        </div>
        {bagIds.length > 0 ? <ItemPages label="背包物品" size={5} roomySize={10} className="storage-grid">
          {bagIds.map(item => cell(item, "bag"))}
          {Array.from({ length: (5 - bagIds.length % 5) % 5 }, (_, index) =>
            <span className="storage-empty" aria-hidden="true" key={index}/>)}
        </ItemPages> : <p className="storage-tray-empty">背包为空。从仓库点选一件战斗物品即可装入。</p>}
        {bagIds.length > 0 && bagIds.length <= 5 && <p className="storage-bag-stock">
          剩余容量 <strong>{packLimit - total}</strong> 件
        </p>}
      </section>
      <section aria-label="仓库" data-storage-side="warehouse">
        <div className="storage-heading">
          <h3>仓库</h3>
          <div className="warehouse-categories" role="group" aria-label="仓库分类">
            <button type="button" aria-pressed={category === "general"} onClick={() => { setCategory("general"); setInspected(null); }}>一般物品</button>
            <button type="button" aria-pressed={category === "rewards"} onClick={() => { setCategory("rewards"); setInspected(null); }}>奖励物品</button>
          </div>
        </div>
        {warehouseIds.length > 0 ? <ItemPages label={category === "rewards" ? "仓库奖励物品" : "仓库物品"}
          size={5} roomySize={10} className="storage-grid" resetKey={category}>
          {warehouseIds.map(item => cell(item, "warehouse"))}
        </ItemPages> : <CampSamples kind={category === "rewards" ? "rewards" : "stock"}/>}
      </section>
    </div>
    <div className="storage-inspect" ref={inspector} tabIndex={-1} aria-label="物品检视" aria-live="polite" data-source={source}>
      {id ? <>
        <WarehouseItemIcon id={id}/>
        <div className="storage-item-details"><b>{label(id)}</b><p>{description(id)}</p>
          <small className="storage-transfer-note" data-restricted={Boolean(inspectionReason)}>{inspectionReason || moveLabel[source]}</small>
        </div>
        <dl className="storage-inspect-counts" data-direction={isRewardInventoryItem(id) ? undefined : inspectionReason ? "·" : source === "bag" ? "→" : "←"}>
          {isRewardInventoryItem(id) ? <div><dt>仓库</dt><dd>{warehouseQuantity(game, id)}</dd></div> : <>
            <div data-source={source === "bag"}><dt>背包</dt><dd>{bag[id] ?? 0}</dd></div>
            <div data-source={source === "warehouse"}><dt>仓库</dt><dd>{warehouseQuantity(game, id)}</dd></div>
          </>}
        </dl>
      </> : <p>{category === "rewards" ? "开箱与提炼在驿站办理。" : "可在商店购买药品，或在药坊调和。"}</p>}
    </div>
    <div className="storage-foot">
      <p>背包最多携带 {packLimit} 件，同种最多 {itemLimit} 件。</p>
      {feedback && <p className="storage-feedback" role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
    </div>
  </section>;
}
