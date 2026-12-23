import type { VariantMatrix } from "@/lib/catalog/variants";
import { SelectedResult } from "./color-selection";

// Repeats the result of the selection block below the article table, where a
// row click would otherwise change a number that is out of view.
export function SelectionBar({
  byArticle,
}: {
  byArticle: VariantMatrix["byArticle"];
}) {
  return (
    <section
      aria-label="Ausgewählter Artikel"
      className="flex flex-col border border-line sm:flex-row"
    >
      <SelectedResult
        byArticle={byArticle}
        label="Ausgewählt"
        announce={false}
      />
    </section>
  );
}
