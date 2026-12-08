import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectIconButton } from "@/tests/fixtures/icon-button";
import { ArticleDialog } from "./article-dialog";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
const noop = async <S,>(s: S) => s;
const article = {
  id: 9,
  articleNumber: "99010",
  name: "Testkeil 8 mm",
  description: null,
  note: null,
  materialId: null,
  materialNote: null,
  sortOrder: 0,
  attributes: [],
  packaging: [],
};

describe("ArticleDialog (SC-9)", () => {
  it("makes the article number read-only when editing", () => {
    render(
      <ArticleDialog
        action={noop}
        productId={1}
        article={article}
        attributes={[]}
        materials={[]}
      />
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Artikel 99010 bearbeiten" })
    );
    expect(screen.getByLabelText("Artikelnummer")).toHaveAttribute("readonly");
  });
  it("lets the number be typed when creating", () => {
    render(
      <ArticleDialog
        action={noop}
        productId={1}
        article={null}
        attributes={[]}
        materials={[]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Artikel hinzufügen" }));
    expect(screen.getByLabelText("Artikelnummer")).not.toHaveAttribute(
      "readonly"
    );
  });
});

describe("ArticleDialog buttons", () => {
  const renderDialog = (withArticle: boolean) =>
    render(
      <ArticleDialog
        action={noop}
        productId={1}
        article={withArticle ? article : null}
        attributes={[]}
        materials={[]}
      />
    );

  it("renders the edit trigger as an icon-only button with name and tooltip", () => {
    renderDialog(true);
    expectIconButton(
      screen.getByRole("button", { name: "Artikel 99010 bearbeiten" }),
      "Artikel 99010 bearbeiten"
    );
  });

  it("keeps the text on the create trigger", () => {
    renderDialog(false);
    expect(
      screen.getByRole("button", { name: "Artikel hinzufügen" })
    ).toHaveTextContent("Artikel hinzufügen");
  });

  it("renders the packaging unit remove button as an icon-only button", () => {
    renderDialog(false);
    fireEvent.click(screen.getByRole("button", { name: "Artikel hinzufügen" }));
    expectIconButton(
      screen.getByRole("button", { name: "Einheit 1 entfernen" }),
      "Einheit 1 entfernen"
    );
  });

  it("keeps the text on the add-unit button", () => {
    renderDialog(false);
    fireEvent.click(screen.getByRole("button", { name: "Artikel hinzufügen" }));
    expect(
      screen.getByRole("button", { name: "Weitere Einheit" })
    ).toHaveTextContent("Weitere Einheit");
  });
});
