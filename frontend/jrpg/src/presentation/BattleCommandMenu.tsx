import { cloneElement, isValidElement, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { commandBranches, commandKeyAction, nextCommandIndex, type CommandBranch, type CommandMenuState } from "./battleCommandMenu.ts";
import { isConfirmKey, isEditingTarget } from "./keyboard.ts";
import { CommandMenuChrome } from "./CommandMenuChrome.tsx";
import { BattlePages, battlePageItems, type BattlePagesHandle } from "./BattlePages.tsx";
import { CampItemMark } from "../features/camp/CampArtwork.tsx";
import "./battle-command-hand.css";

type HandCardProps = {
  children?: ReactNode;
  className?: string;
  "data-hand-icon"?: string;
  "data-hand-item"?: string;
  "data-hand-group"?: string;
  "data-hand-tone"?: string;
  "data-hand-card-id"?:string;
  disabled?: boolean;
};
const branchIcons:Record<CommandBranch,string>={attack:"sword",skill:"staff",pp:"boost",item:"potion",defend:"shield",retreat:"wind"};

// Break only presentation containers into complete rows. BP steppers and labels stay atomic.
function commandRows(content:ReactNode):ReactNode[] {
  return battlePageItems(content).flatMap(child=>isValidElement<{className?:string;children?:ReactNode}>(child)
    &&["actor-command-controls","command-special-controls"].includes(child.props.className??"")
    ?commandRows(child.props.children):[child]);
}

export function BattleCommandMenu({menu,locked,pp,onEnter,onBack,onCycleBP,options,context,details,title,meta,warning,confirmDisabled,onConfirm,onHelp,onDetails,hand=false}:{
  menu:CommandMenuState;locked:boolean;pp:number;
  onEnter:(branch:CommandBranch)=>void;onBack:()=>void;
  onCycleBP?:()=>void;
  options:ReactNode;context?:ReactNode;details?:ReactNode;
  title?:string;meta?:string;warning?:string|null;confirmDisabled?:boolean;
  onConfirm:()=>void;onHelp:()=>void;onDetails?:()=>void;
  hand?:boolean;
}) {
  const nav=useRef<HTMLElement>(null);
  const pages=useRef<BattlePagesHandle>(null);
  const selected=useRef<HTMLButtonElement|null>(null);
  const lastCard=useRef<{id:string;key:string}|null>(null);
  const [handTurn,setHandTurn]=useState({key:"",page:0,direction:0});
  const handKey=`${menu.owner}:${menu.branch}`;
  const rootCards=commandBranches.map(([branch,label])=><button key={branch} type="button"
    data-hand-icon={branchIcons[branch]} disabled={locked||(branch==="pp"&&pp<100)}
    title={branch==="pp"&&pp<100?`PP ${Math.floor(pp)}/100，满槽后可选`:undefined}
    onClick={()=>{
      if(locked)return;
      setHandTurn({key:"",page:0,direction:0});
      lastCard.current=null;
      onEnter(branch);
    }}>
    <span className="command-entry-label">{label}</span>
  </button>);
  const rows=hand ? commandRows(menu.chosen?details:menu.branch?options:rootCards) : [];
  const cards=rows.filter(node=>isValidElement<HandCardProps>(node)&&node.type==="button");
  const accessory=rows.filter(node=>!cards.includes(node));
  const groups=new Map<string,typeof cards>();
  for(const card of cards) {
    const group=isValidElement<HandCardProps>(card)?card.props["data-hand-group"]??"":"";
    const entries=groups.get(group);
    if(entries)entries.push(card);
    else groups.set(group,[card]);
  }
  const showOrder=hand&&menu.chosen&&!!details;
  const handLimit=showOrder||menu.branch==="item"||(menu.branch==="pp"&&accessory.length===0)?5:8;
  const handPages=Array.from(groups,([label,entries])=>Array.from({length:Math.ceil(entries.length/handLimit)},(_,index)=>({
    label,cards:entries.slice(index*handLimit,(index+1)*handLimit),
  }))).flat();
  const pageIndex=Math.min(handTurn.key===handKey?handTurn.page:0,Math.max(0,handPages.length-1));
  const visibleHand=handPages[pageIndex];
  const pageCount=handPages.length;
  const showHand=hand&&!menu.chosen;
  const compactChoice=menu.branch==="defend"||menu.branch==="retreat";
  const backButton=compactChoice&&<button type="button" className="command-back" onClick={onBack}>返回<kbd aria-hidden="true">Q</kbd></button>;
  const moveHand=(step:-1|1)=>{
    setHandTurn(previous=>{
      const current=Math.min(previous.key===handKey?previous.page:0,Math.max(0,pageCount-1));
      const next=Math.max(0,Math.min(current+step,pageCount-1));
      return next===current?previous:{key:handKey,page:next,direction:step};
    });
  };
  const actions=useRef({onBack,onCycleBP,moveHand,useHandPages:showHand||showOrder});
  actions.current={onBack,onCycleBP,moveHand,useHandPages:showHand||showOrder};
  const choices=()=>Array.from(nav.current?.querySelectorAll<HTMLButtonElement>(
    '.battle-page-item:not([hidden]) .battle-page-entry > button:not(:disabled), .command-confirm-actions > button:not(:disabled), .command-hand-card:not(:disabled), .command-hand-notice button:not(:disabled), .command-hand-order > button:not(:disabled)',
  )??[]);
  useLayoutEffect(()=>{
    selected.current=null;
    if(locked)return;
    const buttons=choices();
    const previous=lastCard.current;
    const restored=showHand&&previous?.key===handKey
      ?buttons.find(button=>button.dataset.handCardId===previous.id)
      :undefined;
    (restored??buttons[0]??nav.current?.querySelector<HTMLElement>(".command-hand-pages"))?.focus({preventScroll:true});
  },[menu.owner,menu.branch,menu.chosen,locked,pageIndex]);
  useEffect(()=>{
    if(locked)return;
    const keydown=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
      const target=event.target instanceof Element?event.target:null;
      if(isEditingTarget(event.target)||target?.closest('[role="dialog"],.battle-status-popover'))return;
      if(target?.closest('[data-battle-pagination]')&&!nav.current?.contains(target))return;
      // Let the read-only dialogs retain their own keyboard and focus handling.
      if(document.querySelector('.battle-card-detail [role="dialog"]'))return;
      const focusedButton=target?.closest<HTMLButtonElement>("button");
      const inMenu=!!focusedButton&&!!nav.current?.contains(focusedButton);
      if(inMenu&&isConfirmKey(event.key)){
        event.preventDefault();
        return;
      }
      const action=commandKeyAction(event.key,hand);
      if(!action)return;
      if(action==="confirm"&&target?.closest("button,a")&&!nav.current?.contains(target))return;
      event.preventDefault();event.stopPropagation();
      if(event.repeat&&(action==="confirm"||action==="back"||action==="cycle-bp"))return;
      if(action==="back"){if(menu.branch)actions.current.onBack();return;}
      if(action==="cycle-bp"){actions.current.onCycleBP?.();return;}
      if(action==="previous-page"||action==="next-page"){
        const step=action==="previous-page"?-1:1;
        if(actions.current.useHandPages)actions.current.moveHand(step);
        else pages.current?.move(step);
        return;
      }
      const buttons=choices();
      const active=document.activeElement;
      const activeIndex=buttons.findIndex(button=>button===active);
      const current=activeIndex>=0?activeIndex:buttons.findIndex(button=>button===selected.current);
      if(action==="previous"||action==="next"){
        const index=nextCommandIndex(current,action==="previous"?-1:1,buttons.length);
        buttons[index]?.focus({preventScroll:true});
      }else{
        (inMenu?focusedButton:buttons[current]??buttons[0])?.click();
      }
    };
    window.addEventListener("keydown",keydown);
    return ()=>window.removeEventListener("keydown",keydown);
  },[hand,locked,menu.owner,menu.branch,menu.chosen]);
  const stepper=pageCount>1&&<div className="command-hand-pager">
    <button type="button" disabled={pageIndex===0} onClick={()=>moveHand(-1)} aria-label="战斗指令上一页" aria-keyshortcuts="W"><kbd>W</kbd> ‹</button>
    <span role="status" className="command-hand-page-label">{visibleHand?.label} {pageIndex+1} / {pageCount}</span>
    <button type="button" disabled={pageIndex===pageCount-1} onClick={()=>moveHand(1)} aria-label="战斗指令下一页" aria-keyshortcuts="S">› <kbd>S</kbd></button>
  </div>;
  return <nav ref={nav} className={`actor-command-menu battle-command-paged${hand?" battle-command-hand":""}`} aria-label="战斗指令" data-command-branch={menu.branch ?? "root"} data-confirming={menu.chosen || undefined}
    data-extra-choices={menu.chosen&&!!details || undefined}
    onFocusCapture={event=>{if(event.target instanceof HTMLButtonElement&&choices().includes(event.target))selected.current=event.target;}}>
    {!hand&&<CommandMenuChrome title={title??(menu.branch ? commandBranches.find(([branch])=>branch===menu.branch)?.[1] ?? "战斗指令" : "战斗指令")}
      meta={meta} shortcuts={menu.branch===null?[["W/S","选择"],["E","确认"]]:onCycleBP?[["F","增幅"],["Q","返回"]]:[["Q","返回"]]}
      onHelp={onHelp} onDetails={onDetails} />}
    <fieldset disabled={locked}>
    <div className="command-menu-body">
    {hand&&menu.chosen&&<div className="command-hand-confirm-heading">
      <strong>{title}</strong>{meta&&<small>{meta}</small>}
      {onDetails&&<button type="button" onClick={onDetails}>效果</button>}
      <button type="button" aria-label="操作说明" title="操作说明" onClick={onHelp}>?</button>
    </div>}
    {menu.chosen&&<div className="command-confirm-context">{context}</div>}
    {showOrder ? <div className="command-hand-order-line">
      <div className="command-hand-order" role="group" aria-label="次轮顺序选择">{visibleHand?.cards}</div>
      {stepper}
    </div> : showHand ? <div className="command-hand-pages" tabIndex={-1} data-battle-pagination="战斗指令" aria-label="战斗指令手牌">
      {compactChoice&&<div className="command-hand-notice" data-intent={menu.branch}>
        <strong>{menu.branch==="retreat"?"撤退":"防御"}</strong>{accessory}
        <div>
          {menu.branch==="retreat"&&backButton}
          {visibleHand?.cards}
          {menu.branch==="defend"&&backButton}
        </div>
      </div>}
      {!cards.length&&!compactChoice&&<div className="command-hand-accessory command-hand-empty">{accessory}</div>}
      {!compactChoice&&visibleHand&&<div className="command-hand-fan" key={`${handKey}:${pageIndex}`}
        onClickCapture={event=>{
          const button=(event.target as Element).closest<HTMLButtonElement>("[data-hand-card-id]");
          if(button&&!button.disabled&&button.dataset.handCardId)lastCard.current={key:handKey,id:button.dataset.handCardId};
        }} data-direction={handTurn.key===handKey?handTurn.direction:0}>
        {visibleHand.cards.map((card,index)=>{
          if(!isValidElement<HandCardProps>(card))return card;
          const distance=index-(visibleHand.cards.length-1)/2;
          const spread=distance/Math.max(1,(visibleHand.cards.length-1)/2);
          const shape={"--fan-angle":`${spread*8}deg`,"--fan-drop":`${spread**2*14}px`,
            "--fan-gather":`${-distance*19}px`} as CSSProperties;
          const icons=(card.props["data-hand-icon"]??"boost").split(" ");
          const medicine=card.props["data-hand-item"];
          return <div key={card.key??index} className="command-hand-slot" style={shape}>
            {cloneElement(card,{"data-hand-card-id":String(card.key??index),className:`command-hand-card ${card.props.className??""}`},
              <span className="command-hand-art" data-multiple={icons.length>1||undefined} aria-hidden="true">
                {medicine?<CampItemMark id={medicine}/>:icons.map((icon,position)=><span key={`${icon}:${position}`} className="command-hand-emblem" style={{maskImage:`url("/jrpg/assets/action-icons/${icon}.webp")`}}/>)}
              </span>,
              card.props["data-hand-tone"]==="ultimate"&&<span className="command-hand-stamp" aria-hidden="true">奥义</span>,
              card.props.disabled&&!locked&&<span className="command-hand-stamp command-hand-blocked" aria-hidden="true">不可用</span>,
              <span className="command-hand-label">{card.props.children}</span>)}
          </div>;
        })}
      </div>}
      <div className="command-hand-controls">
        {!compactChoice&&cards.length>0&&accessory.length>0&&<div className="command-hand-accessory">{title&&<strong>{title}</strong>}{accessory}</div>}
        {stepper}
        {pageCount===1&&visibleHand?.label&&<span role="status" className="command-hand-page-label">{visibleHand.label}</span>}
        {!compactChoice&&menu.branch&&<button type="button" onClick={onBack}><kbd>Q</kbd> 返回</button>}
        {!compactChoice&&cards.length>0&&<span><kbd>A</kbd><kbd>D</kbd> 选牌</span>}
        {!compactChoice&&cards.length>0&&<span><kbd>E</kbd> 确认</span>}
        {onDetails&&<button type="button" onClick={onDetails}>效果</button>}
        <button type="button" aria-label="操作说明" title="操作说明" onClick={onHelp}>?</button>
      </div>
    </div> : (!menu.chosen||details)&&<BattlePages ref={pages} label="战斗指令" limit={menu.chosen?3:6} compactControls pageKeys={false} disabled={locked} resetKey={`${menu.owner}:${menu.branch}:${menu.chosen}`}>
    {menu.branch===null ? rootCards : <>
      {commandRows(menu.chosen?details:options)}
      {!menu.chosen&&<button type="button" className="command-back" aria-keyshortcuts="Q" onClick={onBack}>返回</button>}
    </>}
    </BattlePages>}
    {menu.chosen&&<div className="command-confirm-footer">
      {warning&&<p className="command-warning" role="status">{warning}</p>}
      <div className="command-confirm-actions">
        <button type="button" className="primary" aria-keyshortcuts="E" disabled={locked||confirmDisabled||!!warning} onClick={onConfirm}>确认<kbd aria-hidden="true">E</kbd></button>
        <button type="button" className="command-back" aria-keyshortcuts="Q" onClick={onBack}>返回</button>
      </div>
    </div>}
    </div>
    </fieldset>
  </nav>;
}
