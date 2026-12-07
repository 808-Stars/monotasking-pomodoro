import { confirmedById } from "../../game/confirmedSkills.ts";
import CampSupportLoadout from "./CampSupportLoadout.tsx";
import CampSignature from "./CampSignature.tsx";
import CampExRegistry from "./CampExRegistry.tsx";
import CampSubjobRegistry from "./CampSubjobRegistry.tsx";
import { useEffect, useState } from "react";
import {
  grantStamina,
  type GameState,
} from "../../game/economy.ts";
import { jobNames, itemName } from "../../game/camp/catalog.ts";
import { checkout,hasShopAccess,shopSpending } from "../../game/camp/shop.ts";
import { recipes } from "../../game/camp/medicine.ts";
import {
  jobSkills,
  learnedIds,
  learningCost,
  learnSkill,
  refundSkill,
  previewSkillRefund,
  setParty,
  equipSupports,
} from "../../game/camp/jobs.ts";
import {
  claimAvailability,
  claimReward,
  logicalDate,

} from "../../game/camp/claims.ts";
import "./camp.css";
import MemoryBook from "./MemoryBook.tsx";
import GemPanel from "./GemPanel.tsx";
import ApothecaryWorkbench, { type RecipeFilters } from "./ApothecaryWorkbench.tsx";
import { WorkshopConfirmation, WorkshopSummary, type WorkshopChange } from "./WorkshopConfirmation.tsx";
import { gemFamilies, gemKey, gemName, ownedGemQuantity } from "../../game/camp/gems.ts";
import BackpackEditor from "./BackpackEditor.tsx";
import {ItemPages} from "../PageTurns.tsx";
import { CampHeroPicker, CampHeroSheet } from "./CampArtwork.tsx";
import PartyFormation from "./PartyFormation.tsx";
import ShopCounter, { ShopPurchaseConfirmation, type ShopOrder } from "./ShopCounter.tsx";
import SkillBoostGuide from "./SkillBoostGuide.tsx";
import { transferItem, warehouseQuantity } from "../../game/camp/backpack.ts";
import { skillBook } from "../../game/battle.ts";
type Props = {
  game: GameState;
  panel: string;
  view?: string;
  tier: number;
  revision: number;
  busy: boolean;
  onCommit: (
    change: (g: GameState) => GameState,
    revision: number,
  ) => Promise<void>;
};
type ConfirmationArtwork = { src: string; name: string; changed?: boolean };

function confirmationArtwork(panel: string, view: string | undefined, before: GameState, after: GameState, hero: string): ConfirmationArtwork[] {
  if (panel === "stamina") return [{ src: "/jrpg/assets/items/camp/provisions.webp", name: "" }];
  if (panel === "jp" && (view === "supports" || view === "skills"))
    return [{ src: `/jrpg/assets/portraits/${hero}.webp`, name: jobNames[hero] }];
  if (panel !== "party" || !before.camp || !after.camp) return [];
  if (view !== "subjob") return after.camp.party.map((job, seat) => ({
    src: `/jrpg/assets/portraits/${job}.webp`, name: jobNames[job], changed: before.camp?.party[seat] !== job,
  }));
  const previous = before.camp.subjobUnlocks[hero] ?? [];
  const newJob = after.camp.subjobUnlocks[hero]?.find(job => !previous.includes(job))
    ?? after.camp.equippedSubjobs[hero] ?? before.camp.equippedSubjobs[hero];
  return newJob ? [
    { src: `/jrpg/assets/portraits/${hero}.webp`, name: jobNames[hero] },
    { src: `/jrpg/assets/portraits/${newJob}.webp`, name: jobNames[newJob], changed: true },
  ] : [];
}

