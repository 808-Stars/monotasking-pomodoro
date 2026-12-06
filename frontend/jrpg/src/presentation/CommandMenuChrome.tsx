/** Decorative chrome only: all focus, navigation and actions stay in the menus. */
export function CommandMenuChrome({title,meta,shortcuts,onHelp,onDetails}: {
  title:string;meta?:string;shortcuts?:readonly (readonly [string,string])[];onHelp?:()=>void;onDetails?:()=>void;
}) {
  return <>
    <span className="battle-pixel-glass command-menu-glass" aria-hidden="true" />
    <div className="command-menu-heading"><span title={title}>{title}</span>{meta&&<small>{meta}</small>}</div>
    {(onHelp||onDetails||shortcuts)&&<div className="command-menu-tools">
      {shortcuts?.map(([key,label])=><span className="command-shortcut" key={key}><kbd>{key}</kbd> {label}</span>)}
      {onDetails&&<button type="button" className="command-info-button" onClick={onDetails}>效果</button>}
      {onHelp&&<button type="button" className="command-info-button command-help-button" aria-label="操作说明" title="操作说明" onClick={onHelp}>?</button>}
    </div>}
  </>;
}
