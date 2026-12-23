import { useId } from "react";
import {
  distinguishingColumns,
  formatAttributeValue,
} from "@/lib/catalog/attribute-summary";
import type { ArticleView, Material } from "@/lib/catalog/types";
import { ArticleChoice, ArticleRow } from "./article-row";

const number = new Intl.NumberFormat("de-DE");

// Separate borders: collapsed borders vanish under the sticky first column.
const HEAD =
  "border-b border-ink px-3 py-2.5 font-mono text-xs font-medium uppercase tracking-wider whitespace-nowrap";
const CELL = "border-b border-line px-3 py-2.5";
// D6: the article number column stays visible while the table scrolls; the
// row highlight (selection, or :target for a lone article) also covers the
// sticky cell.
const STICKY = "sticky left-0";
const STICKY_CELL =
  "bg-paper group-data-selected:bg-accent-soft group-data-selected:shadow-[inset_3px_0_0] group-data-selected:shadow-accent";
const STICKY_HOVER = "group-not-data-selected:group-hover:bg-surface";
const STICKY_TARGET =
  "group-target:bg-accent-soft group-target:shadow-[inset_3px_0_0] group-target:shadow-accent";

// D4: shown when it adds something to the product material.
function ownMaterial(article: ArticleView, productMaterial: Material | null) {
  return article.material?.code !== productMaterial?.code ||
    article.materialNote
    ? article.material
    : null;
}

export function ArticleTable({
  productName,
  articles,
  productMaterial,
}: {
  productName: string;
  articles: ArticleView[];
  productMaterial: Material | null;
}) {
  const groupName = useId();
  const columns = distinguishingColumns(articles);
  const selectable = articles.length > 1;
  // A column that only repeats the product name in every row says nothing.
  const showName = articles.some(
    (a) =>
      (a.name !== null && a.name !== productName) ||
      a.note ||
      a.description ||
      ownMaterial(a, productMaterial)
  );
  return (
    <div
      role="region"
      aria-label={`Artikel von ${productName}`}
      tabIndex={0}
      className="overflow-x-auto"
    >
      <table className="w-full border-separate border-spacing-0 text-left text-sm">
        <caption className="sr-only">Artikel von {productName}</caption>
        <thead className="bg-surface text-muted">
          <tr>
            <th scope="col" className={`${HEAD} ${STICKY} bg-surface`}>
              Art.-Nr.
            </th>
            {showName && (
              <th scope="col" className={HEAD}>
                Bezeichnung
              </th>
            )}
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={`${HEAD} ${c.numeric ? "text-right" : ""}`}
              >
                {c.label}
              </th>
            ))}
            <th scope="col" className={HEAD}>
              Verpackungseinheit
            </th>
          </tr>
        </thead>
        <tbody>
          {articles.map((a) => {
            const material = ownMaterial(a, productMaterial);
            return (
              <ArticleRow
                key={a.articleNumber}
                articleNumber={a.articleNumber}
                selectable={selectable}
              >
                <th
                  scope="row"
                  className={`${CELL} ${STICKY} ${STICKY_CELL} ${selectable ? STICKY_HOVER : STICKY_TARGET} whitespace-nowrap font-mono font-semibold`}
                >
                  <ArticleChoice
                    articleNumber={a.articleNumber}
                    groupName={groupName}
                    selectable={selectable}
                  />
                </th>
                {showName && (
                  <td className={`${CELL} min-w-32 sm:min-w-48`}>
                    <span className="block">{a.name ?? productName}</span>
                    {material && (
                      <span className="block text-xs text-muted">
                        Material: {material.code}
                        {a.materialNote ? `, ${a.materialNote}` : ""}
                      </span>
                    )}
                    {a.note && (
                      <span className="block text-xs text-muted">{a.note}</span>
                    )}
                    {a.description && (
                      <span className="block text-xs text-muted">
                        {a.description}
                      </span>
                    )}
                  </td>
                )}
                {columns.map((c) => {
                  const attr = a.attributes.find((x) => x.key === c.key);
                  return (
                    <td
                      key={c.key}
                      className={`${CELL} whitespace-nowrap ${c.numeric ? "text-right tabular-nums" : ""}`}
                    >
                      {attr ? formatAttributeValue(attr.value, attr.unit) : "–"}
                    </td>
                  );
                })}
                <td className={CELL}>
                  {a.packaging.length > 0
                    ? a.packaging
                        .map(
                          (p) =>
                            `${number.format(p.quantity)} ${p.label ?? "Stück"}`
                        )
                        .join(" / ")
                    : "–"}
                </td>
              </ArticleRow>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
