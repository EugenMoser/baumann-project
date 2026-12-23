"use client";

import type { ReactNode } from "react";
import { articleAnchorId } from "@/lib/catalog/anchors";
import { useSelection } from "./color-selection";

// A click anywhere in the row selects the article; the radio in the row header
// is the keyboard and screen reader path. A lone article has nothing to choose
// and keeps the :target highlight of an exact search hit.
export function ArticleRow({
  articleNumber,
  selectable,
  children,
}: {
  articleNumber: string;
  selectable: boolean;
  children: ReactNode;
}) {
  const selection = useSelection();
  const active = selectable && selection !== null;
  const selected = active && selection.article === articleNumber;

  function onClick() {
    // Marking a number to copy it ends in a click as well.
    if (window.getSelection()?.isCollapsed === false) return;
    selection?.selectArticle(articleNumber);
  }

  return (
    <tr
      id={articleAnchorId(articleNumber)}
      data-selected={selected ? "" : undefined}
      onClick={active ? onClick : undefined}
      className={`group scroll-mt-24 align-top data-selected:bg-accent-soft ${active ? "cursor-pointer not-data-selected:hover:bg-surface" : "target:bg-accent-soft"}`}
    >
      {children}
    </tr>
  );
}

export function ArticleChoice({
  articleNumber,
  groupName,
  selectable,
}: {
  articleNumber: string;
  groupName: string;
  selectable: boolean;
}) {
  const selection = useSelection();
  if (!selectable || !selection) return articleNumber;
  return (
    <label className="flex cursor-pointer items-center gap-2.5">
      <input
        type="radio"
        name={groupName}
        value={articleNumber}
        checked={selection.article === articleNumber}
        onChange={() => selection.selectArticle(articleNumber)}
        className="size-4 shrink-0 accent-accent-strong"
      />
      {articleNumber}
    </label>
  );
}
