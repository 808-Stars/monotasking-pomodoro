import type { GameState } from "../economy.ts";

export const memoryBookVersion = "memory-book-v1";

export const memoryStats = {
  maxHp: "HP", maxSp: "SP", attack: "物攻", magic: "属攻",
  defense: "物防", resistance: "属防", speed: "速度", tenacity: "韧性",
};
export type MemoryStat = keyof typeof memoryStats;
export type MemoryRank = { focus: MemoryStat; paid: number; major: number; minor: number };
export type MemoryBookState = Partial<Record<MemoryPageId, MemoryRank[]>>;

export const memoryPages = [
  { id: "endurance", name: "长路余灯", stats: ["maxHp", "maxSp"], art: "dancer", memory: "守到天亮的旅人，靠的是体力，也靠最后一口气。" },
  { id: "force", name: "双锋并发", stats: ["attack", "magic"], art: "warrior", memory: "同一面盾前，有人以刃破之，有人以术破之。" },
  { id: "guard", name: "两面坚壁", stats: ["defense", "resistance"], art: "cleric", memory: "盾挡住了刀锋，灯还得照住随后涌来的寒意。" },
  { id: "tempo", name: "一息先机", stats: ["speed", "tenacity"], art: "thief", memory: "有时一息之差赢得先手，有时咬牙稳住才赢到最后。" },
  { id: "assault", name: "先声夺势", stats: ["attack", "speed"], art: "hunter", memory: "对手抬眼时，第一箭已经到了。" },
  { id: "casting", name: "余烬续术", stats: ["magic", "maxSp"], art: "scholar", memory: "把余火烧成一击，或留给下一道术式。" },
  { id: "bulwark", name: "背灯守阵", stats: ["defense", "maxHp"], art: "merchant", memory: "她背抵灯下的门，为同伴守住能退回来的地方。" },
  { id: "ward", name: "寒潮定心", stats: ["resistance", "tenacity"], art: "apothecary", memory: "寒潮吹不散灯火，蚀意也动摇不了同行的约定。" },
] as const satisfies readonly { id: string; name: string; stats: readonly [MemoryStat, MemoryStat]; art: string; memory: string }[];
export type MemoryPageId = typeof memoryPages[number]["id"];

export const memoryRanks = [
  { cost: 300, major: 2, minor: 1 },
  { cost: 550, major: 2, minor: 1 },
  { cost: 900, major: 3, minor: 1 },
  { cost: 1400, major: 3, minor: 1 },
  { cost: 2100, major: 4, minor: 2 },
  { cost: 3100, major: 4, minor: 2 },
  { cost: 4500, major: 5, minor: 2 },
  { cost: 6500, major: 5, minor: 2 },
] as const;

export function memoryBookGrowth(book: MemoryBookState) {
  const total = { maxHp: 0, maxSp: 0, attack: 0, magic: 0, defense: 0, resistance: 0, speed: 0, tenacity: 0 };
  for (const page of memoryPages) {
    for (const rank of book[page.id] ?? []) {
      for (const stat of page.stats) total[stat] += rank.focus === stat ? rank.major : rank.minor;
    }
  }
  return total;
}

export function studyMemory(input: GameState, id: MemoryPageId, focus: MemoryStat) {
  const page = memoryPages.find(entry => entry.id === id);
  if (!page?.stats.some(stat => stat === focus)) throw Error("请选择本页的研习侧重。");
  if (!input.camp?.memoryBook) throw Error("请先返回营地初始化旧忆册。");
  const rank = memoryRanks[input.camp.memoryBook[id]?.length ?? 0];
  if (!rank) throw Error("这一页已研习至满阶。");
  if (input.exp < rank.cost) throw Error("旧忆不足。");
  const game = structuredClone(input);
  const ranks = game.camp!.memoryBook![id] ??= [];
  ranks.push({ focus, paid: rank.cost, major: rank.major, minor: rank.minor });
  game.exp -= rank.cost;
  return game;
}

export function memoryBookSpend(book: MemoryBookState) {
  return memoryPages.reduce((sum, page) =>
    sum + (book[page.id] ?? []).reduce((paid, rank) => paid + rank.paid, 0), 0);
}
