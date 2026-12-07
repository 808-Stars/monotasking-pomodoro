import { useState } from "react";
import { medicines, type GameState } from "../../game/economy.ts";
import { itemName } from "../../game/camp/catalog.ts";
import { craft, dismantle, recipes, type Recipe } from "../../game/camp/medicine.ts";
import { warehouseQuantity } from "../../game/camp/backpack.ts";
import { ItemPages } from "../PageTurns.tsx";
import { CampItemMark } from "./CampArtwork.tsx";
import { WorkshopSummary, type WorkshopChange } from "./WorkshopConfirmation.tsx";

type Props = {
  game: GameState;
  reverse: boolean;
  busy: boolean;
  quantity: number;
  onQuantity: (quantity: number) => void;
  search: string;
  onSearch: (search: string) => void;
  filters: RecipeFilters;
  onFilters: (filters: RecipeFilters) => void;
  onPreview: (label: string, change: (game: GameState) => GameState, recipeId: string) => void;
  completed?: { items: WorkshopChange[]; recipeId?: string };
};

const recipeGroups = [
  { id: "concentrate", label: "强化", ingredients: ["concentrate"] },
  { id: "spray", label: "喷雾", ingredients: ["diffuse"] },
  { id: "slow", label: "缓释", ingredients: ["slow"] },
  { id: "blend", label: "复合", ingredients: ["mix"] },
  { id: "tonic", label: "属性增益", ingredients: ["attack-herb", "magic-flower", "defense-fruit", "resistance-bud"] },
] as const;

export type RecipeFilters = {
  group: "all" | (typeof recipeGroups)[number]["id"];
  readyOnly: boolean;
};

function ingredientName(id: string) {
  if (id === "undefined-antidote") return "解毒药（待确认）";
  return recipes.find(recipe => recipe.id === id)?.name ?? itemName(id);
}

function groupFor(recipe: Recipe) {
  return recipeGroups.find(group => group.ingredients.some(id => recipe.inputs.includes(id)))?.id;
}

