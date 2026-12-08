import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

export const selectClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground";

export function describedBy(
  id: string,
  error?: string,
  hint?: string
): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(
    Boolean
  );
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export function Field(props: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  /** Shown next to the label, outside of it (keeps the control's name). */
  badge?: ReactNode;
  children: ReactNode;
}) {
  const { id, label, error, hint, badge, children } = props;
  return (
    <div className="grid gap-1.5">
      {badge ? (
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={id}>{label}</Label>
          {badge}
        </div>
      ) : (
        <Label htmlFor={id}>{label}</Label>
      )}
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Pinned, compact actions column of the admin tables: stays visible when the
 * table scrolls sideways. The opaque background mirrors TableRow's hover (only
 * on hover-capable devices), expanded and selected states and fades like the
 * row. With collapsed borders the opaque cell hides the row's bottom border,
 * so an inset shadow in the border colour redraws it; the last body row has no
 * border and therefore no shadow.
 */
export const actionsCellClass =
  "sticky right-0 w-px bg-background whitespace-nowrap shadow-[inset_0_-1px_0_var(--color-border)] transition-colors [tbody_tr:last-child_&]:shadow-none [@media(hover:hover)]:[tr:hover_&]:bg-surface [tr:has([aria-expanded=true])_&]:bg-surface [tr[data-state=selected]_&]:bg-surface";
