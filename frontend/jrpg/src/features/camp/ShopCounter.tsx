import { medicines, type GameState } from "../../game/economy.ts";
import { products } from "../../game/camp/catalog.ts";
import { warehouseQuantity } from "../../game/camp/backpack.ts";
import { ItemPages } from "../PageTurns.tsx";
import { CampItemMark } from "./CampArtwork.tsx";
import "./shop-counter.css";

export type ShopCounterProps = {
  game: GameState;
  layer: number;
  busy: boolean;
  draft: { id: string; quantity: string };
  onDraft: (draft: { id: string; quantity: string }) => void;
  onCheckout: (order: ShopOrder) => void;
};

export type ShopOrder = { id: string; quantity: number };
const format = (value: number) => value.toLocaleString("zh-CN");

/** A local shopping draft. Only the parent may preview and commit a purchase. */
export default function ShopCounter({ game, layer, busy, draft, onDraft, onCheckout }: ShopCounterProps) {
  const stock = products.filter((product) => product.tier === layer);
  const selected = stock.find((product) => product.id === draft.id) ?? stock[0];
  const quantityText = draft.id === selected?.id ? draft.quantity : "1";
  const quantity = Number(quantityText);
  const certificateRemaining = selected?.job
    ? Math.max(0, 7 - (game.camp?.certificatePurchases[selected.job] ?? 0))
    : undefined;
  const validQuantity = Number.isSafeInteger(quantity) && quantity > 0;
  const cost = selected ? selected.price * quantity : 0;
  const safeCost = validQuantity && Number.isSafeInteger(cost);
  const available = selected ? Math.min(
    Math.floor(game.coins / selected.price),
    Number.MAX_SAFE_INTEGER - (game.inventory[selected.id] ?? 0),
    certificateRemaining ?? Infinity,
  ) : 0;
  const requirement = !validQuantity ? "请输入正整数数量" :
    certificateRemaining !== undefined && quantity > certificateRemaining ? "超过本周目剩余供应" :
    !safeCost || quantity > available ? (cost > game.coins ? "持有古币不足" : "超出可入库数量") : "";
  function setQuantity(value: string) {
    if (selected) onDraft({ id: selected.id, quantity: value });
  }

  return (
    <section className="shop-counter" aria-label="商店柜台" aria-busy={busy}>
      <div className="shop-counter-balance">
        <span>持有古币 <b>{format(game.coins)}</b></span>
      </div>

      <div className="shop-counter-display">
        <nav className="shop-counter-shelf" aria-label="选择商品">
          <ItemPages label="货架" size={4} resetKey={layer} className="shop-counter-products">
            {stock.map((product) => (
              <button type="button" className="shop-counter-product" key={product.id}
                aria-pressed={selected?.id === product.id} disabled={busy}
                onClick={() => onDraft({ id: product.id, quantity: "1" })}>
                <CampItemMark id={product.id} />
                <span className="shop-counter-product-copy">
                  <span className="shop-counter-product-name">{product.name}</span>
                  <span className="shop-counter-product-description" title={product.description}>{product.description}</span>
                </span>
                <span className="shop-counter-product-price">{format(product.price)}<small> 古币</small></span>
              </button>
            ))}
          </ItemPages>
        </nav>

        {selected ? <article className="shop-counter-detail" aria-label={`${selected.name}商品详情`}>
          <div className="shop-counter-showpiece"><CampItemMark id={selected.id} /></div>
          <div className="shop-counter-intro" aria-live="polite">
            <span className="shop-counter-kind">{medicines.some((medicine) => medicine.id === selected.id) ? "战斗物品" : "成长物品"}</span>
            <h3>{selected.name}</h3>
            <p className="shop-counter-description">{selected.description}</p>
          </div>
          <div className="shop-counter-facts">
            <span>单价 <b>{format(selected.price)}</b> 古币</span>
            <span>仓库库存 <b>{format(warehouseQuantity(game, selected.id))}</b></span>
            {certificateRemaining !== undefined && <span className="shop-counter-limit">本周目剩余供应 <b>{certificateRemaining}</b> 张</span>}
          </div>
          <div className="shop-counter-order">
            <div className="shop-order-line">
              <span>购买数量</span>
              <div className="shop-counter-stepper" role="group" aria-label={`${selected.name}购买数量调整`}>
              <button type="button" aria-label={`减少${selected.name}购买数量`} disabled={busy || !validQuantity || quantity <= 1}
                onClick={() => setQuantity(String(quantity - 1))}>−</button>
              <input type="number" min={1} step={1} max={available}
                aria-label={`${selected.name}购买数量`} aria-invalid={Boolean(requirement)}
                value={quantityText} disabled={busy} onChange={(event) => setQuantity(event.target.value)} />
              <button type="button" aria-label={`增加${selected.name}购买数量`}
                disabled={busy || !validQuantity || quantity >= available}
                onClick={() => setQuantity(String(quantity + 1))}>＋</button>
              </div>
              <div className="shop-order-price"><span>应付</span> <strong>{safeCost ? format(cost) : "—"}</strong> 古币</div>
            </div>
            <button type="button" className="shop-counter-add" disabled={busy || Boolean(requirement)}
              onClick={() => onCheckout({ id: selected.id, quantity })}>确认</button>
            {requirement && <p className="shop-order-warning" role="status">{requirement}</p>}
          </div>
        </article> : <p className="shop-counter-empty">此货架暂无商品。</p>}
      </div>


    </section>
  );
}

export function ShopPurchaseConfirmation({ order, balance, busy, onBuy, onCancel }: {
  order: ShopOrder;
  balance: number;
  busy: boolean;
  onBuy: () => void;
  onCancel: () => void;
}) {
  const product = products.find(item => item.id === order.id);
  if (!product) return null;
  const cost = product.price * order.quantity;
  return <section className="shop-receipt" aria-label="购买确认">
    <h3>购买确认</h3>
    <div className="shop-receipt-product">
      <div className="shop-receipt-copy">
        <h4>{product.name}</h4><p>{product.description}</p>
        <small>单价 {format(product.price)} 古币 · 购买 {order.quantity} 件</small>
      </div>
      <CampItemMark id={product.id}/>
    </div>
    <dl className="shop-receipt-values">
      <div><dt>应付</dt><dd>{format(cost)} 古币</dd></div>
      <div><dt>购买后余额</dt><dd>{format(balance - cost)} 古币</dd></div>
    </dl>
    <div className="shop-receipt-actions">
      <button type="button" disabled={busy} onClick={onCancel}>取消</button>
      <button type="button" className="primary" disabled={busy} onClick={onBuy}>购买</button>
    </div>
  </section>;
}