export default function ApothecaryWorkbench({ game, reverse, busy, quantity, onQuantity, search, onSearch, filters, onFilters, onPreview, completed }: Props) {
  const [showGuide, setShowGuide] = useState(false);
  const action = reverse ? "分解" : "调和";
  const valid = Number.isSafeInteger(quantity) && quantity > 0;
  const batch = valid ? quantity : "—";
  const dew = warehouseQuantity(game, "formula-dew");
  const query = search.trim();
  const matches = recipes.filter(recipe =>
    (filters.group === "all" || groupFor(recipe) === filters.group) &&
    (recipe.name + recipe.effect + recipe.inputs.map(ingredientName).join("")).includes(query),
  ).map(recipe => {
    const owned = warehouseQuantity(game, recipe.id);
    const materials = Array.from(new Set(recipe.inputs)).map(id => ({
      id, name: ingredientName(id), owned: warehouseQuantity(game, id),
      count: recipe.inputs.filter(input => input === id).length,
    }));
    const issue = recipe.blocked || (!valid ? "份数须为正整数" : "");
    if (issue) return { recipe, owned, materials, issue };
    if (reverse && owned < quantity) return { recipe, owned, materials, issue: "成品库存不足" };
    if (reverse && dew < quantity) return { recipe, owned, materials, issue: "解方露不足" };
    const missingMaterials = !reverse && materials.some(material => material.owned < material.count * quantity);
    return { recipe, owned, materials, issue: missingMaterials ? "材料不足" : "" };
  });
  const available = matches.filter(result => !result.issue);
  const displayed = filters.readyOnly ? available : matches;

  return <section className="camp-apothecary" data-apothecary={reverse ? "dismantle" : "craft"} data-guide={showGuide}>
    <header className="apothecary-counter">
      <img src="/jrpg/assets/items/camp/mortar.webp" alt="" />
      <div>
        <h3>{showGuide ? "常备药品" : reverse ? "拆方台" : "调和台"}</h3>
        <p>{showGuide ? "普通商店供应以下药品。" : reverse ? "每份成品消耗 1 份解方露，将配方材料退回仓库。" : "从仓库取用材料，成品直接入库。"}</p>
      </div>
      {reverse && !showGuide && <span className="apothecary-dew"><CampItemMark id="formula-dew" />解方露 <strong>{dew}</strong></span>}
      <button type="button" className="apothecary-guide" aria-expanded={showGuide} onClick={() => setShowGuide(!showGuide)}>
        {showGuide ? "返回配方" : "查看基础药说明"}
      </button>
    </header>
    {showGuide ? <div className="apothecary-field-guide">
      {medicines.map(medicine => <article key={medicine.id} className="apothecary-guide-entry">
        <CampItemMark id={medicine.id}/>
        <div><h4>{medicine.name}</h4><p>{medicine.description}</p></div>
        <small>仓库 <b>{warehouseQuantity(game, medicine.id)}</b> 件</small>
      </article>)}
    </div> : <>
      <div className="apothecary-tools">
        <label>处理份数 <input aria-label="操作数量" type="number" min="1" step="1"
          value={quantity} onChange={event => onQuantity(Number(event.target.value))} /></label>
        <label className="apothecary-search">筛选配方 <input aria-label="搜索配方" placeholder="药品、材料或效果"
          value={search} onChange={event => onSearch(event.target.value)} /></label>
      </div>
      <div className="apothecary-filters">
        <nav className="apothecary-categories" aria-label="配方类别">
          <button type="button" aria-pressed={filters.group === "all"} onClick={() => onFilters({ ...filters, group: "all" })}>全部</button>
          {recipeGroups.map(group => <button key={group.id} type="button" aria-pressed={filters.group === group.id}
            onClick={() => onFilters({ ...filters, group: group.id })}>{group.label}</button>)}
        </nav>
        <div className="apothecary-readiness">
          <span role="status">可{action} {available.length} / {matches.length}</span>
          <button type="button" aria-pressed={filters.readyOnly}
            onClick={() => onFilters({ ...filters, readyOnly: !filters.readyOnly })}>仅可{action}</button>
        </div>
      </div>
      {completed && completed.items.length > 0 && <section className="workshop-complete" role="status">
        <strong>加工完成</strong><WorkshopSummary items={completed.items} />
      </section>}
      {displayed.length === 0 ? <p className="workshop-empty apothecary-empty">
        {matches.length === 0 ? query ? `没有符合「${query}」的配方。` : "该类别暂无配方。"
          : valid ? `按当前库存与份数，暂无可${action}的配方。` : "请输入正整数份数。"}
      </p> :
        <ItemPages label="药品配方" size={3} resetKey={`${query}:${filters.group}:${filters.readyOnly}`}
          className={`apothecary-cards${displayed.length < 3 ? " apothecary-cards-reduced" : ""}`}>
          {displayed.map(({ recipe, owned, materials, issue }) => {
            return <article className="apothecary-card" key={recipe.id} data-ready={!issue} data-recipe-id={recipe.id}
              data-completed={completed?.recipeId === recipe.id}>
              <header className="apothecary-specimen">
                <CampItemMark id={recipe.id} />
                <div>
                  <h4>{recipe.name}</h4><p>{recipe.effect}</p>
                  <strong data-shortage={reverse && valid && owned < quantity}>
                    {reverse ? `原药库存 ${owned} / 需 ${batch}` : `成品 ×${batch}`}
                  </strong>
                </div>
              </header>
              <div className="apothecary-material-heading">
                <h5>{reverse ? "返还材料" : "所需材料"}</h5>
                <small>{reverse ? "件数" : "可用 / 需要"}</small>
              </div>
              <ul className="apothecary-materials">{materials.map(material => {
                const required = valid ? material.count * quantity : "—";
                return <li key={material.id} data-shortage={!reverse && typeof required === "number" && material.owned < required}>
                  <CampItemMark id={material.id} /><span>{material.name}</span>
                  <small aria-label={reverse ? `返还 ${required} 件` : `可用 ${material.owned} 件，需要 ${required} 件`}>
                    {reverse ? `+${required}` : `${material.owned} / ${required}`}
                  </small>
                </li>;
              })}</ul>
              <div className="workshop-card-action">
                <span data-ready={!issue}>{issue || (reverse ? "可分解" : "材料齐备")}</span>
                <button type="button" aria-label={`${action}${recipe.name}`} disabled={busy || Boolean(issue)}
                  onClick={() => onPreview(`${action}${recipe.name}×${quantity}`,
                    state => (reverse ? dismantle : craft)(state, recipe.id, quantity), recipe.id)}>
                  {action}
                </button>
              </div>
            </article>;
          })}
        </ItemPages>}
    </>}
  </section>;
}
