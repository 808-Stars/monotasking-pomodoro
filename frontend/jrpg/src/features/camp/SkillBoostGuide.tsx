import { skillBoostRanks } from "./skillBoost.ts";

export default function SkillBoostGuide({ text }: { text: string }) {
  if (!text) return null;
  const ranks = skillBoostRanks(text);
  return <section className="skill-boost-guide" aria-label="BP 增幅">
    <h4>BP 增幅</h4>
    {ranks.length > 0 ? <dl>{ranks.map((description, rank) => <div key={rank} data-rank={rank}>
      <dt><strong>{rank}</strong> BP</dt><dd>{description}</dd>
    </div>)}</dl> : <p>{text}</p>}
  </section>;
}
