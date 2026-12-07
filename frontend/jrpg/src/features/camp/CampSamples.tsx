import { CampItemMark } from "./CampArtwork.tsx";
import { lootBoxId, lootBoxById } from "../../game/economy.ts";
import { LootBoxMark } from "./WarehouseItem.tsx";

const sampleBoxes = [lootBoxId("coin", "normal"), lootBoxId("exp", "advanced")]
  .flatMap(id => lootBoxById(id) ?? []);
const samples = {
  boxes: sampleBoxes.map((box, index) => [box.name, index ? "进阶" : "普通", index ? "× 1" : "× 3"]),
  rewards: [["铸金碎片","古币类","× 8"],["旧忆残页","旧忆类","× 2"],["未析石样","尘玉类","× 1"]],
  bag: [["恢复药","战斗携带","× 3"],["活力药","战斗携带","× 1"]],
  stock: [["恢复药","战斗物品","× 12"],["活力药","战斗物品","× 4"],["解方露","加工材料","× 2"]],
  gems: [["火灼玉","Ⅰ阶","× 3"],["水澜玉","Ⅱ阶","× 1"],["木华玉","Ⅰ阶","× 5"]],
  records: [["铸金监守 → 终刻魔王","剑士 · 舞娘 · 学者 · 神官","14 回合"],["武艺宗师 → 终刻魔王","猎人 · 商人 · 药师 · 盗贼","18 回合"]],
  board: [["01　灯芯小队","剑士领队","12 回合"],["02　远行旅团","猎人领队","15 回合"],["03　月下行商","商人领队","18 回合"]],
  archive: [["深秋旅程","战斗 24 场 · 打卡 12 天","已达成首胜"],["初冬旅程","战斗 9 场 · 打卡 5 天","未达成首胜"]],
};
export default function CampSamples({kind}:{kind:keyof typeof samples}) {
  return <section className="camp-sample-strip" aria-label="排布样例">
    <small>排布样例 · 仅供预览</small>
    <ul>{samples[kind].map(([name,detail,value],index)=><li key={name}>
      {kind === "boxes" && <LootBoxMark box={sampleBoxes[index]} />}
      {kind === "gems" && <CampItemMark id={name} />}
      {kind === "board" && <img src={"/jrpg/assets/head-logos/" + ["warrior","hunter","merchant"][index] + ".webp"} alt="" />}
      {kind === "records" && <img src={"/jrpg/assets/head-logos/" + ["gilded-warden","trial-grandmaster"][index] + ".webp"} alt="" />}
      <strong>{name}</strong><span>{detail}</span><b>{value}</b>
    </li>)}</ul>
  </section>;
}
