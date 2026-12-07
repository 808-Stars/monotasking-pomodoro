import type { ButtonHTMLAttributes } from "react";
import { lootBoxById, resourceNames, rewardById } from "../../game/economy.ts";
import { bossAppearance } from "../../presentation/enemyArt.ts";
import { CampItemMark } from "./CampArtwork.tsx";

export function LootBoxMark({ box, large = false }: {
  box: NonNullable<ReturnType<typeof lootBoxById>>;
  large?: boolean;
}) {
  const crest = bossAppearance(box.door).portraitId.replace("-bust", "");
  return <span className={`loot-chest-icon loot-box-mark${large ? " loot-box-mark-large" : ""}`}
    data-door={box.door} data-difficulty={box.difficulty} aria-hidden="true">
    <span className="loot-box-crest"><img src={`/jrpg/assets/head-logos/${crest}.webp`} alt="" /></span>
  </span>;
}

export function WarehouseItemIcon({ id }: { id: string }) {
  const reward = rewardById(id);
  if (reward) {
    const x = (reward.iconIndex % 4) * 100 / 3;
    const y = Math.floor(reward.iconIndex / 4) * 100 / 3;
    return <span className={`item-sprite reward-sprite${reward.difficulty === "advanced" ? " advanced-reward-sprite" : ""}`}
      aria-hidden="true" style={{ backgroundPosition: `${x}% ${y}%` }} />;
  }
  const box = lootBoxById(id);
  if (box) return <LootBoxMark box={box} />;
  return <CampItemMark id={id} />;
}

export function rewardItemDescription(id: string) {
  const box = lootBoxById(id);
  if (box) return "在驿站选中并开启，每箱获得一件奖励物品。";
  const reward = rewardById(id);
  return reward ? `${reward.rarity} · ${resourceNames[reward.resource]} · 在驿站提炼机兑换。` : undefined;
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  id: string;
  name: string;
  quantity: number;
  note: string;
};

export function WarehouseItem({ id, name, quantity, note, className = "", ...button }: Props) {
  return <button {...button} type="button" className={`storage-cell ${className}`} data-item-id={id}>
    <span className="storage-icon"><WarehouseItemIcon id={id} /><b>{quantity}</b></span>
    <span>{name}</span>
    <small>{note}</small>
  </button>;
}