export default function CampPanel({
  game: g,
  panel,
  view,
  tier,
  revision,
  busy,
  onCommit,
}: Props) {
  const [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const [production, setProduction] = useState<{ items: WorkshopChange[]; recipeId?: string }>();
  const [pending, setPending] = useState<{
    label: string;
    change: (g: GameState) => GameState;
    revision: number;
    summary: string[];
    artwork: ConfirmationArtwork[];
    workshop?: WorkshopChange[];
    order?: ShopOrder;
    recipeId?: string;
  } | null>(null);
  const [layer, setLayer] = useState(tier);
  const [shopDraft, setShopDraft] = useState({ id: "", quantity: "1" });
  const [quantity, setQuantity] = useState(1),
    [medicineSearch, setMedicineSearch] = useState("");
  const [medicineFilters, setMedicineFilters] = useState<RecipeFilters>({ group: "all", readyOnly: false });
  const [hero, setHero] = useState("warrior"),
    [job, setJob] = useState("warrior");
  const [inspectedSkill, setInspectedSkill] = useState("");
  const [warehouseOpen,setWarehouseOpen]=useState(view==="warehouse");
  const [medicinePage, setMedicinePage] = useState<"bag"|"craft"|"dismantle">(
    view === "craft" || view === "dismantle" ? view : "bag",
  );
  const activeSkills = jobSkills.filter(s=>s.job===job&&s.kind==="active");
  const shownSkill = activeSkills.find(s=>s.id===inspectedSkill) ?? activeSkills[0];
  const [party, setPartyDraft] = useState(g.camp!.party),
    [now, setNow] = useState(Date.now());
  const provisionAvailability = panel === "stamina" ? claimAvailability(g, now) : null;
  const provisionOffers = [
    ["checkin", "今日打卡", (g.camp!.claimState.days.length + 1) * 20, "北京时间 04:00 换日"],
    ["morning", "晨起补给", 100, "北京时间 06:00—08:00"],
    ["supply", "定时补给", 50, "每 5 小时可领取一次，不积存"],
  ] as const;
  const availableProvisions = provisionOffers.reduce((total, [kind, , amount]) =>
    total + (provisionAvailability?.[kind] ? amount : 0), 0);
  useEffect(() => {
    // Only the supply page has a live countdown. Ticking every other panel
    // rebuilt inventory lists and the entire memory atlas during scrolling.
    if (panel !== "stamina") return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [panel]);
  function preview(
    label: string,
    change: (s: GameState) => GameState,
    details: string[] = [],
    order?: ShopOrder,
    recipeId?: string,
  ) {
    setError("");
    setSuccess("");
    setProduction(undefined);
    try {
      const next = change(g);
      const lines = [...details];
      for (const [key, label] of [
        ["coins", "古币"],
        ["exp", "旧忆"],
        ["stamina", "体力"],
      ] as const)
        if (next[key] !== g[key])
          lines.push(`${label}：${g[key]} → ${next[key]}`);
      for (const id of new Set([
        ...Object.keys(g.inventory),
        ...Object.keys(next.inventory),
      ]))
        if ((next.inventory[id] ?? 0) !== (g.inventory[id] ?? 0))
          lines.push(
            `${recipes.find((r) => r.id === id)?.name ?? itemName(id)}：${g.inventory[id] ?? 0} → ${next.inventory[id] ?? 0}`,
          );
      for (const id of Object.keys(jobNames))
        if (next.jp[id] !== g.jp[id])
          lines.push(`${jobNames[id]}残响：${g.jp[id]} → ${next.jp[id]}`);
      if (panel === "party") {
        const before = g.camp?.gemEquipment?.[hero] ?? {};
        const after = next.camp?.gemEquipment?.[hero] ?? {};
        const released = Object.entries(before).filter(([slot]) => !Object.hasOwn(after, slot));
        if (released.length) lines.push(`随武器栏卸下：${released.map(([slot, gem]) => `${slot} · ${gemName(gem)}`).join("、")}。尘玉可继续使用。`);
      }
      let workshop: WorkshopChange[] | undefined;
      if (panel === "medicine" && medicinePage !== "bag") {
        workshop = Array.from(new Set([...Object.keys(g.inventory), ...Object.keys(next.inventory)])).flatMap(id => {
          const amount = warehouseQuantity(next, id) - warehouseQuantity(g, id);
          return amount ? [{ id, name: recipes.find(recipe => recipe.id === id)?.name ?? itemName(id), amount }] : [];
        });
      } else if (panel === "gem" && (view === "upgrade" || view === "forge")) {
        workshop = gemFamilies.flatMap(family => ([1, 2, 3, 4] as const).flatMap(rank => {
          const id = gemKey(family, rank);
          const amount = ownedGemQuantity(next, family, rank) - ownedGemQuantity(g, family, rank);
          return amount ? [{ id, name: gemName(id), amount }] : [];
        }));
      }
      const artwork = !order && !workshop ? confirmationArtwork(panel, view, g, next, hero) : [];
      setPending({ label, change, revision, summary: lines, artwork, workshop, order, recipeId });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function confirm() {
    if (!pending || busy) return;
    try {
      await onCommit(pending.change, pending.revision);
      if (pending.workshop) setProduction({ items: pending.workshop.filter(item => item.amount > 0), recipeId: pending.recipeId });
      else if (pending.order) {
        setShopDraft({ id: pending.order.id, quantity: "1" });
        setSuccess("购买完成，商品已入库。");
      } else setSuccess("已保存。");
      setPending(null);
    } catch (e) {
      setError((e as Error).message);
      setPending(null);
    }
  }
  const chooseHero = <CampHeroPicker value={hero} onSelect={id=>{setHero(id);setJob(id);}}/>;
  const formation=panel==="party"&&view!=="subjob";
  const subjobChange = view === "subjob" && pending?.label === "装备副职业" ? "equip"
    : view === "subjob" && pending?.label === "卸下副职业" ? "remove" : undefined;
  const confirmLabel = view === "supports" && pending?.label === "卸下辅助技能" ? "确认卸下"
    : view === "supports" && pending?.label === "装配辅助技能" ? "确认装配"
    : view === "skills" && pending?.label === "撤销技能" ? "确认撤销"
    : view === "skills" ? "确认学习" : "确认提交";
  return (
    <div className="camp-panel" data-camp-panel={panel}>
      {error && (
        <p role="alert" className="counter-error">
          {error}
        </p>
      )}
      {success && <p role="status">{success}</p>}
      {panel === "gem" && production && production.items.length > 0 && <section className="workshop-complete" role="status">
        <strong>加工完成</strong><WorkshopSummary items={production.items} />
      </section>}
      {panel === "gem" && <GemPanel key="gem-workbench" game={g} busy={busy} revision={revision}
        onChange={preview} onCommit={onCommit} view={view} hidden={Boolean(pending)}
        recentProduct={production?.items[0]?.id} />}
      {pending ? pending.order ? <ShopPurchaseConfirmation order={pending.order} balance={g.coins} busy={busy}
        onBuy={() => void confirm()} onCancel={() => setPending(null)} /> :
        pending.workshop ? <WorkshopConfirmation title={pending.label} changes={pending.workshop}
        command={panel === "medicine" ? medicinePage === "dismantle" ? "确认分解" : "确认调和" : view === "upgrade" ? "确认升阶" : "确认合成"}
        busy={busy} onConfirm={() => void confirm()} onCancel={() => setPending(null)} /> : (
        <section className="camp-confirm" aria-labelledby="camp-confirm-title" data-tone={
          pending.label === "卸下辅助技能" || pending.label === "撤销技能" ? "remove" : undefined}>
          <h3 id="camp-confirm-title">{pending.label}</h3>
          {pending.artwork.length > 0 && <div className="camp-confirm-art" data-formation={panel === "party" && view !== "subjob"}
            data-subjob-change={subjobChange}>
            {pending.artwork.map(({ src, name, changed }, index) => <figure key={src} data-changed={Boolean(changed)}>
              {panel === "party" && view !== "subjob" && <span className="camp-confirm-seat" aria-label={`第 ${index + 1} 席`}>{index + 1}</span>}
              <img src={src} alt="" />
              {name && <figcaption>{name}
                {changed && subjobChange && <small>{subjobChange === "remove" ? "将卸下" : "将装备"}</small>}
              </figcaption>}
            </figure>)}
          </div>}
          {pending.summary.map((x, i) => (
            <p key={i} className="camp-confirm-detail">{x}</p>
          ))}
          <div className="camp-confirm-actions">
            <button type="button" disabled={busy} onClick={() => setPending(null)}>取消</button>
            <button type="button" className="primary" disabled={busy} onClick={() => void confirm()}>
              {confirmLabel}
            </button>
          </div>
        </section>
      ) : (
        <>
          {panel==="medicine"&&!view&&<nav className="camp-tabs" aria-label="药坊功能">
            <button type="button" aria-pressed={medicinePage==="bag"} onClick={()=>setMedicinePage("bag")}>战斗背包</button>
            <button type="button" aria-pressed={medicinePage==="craft"} onClick={()=>setMedicinePage("craft")}>调和</button>
            <button type="button" aria-pressed={medicinePage==="dismantle"} onClick={()=>setMedicinePage("dismantle")}>分解</button>
          </nav>}
          {panel === "exp" && (
            <MemoryBook game={g} busy={busy} revision={revision} onCommit={onCommit} />
          )}
          {panel === "medicine" && medicinePage==="bag" && (
            <BackpackEditor
              game={g}
              busy={busy}
              onTransfer={(id, to) => onCommit(state => transferItem(state, id, to), revision)}
            />
          )}
          {panel === "shop" && (
            <>
              <div className="shop-counter-toolbar">
              {!warehouseOpen && <div className="shop-spending" role="status">
                <span>当前消费 <b>{shopSpending(g).toLocaleString("zh-CN")}</b></span>
                <small>专业／神秘商店需持有对应购买凭证；普通商店出售，入库后本周目有效</small>
              </div>}
              <div className="camp-tabs">
                {["普通", "专业", "神秘"].map((name, i) => (
                  <button
                    key={name}
                    aria-pressed={!warehouseOpen&&layer===i}
                    disabled={
                      !hasShopAccess(g,i)
                    }
                    onClick={() => {setLayer(i);setWarehouseOpen(false);}}
                  >
                    {name}商店{!hasShopAccess(g,i)?"（需购买凭证）":layer===i&&!warehouseOpen?" ◆":""}
                  </button>
                ))}
                <button type="button" aria-pressed={warehouseOpen} onClick={()=>setWarehouseOpen(true)}>仓库／背包</button>
              </div>
              </div>
              {warehouseOpen?<BackpackEditor game={g} busy={busy}
                onTransfer={(id, to) => onCommit(state => transferItem(state, id, to), revision)}/>:<>
              <ShopCounter game={g} layer={layer} busy={busy} draft={shopDraft} onDraft={setShopDraft}
                onCheckout={order => preview("购买确认", state => checkout(state, { [order.id]: order.quantity }), [], order)}/>
              </>}
            </>
          )}
          {panel === "medicine" && medicinePage !== "bag" && <ApothecaryWorkbench
            game={g} busy={busy} reverse={medicinePage === "dismantle"} quantity={quantity}
            onQuantity={setQuantity} search={medicineSearch} onSearch={setMedicineSearch}
            filters={medicineFilters} onFilters={setMedicineFilters} completed={production}
            onPreview={(label, change, recipeId) => preview(label, change, [], undefined, recipeId)} />}
          {(panel === "party" || panel === "jp") && (
            <>
              {!formation && chooseHero}
              <div className={`camp-character-workspace${formation ? " formation-workspace" : ""}${view === "ex" || view === "subjob" ? " single-registry-workspace" : ""}`}>
              {!formation && view !== "pp" && view !== "ex" && view !== "subjob" && <CampHeroSheet
                hero={hero} game={g} profile={view === "supports" || view === "skills" ? view : "travel"} />}
              <div className="camp-character-body">
              {panel === "party" ? (
                <>
                  {view !== "subjob" && <PartyFormation game={g} party={party} onDraft={setPartyDraft} busy={busy}
                    onSave={()=>preview("确认配队",s=>setParty(s,party))}/>}
                  {view !== "party" && <CampSubjobRegistry game={g} hero={hero} busy={busy} onPreview={preview} />}
                </>
              ) : (
                <>
                  {(!view || view === "skills") && <><label className="skill-job-picker">
                    查看职业{" "}
                    <select
                      value={job}
                      onChange={(e) => setJob(e.target.value)}
                    >
                      {[hero, ...(g.camp!.subjobUnlocks[hero] ?? [])].map(
                        (id) => (
                          <option key={id} value={id}>
                            {jobNames[id]}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <div className="camp-skill-ledger">
                    <nav className="camp-skill-directory" aria-label="职业技能目录">
                      <ItemPages label="技能目录" size={4} resetKey={job}>
                      {activeSkills.map(s=><button type="button" key={s.id} data-skill-id={s.id} aria-pressed={shownSkill?.id===s.id}
                        onClick={()=>setInspectedSkill(s.id)}><span>{s.name}</span><small>{learnedIds(g,hero,job).includes(s.id)?"已习得":`${s.sp} SP`}</small></button>)}
                      </ItemPages>
                    </nav>
                    <div className="camp-skill-detail" aria-live="polite">
                  {activeSkills
                    .filter((s) => s.id===shownSkill?.id)
                    .map((s) => {
                      const known = learnedIds(g, hero, job).includes(s.id);
                      let cost = "";
                      try {
                        cost = String(learningCost(g, hero, job, s.id));
                      } catch (e) {
                        cost = (e as Error).message;
                      }
                      return (
                        <article className="camp-row" key={s.id}>
                          <div>
                            <div className="skill-info-heading">
                              <h3>{s.name}</h3><span>{known ? "已习得" : "未习得"}</span><strong>{s.sp} SP</strong>
                            </div>
                            <p>{confirmedById[s.id]?.description ?? s.description}</p>
                            <SkillBoostGuide text={confirmedById[s.id]?.boost ?? ""} />
                            {!known && <small>{/^\d+$/.test(cost) ? `${cost} 残响` : cost}</small>}
                            {!skillBook[s.id] && (
                              <p>战斗效果待接入，暂不开放新的付费学习。</p>
                            )}
                          </div>
                          {known ? (
                            g.camp!.skills[hero]?.[job]?.[s.id] !==
                              undefined && (
                              <button
                                onClick={() => {
                                  try {
                                    const p = previewSkillRefund(
                                      g,
                                      hero,
                                      job,
                                      s.id,
                                    );
                                    preview(
                                      "撤销技能",
                                      (x) => refundSkill(x, hero, job, s.id),
                                      [
                                        `撤销：${p.ids.map((id) => jobSkills.find((s) => s.id === id)?.name).join("、")}；需要${p.cost}朵忘却花，返还${p.refund}残响；失效辅助自动卸下。`,
                                      ],
                                    );
                                  } catch (e) {
                                    setError((e as Error).message);
                                  }
                                }}
                              >
                                撤技
                              </button>
                            )
                          ) : (
                            <button
                              disabled={busy || !skillBook[s.id]}
                              onClick={() =>
                                preview(`学习${s.name}`, (x) =>
                                  learnSkill(x, hero, job, s.id),
                                )
                              }
                            >
                              学习
                            </button>
                          )}
                        </article>
                      );
                    })}
                    </div>
                  </div>
                  </>}
                  {(!view || view === "supports") && <CampSupportLoadout
                    game={g} hero={hero} busy={busy} key={hero}
                    onEquip={(selection, name) => {
                      const equipped = g.camp?.supports[hero] ?? [];
                      const previousSlot = equipped.findIndex(id => !selection.includes(id));
                      const nextSlot = selection.findIndex(id => !equipped.includes(id));
                      const operation = previousSlot >= 0 ? `卸下第 ${previousSlot + 1} 槽` : `装入第 ${nextSlot + 1} 槽`;
                      preview(previousSlot >= 0 ? "卸下辅助技能" : "装配辅助技能",
                        state => equipSupports(state, hero, selection), [`${operation} · ${name}`]);
                    }} />}
                  {(!view || view === "ex") && <CampExRegistry game={g} hero={hero} portrait={view === "ex"} />}
                </>
              )}
              {(!view || view === "pp") && <CampSignature game={g} hero={hero} />}
              </div>
              </div>
            </>
          )}
          {panel === "stamina" && (
            <>
              <section className="tavern-provisions" aria-label="补给柜台">
                <aside className="provision-balance">
                  <div className="provision-hero">
                    <img className="provision-art" src="/jrpg/assets/items/camp/provisions.webp" alt=""/>
                    <div><small>当前体力</small><strong>{g.stamina.toLocaleString("zh-CN")}</strong></div>
                  </div>
                  {availableProvisions > 0 && <p className="provision-available">现在可领取 <b>+{availableProvisions.toLocaleString("zh-CN")}</b></p>}
                  <dl><dt>本周目净消耗</dt><dd>{g.spent.toLocaleString("zh-CN")}</dd>
                    <dt>已打卡</dt><dd>{g.camp!.claimState.days.length} 天</dd></dl>
                </aside>
                <div className="provision-offers">
                  {provisionOffers.map(([kind,name,amount,hint]) => {
                    const ready = provisionAvailability?.[kind];
                    const day = logicalDate(now);
                    const claimed = kind === "checkin" ? g.camp!.claimState.days.includes(day) :
                      kind === "morning" && g.camp!.claimState.mornings.includes(day);
                    const waits = Math.max(0, Math.ceil((g.camp!.claimState.lastSupply + 18000000 - now) / 60000));
                    const status = claimed ? "今日已领" : kind === "supply" && waits > 0 ? `${waits} 分钟后` : "当前不可领";
                    return <article key={kind} data-ready={ready}>
                      <div><h3>{name}</h3><small>{hint}</small></div>
                      <b className="provision-amount">+{amount}</b>
                      {ready ? <button type="button" disabled={busy} aria-label={name + " +" + amount}
                        onClick={() => preview("领取补给", s => claimReward(s,kind,Date.now()), [name])}>
                        领取
                      </button> : <span className="provision-status">{status}</span>}
                    </article>;
                  })}
                </div>
              </section>
              <details>
                <summary>本地开发测试工具（非正式来源）</summary>
                <p>尚未连接原工作系统；测试补充也进入当前本地存档。</p>
                <button
                  onClick={() =>
                    preview("增加测试体力", (s) => grantStamina(s, 500))
                  }
                >
                  测试体力 +500
                </button>
              </details>
            </>
          )}
        </>
      )}
    </div>
  );
}
