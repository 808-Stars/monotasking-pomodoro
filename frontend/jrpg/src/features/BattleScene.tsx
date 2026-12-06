import { useState, type CSSProperties, type ReactNode } from "react";
import {SceneDisplayControls,SceneSurface} from "../presentation/SceneDisplay.tsx";
import { BattleInfoDialog } from "./BattleInfoDialog.tsx";
import type { bossAppearance } from "../presentation/enemyArt.ts";
import { openingExitMs, type BattleSceneCheckpoint } from "../presentation/battleSceneState.ts";
import "./battle-stage.css";
import "./battle-card-scene.css";

export function BattleScene({appearance,checkpoint,error,onRetry,children,header,commands,closing,battleLog,duration=440}: {
  appearance: ReturnType<typeof bossAppearance>;
  checkpoint: BattleSceneCheckpoint;
  error?: string;
  onRetry?: () => void;
  children: ReactNode;
  header?: ReactNode;
  commands?: ReactNode;
  closing?: ReactNode;
  battleLog?: ReactNode;
  duration?: number;
}) {
  const opening = checkpoint.phase === "opening";
  // Restoring an already-open battle should show the HUD immediately.
  const [revealOnEntry] = useState(() => opening);
  const [logOpen,setLogOpen]=useState(false);
  return <div className="battle-scene-shell">
    <header className="battle-scene-header">
      {header}
      <SceneDisplayControls />
    </header>
    <SceneSurface kind="battle">
    <section className="battle battle-card-scene" data-theatre="mineral-ink"
    data-opening-art={appearance.unitArtId}
    data-battle-scene={checkpoint.phase} style={{"--battle-background":`url("${appearance.background}")`,"--beat-duration":`${duration}ms`,"--tempo":"1s"} as CSSProperties}>
    <div className="battle-scene-background" aria-hidden="true" />
    <div className="battle-scene-shade" aria-hidden="true" />
    {!opening&&battleLog&&<button type="button" className="battle-log-toggle"
      aria-label="查看战斗记录" title="战斗记录" aria-haspopup="dialog"
      onClick={()=>setLogOpen(true)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M6 15 12 8 18 15Z" fill="currentColor" />
      </svg>
    </button>}
    {!opening&&logOpen&&battleLog&&<BattleInfoDialog title="战斗记录" onClose={()=>setLogOpen(false)}>
      {battleLog}
    </BattleInfoDialog>}
    <div className={`battle-scene-content${!opening&&revealOnEntry?" battle-main-entry":""}`} inert={opening}>
      {children}
    </div>
    {opening && <div className={`battle-opening${checkpoint.openingElapsedMs >= openingExitMs && !error ? " opening-transition" : ""}`}>
      <div className="battle-opening-title" role="status">
        <strong className="battle-opening-wordmark">战斗开始</strong>
        <span className="battle-opening-light" aria-hidden="true" />
      </div>
      {error && <div className="opening-error" role="alert"><p>{error}</p><button onClick={onRetry}>重试保存开幕进度</button></div>}
    </div>}
    {!opening && closing}
    </section>
    </SceneSurface>
    {!opening && commands && <div className="battle battle-scene-footer">
      {commands}
    </div>}
  </div>;
}
