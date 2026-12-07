import { useEffect, useRef, useState } from "react";
import { findVisibleCampPager } from "./useCampPagination.ts";

export default function CampWindowFootnote({ scene }: { scene: string }) {
  const footer = useRef<HTMLElement>(null);
  const [hasPages, setHasPages] = useState(false);

  useEffect(() => {
    const dialog = footer.current?.closest<HTMLElement>("[data-camp-window]");
    const content = dialog?.querySelector<HTMLElement>(".modal-content");
    if (!dialog || !content) return;

    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setHasPages(Boolean(findVisibleCampPager(dialog))));
    };
    const mutations = new MutationObserver(update);
    mutations.observe(content, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-page-count", "data-page-index", "open", "inert", "hidden", "aria-hidden"],
    });
    const resize = new ResizeObserver(update);
    resize.observe(content);
    update();
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      resize.disconnect();
    };
  }, []);

  return <footer ref={footer} className="camp-window-footnote">
    <span>{scene} · 灯火之内</span>
    <span className="camp-window-shortcuts">
      {hasPages && <><span><kbd>A / ←</kbd> 上一页</span><span><kbd>D / →</kbd> 下一页</span></>}
      <span><kbd>Backspace</kbd> 返回</span>
    </span>
  </footer>;
}
