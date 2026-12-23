import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeProductPage } from "@/lib/catalog/fixtures";
import { buildVariantMatrix } from "@/lib/catalog/variants";
import { ArticleTable } from "./article-table";
import { SelectionProvider } from "./color-selection";
import { SelectionBar } from "./selection-bar";

describe("ArticleTable (FR-4, SC-4)", () => {
  const page = makeProductPage();

  function renderTable(articles = page.articles) {
    const p = makeProductPage({ articles });
    render(
      <ArticleTable
        productName={p.name}
        articles={articles}
        productMaterial={p.material}
      />
    );
  }

  it("renders one row per article with anchor, attributes, note and packaging", () => {
    renderTable();
    const table = screen.getByRole("table");
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((h) => h.textContent)
    ).toEqual(["Art.-Nr.", "Bezeichnung", "Höhe", "Verpackungseinheit"]);
    const slashRow = document.getElementById("artikel-99211-80");
    expect(slashRow).not.toBeNull();
    expect(slashRow).toHaveTextContent("10,5 mm");
    expect(slashRow).toHaveTextContent("mit Bohrung");
    expect(slashRow).toHaveTextContent("Testkeil"); // falls back to the product name
    expect(document.getElementById("artikel-99010")).toHaveTextContent(
      "100 Stück"
    );
  });

  it("has an attribute column instead of a combined Merkmale column", () => {
    renderTable();
    const headers = screen
      .getAllByRole("columnheader")
      .map((h) => h.textContent);
    expect(headers).toContain("Höhe");
    expect(headers).not.toContain("Merkmale");
  });

  it("shows a dash for an article without the attribute", () => {
    const [first, second] = page.articles;
    renderTable([
      first,
      {
        ...second,
        attributes: [],
        packaging: [{ quantity: 50, label: null }],
      },
    ]);
    const row = document.getElementById("artikel-99211-80");
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText("–")).toBeInTheDocument();
  });

  it("right-aligns numeric attribute cells", () => {
    renderTable();
    expect(screen.getByRole("cell", { name: "8 mm" })).toHaveClass(
      "text-right"
    );
  });

  it("shows the article material only when it differs from the product material", () => {
    const [first, second] = page.articles;
    renderTable([
      { ...first, material: { code: "PA-6", name: "Polyamid 6" } },
      {
        ...second,
        material: { code: "POM", name: "Polyoxymethylen" },
        materialNote: "gefüllt",
      },
    ]);
    expect(document.getElementById("artikel-99010")).not.toHaveTextContent(
      "Material:"
    );
    expect(document.getElementById("artikel-99211-80")).toHaveTextContent(
      "Material: POM, gefüllt"
    );
  });

  it("keeps an article material note even when the code matches the product", () => {
    const [first, second] = page.articles;
    renderTable([
      {
        ...first,
        material: { code: "PA-6", name: "Polyamid 6" },
        materialNote: "glasfaserverstärkt",
      },
      { ...second, material: { code: "PA-6", name: "Polyamid 6" } },
    ]);
    expect(document.getElementById("artikel-99010")).toHaveTextContent(
      "Material: PA-6, glasfaserverstärkt"
    );
    expect(document.getElementById("artikel-99211-80")).not.toHaveTextContent(
      "Material:"
    );
  });

  it("wraps the table in a labelled, focusable region", () => {
    renderTable();
    const region = screen.getByRole("region", {
      name: `Artikel von ${page.name}`,
    });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(within(region).getByRole("table")).toBeInTheDocument();
  });
});

describe("ArticleTable columns (4b D4, correction 2026-12-23)", () => {
  const [first, second] = makeProductPage().articles;
  const headers = () =>
    screen.getAllByRole("columnheader").map((h) => h.textContent);
  const renderArticles = (articles: (typeof first)[]) =>
    render(
      <ArticleTable
        productName="Testkeil"
        articles={articles}
        productMaterial={null}
      />
    );

  it("drops the name column when it would only repeat the product name", () => {
    renderArticles([
      { ...first, name: null },
      { ...second, name: "Testkeil", note: null },
    ]);
    expect(headers()).toEqual(["Art.-Nr.", "Höhe", "Verpackungseinheit"]);
  });

  it("keeps the name column for a note, description or own material", () => {
    const plain = { ...first, name: null };
    const pom = { code: "POM", name: "Polyoxymethylen" };
    for (const extra of [
      { note: "mit Bohrung" },
      { description: "Langloch" },
      { material: pom },
    ]) {
      const { unmount } = renderArticles([
        plain,
        { ...second, name: null, note: null, ...extra },
      ]);
      expect(headers()).toContain("Bezeichnung");
      unmount();
    }
  });

  it("drops a measure that is the same for every article", () => {
    const width = {
      key: "width",
      label: "Breite",
      unit: "mm",
      value: 20,
      sortOrder: 1,
    };
    renderArticles([
      { ...first, attributes: [...first.attributes, width] },
      { ...second, attributes: [...second.attributes, width] },
    ]);
    expect(headers()).toContain("Höhe");
    expect(headers()).not.toContain("Breite");
  });
});

describe("ArticleTable selection (4b D4, correction 2026-12-23)", () => {
  const page = makeProductPage();
  const matrix = buildVariantMatrix(page);

  function renderSelectable(articles = page.articles) {
    render(
      <SelectionProvider
        defaultColor={matrix.defaultKey}
        articles={articles.map((a) => a.articleNumber)}
      >
        <ArticleTable
          productName={page.name}
          articles={articles}
          productMaterial={page.material}
        />
        <SelectionBar byArticle={matrix.byArticle} />
      </SelectionProvider>
    );
  }
  const radio = (name: string) => screen.getByRole("radio", { name });
  const bar = () =>
    screen.getByRole("region", { name: "Ausgewählter Artikel" });

  afterEach(() => vi.restoreAllMocks());

  it("starts on the first article", () => {
    renderSelectable();
    expect(radio("99010")).toBeChecked();
    expect(bar()).toHaveTextContent("99010 - 1");
  });

  it("a click anywhere in a row selects its article", () => {
    renderSelectable();
    fireEvent.click(screen.getByRole("cell", { name: "10,5 mm" }));
    expect(radio("99211/80")).toBeChecked();
    expect(radio("99010")).not.toBeChecked();
    expect(document.getElementById("artikel-99211-80")).toHaveAttribute(
      "data-selected"
    );
    expect(document.getElementById("artikel-99010")).not.toHaveAttribute(
      "data-selected"
    );
    expect(bar()).toHaveTextContent("99211/80 - 1");
    expect(
      within(bar())
        .getByRole("link", { name: /Anfrage stellen/ })
        .getAttribute("href")
    ).toContain("bestellnummer=99211%2F80%20-%201");
  });

  it("the radio itself selects the article", () => {
    renderSelectable();
    fireEvent.click(radio("99211/80"));
    expect(radio("99211/80")).toBeChecked();
  });

  it("marking text in a row does not change the selection", () => {
    renderSelectable();
    vi.spyOn(window, "getSelection").mockReturnValue({
      isCollapsed: false,
    } as Selection);
    fireEvent.click(screen.getByRole("cell", { name: "10,5 mm" }));
    expect(radio("99010")).toBeChecked();
  });

  it("offers no choice for a single article", () => {
    renderSelectable(page.articles.slice(0, 1));
    expect(screen.queryByRole("radio")).toBeNull();
    expect(document.getElementById("artikel-99010")).not.toHaveAttribute(
      "data-selected"
    );
  });
});
