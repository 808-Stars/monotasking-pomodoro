import {useEffect} from 'react';
import {isEditingTarget} from '../../presentation/keyboard.ts';

const pagerSelector='[data-page-count]';
const pagerControls=':scope > .page-turns';
const clippingContainer='.book-page-viewport,.modal-content';

function visibleWithin(node:HTMLElement,scope:HTMLElement){
 if(!node.isConnected||!scope.contains(node)||node.closest('[hidden],[inert],[aria-hidden="true"],details:not([open])'))return false;
 const rect=node.getBoundingClientRect();
 if(!rect.width||!rect.height||getComputedStyle(node).visibility==='hidden')return false;
 const overlaps=(box:DOMRect)=>rect.right>box.left&&rect.left<box.right&&rect.bottom>box.top&&rect.top<box.bottom;
 if(!overlaps(scope.getBoundingClientRect()))return false;
 for(let parent=node.parentElement;parent&&parent!==scope;parent=parent.parentElement){
  if(parent.matches(clippingContainer)&&!overlaps(parent.getBoundingClientRect()))return false;
 }
 return true;
}

function isUsableCampPager(node: HTMLElement | null, root: HTMLElement) {
 if (node === null || !(Number(node.dataset.pageCount) > 1)) return false;
 const controls = node.querySelector<HTMLElement>(pagerControls);
 return controls !== null && visibleWithin(controls, root);
}

export function findVisibleCampPager(root: HTMLElement) {
 return Array.from(root.querySelectorAll<HTMLElement>(pagerSelector)).find(node => isUsableCampPager(node, root));
}

/** One camp-wide owner, independent of focus being inside a pager. */
export function useCampPagination(enabled:boolean){
 useEffect(()=>{
  if(!enabled)return;
  let previousScope:HTMLElement|null=null,lastPager:HTMLElement|null=null;
  const scope=()=>document.querySelector<HTMLElement>('[data-camp-window]')
   ??document.querySelector<HTMLElement>('.camp-layout #camp-navigation')
   ??document.querySelector<HTMLElement>('.camp-layout');
  const nearest=(target:EventTarget|null,root:HTMLElement)=>{
   for(let node=target instanceof Element?target.closest<HTMLElement>(pagerSelector):null;node&&root.contains(node);node=node.parentElement?.closest<HTMLElement>(pagerSelector)??null){
    if(isUsableCampPager(node,root))return node;
   }
   return null;
  };
  const currentScope=()=>{
   const root=scope();if(root!==previousScope){previousScope=root;lastPager=null;}return root;
  };
  const remember=(event:Event)=>{
   const root=currentScope();if(!root)return;
   const pager=nearest(event.target,root);if(pager)lastPager=pager;
  };
  const key=(event:KeyboardEvent)=>{
   if(event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||isEditingTarget(event.target))return;
   const name=event.key.toLowerCase();
   const step=name==='a'||name==='arrowleft'?-1:name==='d'||name==='arrowright'?1:0;
   if(!step)return;
   const root=currentScope();if(!root)return;
   const pager=nearest(event.target,root)??(isUsableCampPager(lastPager,root)?lastPager:null)??findVisibleCampPager(root);
   if(!pager)return;
   // Consume even at a page boundary: never fall through into another column.
   event.preventDefault();event.stopImmediatePropagation();lastPager=pager;
   const button=pager.querySelector<HTMLButtonElement>(`${pagerControls} button[data-page-step="${step}"]`);
   if(button&&!button.disabled)button.click();
  };
  document.addEventListener('keydown',key,true);
  document.addEventListener('focusin',remember,true);
  document.addEventListener('pointerdown',remember,true);
  return()=>{
   document.removeEventListener('keydown',key,true);
   document.removeEventListener('focusin',remember,true);
   document.removeEventListener('pointerdown',remember,true);
  };
 },[enabled]);
}
