import type { BattleState, VisualEvent } from "../game/battle.ts";

export const theatreSequences = {
  hit: "普通攻击",
  combo: "物属混合三连击",
  critical: "会心命中",
  break: "弱点与 Break",
  aoe: "敌方全体攻击",
  evade: "回避",
  reaction: "受击与反击",
  redirect: "混乱改换目标",
  intent: "敌方意图更新",
  guard: "防御",
  buffs: "强化与削弱",
  heal: "治疗与资源恢复",
  item: "使用道具",
  status: "异常积累与净化",
  revive: "倒地与复活",
  victory: "胜利闭幕",
  defeat: "败北闭幕",
  retreat: "撤退闭幕",
} as const;

export type TheatreSequenceId = keyof typeof theatreSequences;

/** Scripted presentation fixtures for reproducible captures. Live commands still use the battle engine. */
export function theatreSequence(before: BattleState, kind: TheatreSequenceId) {
  const [hero, ally] = before.party;
  const [enemy] = before.enemies;
  const enemyAction = ["aoe", "defeat", "evade", "reaction", "revive"].includes(kind);
  const actor = enemyAction ? enemy : hero;
  if (enemyAction) before.current = [
    ...before.current.filter(turn => turn.unitId === enemy.id),
    ...before.current.filter(turn => turn.unitId !== enemy.id),
  ];
  const events: VisualEvent[] = [{
    type: "SkillStart", target: actor.id, source: actor.id, text: theatreSequences[kind],
    attribute: enemyAction ? "土" : "剑",
    actionKind: kind === "guard" ? "defend" : kind === "item" ? "item" : kind === "hit" ? "attack" : "skill",
    supportAction: ["buffs", "heal", "item", "status"].includes(kind),
  }];
  const damage = (target: typeof hero, source: typeof hero, attribute: string, value: number, hpAfter = target.hp - value): VisualEvent =>
    ({ type: "Damage", target: target.id, source: source.id, attribute, text: String(value), value, hpAfter: Math.max(0, hpAfter) });
  let outcome: BattleState["outcome"] = "active";
  switch (kind) {
    case "hit":
      events.push(damage(enemy, hero, "剑", 240));
      break;
    case "combo":
      events.push(damage(enemy, hero, "剑", 185),
        damage(enemy, hero, "雷", 230, enemy.hp - 415),
        damage(enemy, hero, "弓", 320, enemy.hp - 735));
      break;
    case "critical":
      events.push(damage(enemy, hero, "剑", 540), { type: "Critical", target: enemy.id, text: "会心" });
      break;
    case "break":
    case "victory":
      events.push(damage(enemy, hero, "剑", 365, kind === "victory" ? 0 : enemy.hp - 365),
        { type: "Weak", target: enemy.id, text: "WEAK · 剑" },
        { type: "ShieldDamage", target: enemy.id, text: "盾 0", value: 0 });
      if (kind === "victory") {
        events.push({ type: "KO", target: enemy.id, text: "倒地" });
        outcome = "victory";
      } else events.push({ type: "Break", target: enemy.id, text: "BREAK" });
      break;
    case "aoe":
    case "defeat":
      for (const target of before.party) {
        events.push(damage(target, enemy, "土", 320, kind === "defeat" ? 0 : target.hp - 320));
        if (kind === "defeat") events.push({ type: "KO", target: target.id, text: "倒地" });
      }
      if (kind === "defeat") outcome = "defeat";
      break;
    case "evade":
      events.push({ type: "Evade", target: hero.id, source: enemy.id, text: "回避 · 消耗1次" });
      break;
    case "reaction":
      events.push(damage(hero, enemy, "枪", 170),
        { type: "SkillStart", target: ally.id, source: ally.id, actionKind: "skill", attribute: "弓", text: "反击", reactionOf: enemy.id },
        damage(enemy, ally, "弓", 280),
        { type: "StateSync", target: ally.id, text: "反击结束", reactionEnd: true });
      break;
    case "redirect":
      events.push({ type: "TargetChange", target: hero.id, source: hero.id, text: `混乱 · 目标改为${ally.name}` },
        damage(ally, hero, "剑", 120));
      break;
    case "intent":
      events.push(damage(enemy, hero, "风", 180),
        { type: "IntentChange", target: enemy.id, source: enemy.id, text: enemy.id === "guardian" ? "重剑清算" : enemy.intent || "准备下一次行动" });
      break;
    case "guard":
      events.push({ type: "Buff", target: hero.id, text: "防御中" });
      break;
    case "buffs":
      events.push({ type: "Buff", target: ally.id, text: "物攻提升", buffsAfter: { 物攻提升: 3 } },
        { type: "Buff", target: enemy.id, text: "属防下降", buffsAfter: { 属防下降: 3 } });
      break;
    case "heal":
    case "item":
      events.push({ type: "Heal", target: ally.id, text: "HP +360", hpAfter: Math.min(ally.maxHp, ally.hp + 360) });
      if (kind === "heal") events.push({ type: "Heal", target: ally.id, text: "BP +1", bpAfter: ally.bp + 1 });
      break;
    case "status":
      events.push({ type: "APChange", target: enemy.id, text: "AP +80", apAfter: 80 },
        { type: "Status", target: enemy.id, text: "施加侵蚀", statusesAfter: { 侵蚀: { turns: 3, potency: 30 } } },
        { type: "Status", target: enemy.id, text: "解除侵蚀", statusesAfter: {} });
      break;
    case "revive":
      events.push(damage(hero, enemy, "土", hero.hp, 0), { type: "KO", target: hero.id, text: "倒地" },
        { type: "SkillStart", target: ally.id, source: ally.id, text: "复活魔法", actionKind: "skill", supportAction: true, reactionOf: enemy.id },
        { type: "Heal", target: hero.id, source: ally.id, text: "复活 · HP +300", hpAfter: 300 },
        { type: "StateSync", target: ally.id, text: "复活结束", reactionEnd: true });
      break;
    case "retreat":
      events.length = 0;
      outcome = "retreat";
      break;
  }
  return { events, outcome };
}
