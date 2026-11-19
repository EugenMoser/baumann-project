import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ArticleEditItem, EditorOptions } from "@/lib/admin/products";
import { expectIconButton } from "@/tests/fixtures/icon-button";
import { ArticleSection } from "./article-section";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
const noop = async <S,>(s: S) => s;

const options: EditorOptions = {
  categories: [],
  materials: [],
  colors: [],
  attributes: [
    {
      id: 1,
      key: "width",
      label: "Breite",
      unit: "mm",
      dataType: "decimal",
      sortOrder: 0,
    },
    {
      id: 2,
      key: "height",
      label: "Höhe",
      unit: "mm",
      dataType: "decimal",
      sortOrder: 1,
    },
    {
      id: 3,
      key: "surface",
      label: "Oberfläche",
      unit: null,
      dataType: "text",
      sortOrder: 2,
    },
  ],
};

const article: ArticleEditItem = {
  id: 9,
  articleNumber: "99010",
  name: "Testkeil 8 mm",
  description: null,
  note: null,
  materialId: null,
  materialNote: null,
  sortOrder: 0,
  attributes: [
    { attributeId: 1, valueDecimal: 8, valueText: null },
    { attributeId: 2, valueDecimal: 12.5, valueText: null },
    { attributeId: 3, valueDecimal: null, valueText: "glatt" },
  ],
  packaging: [
    { quantity: 100, label: null },
    { quantity: 500, label: null },
  ],
};

function renderSection(articles: ArticleEditItem[] = [article]) {
  render(
    <ArticleSection
      productId={1}
      articles={articles}
      categoryAttributeIds={[1, 2, 3]}
      options={options}
      saveAction={noop}
      deleteAction={noop}
    />
  );
}

describe("ArticleSection row actions", () => {
  it("renders the edit action as an icon-only button with name and tooltip", () => {
    renderSection();
    expectIconButton(
      screen.getByRole("button", { name: "Artikel 99010 bearbeiten" }),
      "Artikel 99010 bearbeiten"
    );
  });

  it("renders the delete action as an icon-only button with name and tooltip", () => {
    renderSection();
    expectIconButton(
      screen.getByRole("button", { name: "Artikel 99010 löschen" }),
      "Artikel 99010 löschen"
    );
  });

  it("keeps the text on the create button", () => {
    renderSection();
    expect(
      screen.getByRole("button", { name: "Artikel hinzufügen" })
    ).toHaveTextContent("Artikel hinzufügen");
  });

  it("keeps the actions column header for screen readers only", () => {
    renderSection();
    expect(
      screen.getByRole("columnheader", { name: "Aktionen" })
    ).toBeInTheDocument();
  });
});

describe("ArticleSection attributes", () => {
  it("renders each attribute as its own list item", () => {
    renderSection();
    const row = screen.getByRole("row", { name: /99010/ });
    const items = within(row).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      "Breite 8 mm",
      "Höhe 12,5 mm",
      "Oberfläche glatt",
    ]);
  });

  it("renders no list for an article without attributes", () => {
    renderSection([{ ...article, attributes: [] }]);
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("keeps number and packaging in their own cells", () => {
    renderSection();
    const row = screen.getByRole("row", { name: /99010/ });
    const cells = within(row).getAllByRole("cell");
    expect(cells[0]).toHaveTextContent("99010");
    expect(cells[3]).toHaveTextContent("100 / 500");
  });
});
