import { CampItemMark } from "./CampArtwork.tsx";

export type WorkshopChange = {
  id: string;
  name: string;
  amount: number;
};

export function WorkshopSummary({ items }: { items: WorkshopChange[] }) {
  return <ul className="workshop-summary">
    {items.map(({ id, name, amount }) => <li key={id}>
      <CampItemMark id={id} /><span>{name}</span>
      <strong>{amount > 0 ? "+" : "−"}{Math.abs(amount).toLocaleString("zh-CN")}</strong>
    </li>)}
  </ul>;
}

export function WorkshopConfirmation({ title, changes, busy, command, onConfirm, onCancel }: {
  title: string;
  changes: WorkshopChange[];
  busy: boolean;
  command: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return <section className="workshop-confirm" aria-label="加工确认">
    <header className="workshop-confirm-heading"><h3>{title}</h3></header>
    <div className="workshop-balance">
      <div className="workshop-confirm-reagents"><h4>消耗</h4><WorkshopSummary items={changes.filter(item => item.amount < 0)} /></div>
      <span aria-hidden="true">→</span>
      <div className="workshop-confirm-results"><h4>入库</h4><WorkshopSummary items={changes.filter(item => item.amount > 0)} /></div>
    </div>
    <div className="workshop-confirm-actions">
      <button type="button" disabled={busy} onClick={onCancel}>取消</button>
      <button type="button" className="primary" disabled={busy} onClick={onConfirm}>{command}</button>
    </div>
  </section>;
}
