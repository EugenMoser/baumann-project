import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FormState } from "@/lib/admin/form";
import { expectIconButton } from "@/tests/fixtures/icon-button";
import { DeleteRecordButton } from "./delete-record-button";

const props = {
  id: 12,
  title: "Kategorie löschen?",
  description: "Die Kategorie wird endgültig gelöscht.",
  buttonLabel: "Kategorie löschen",
};
const idle: FormState<null> = {
  status: "idle",
  values: null,
  fieldErrors: {},
  formError: null,
};

describe("DeleteRecordButton", () => {
  it("opens the dialog and submits the id on confirmation", async () => {
    const action = vi.fn<
      (p: FormState<null>, fd: FormData) => Promise<FormState<null>>
    >(async () => idle);
    render(<DeleteRecordButton action={action} {...props} />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Kategorie löschen" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "Die Kategorie wird endgültig gelöscht."
    );
    fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const submitted = action.mock.calls[0]?.[1];
    expect(submitted?.get("id")).toBe("12");
  });

  it("shows the refusal from the action as an alert", async () => {
    const action = vi.fn(async (): Promise<FormState<null>> => ({
      ...idle,
      status: "error",
      formError: "Die Kategorie enthält noch Produkte.",
    }));
    render(<DeleteRecordButton action={action} {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Kategorie löschen" }));
    fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Die Kategorie enthält noch Produkte."
    );
  });

  it("does not submit when the dialog is cancelled", () => {
    const action = vi.fn(async () => idle);
    render(<DeleteRecordButton action={action} {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Kategorie löschen" }));
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(action).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("closes the dialog once the action reports saved", async () => {
    const action = vi.fn(async (): Promise<FormState<null>> => ({
      ...idle,
      status: "saved",
    }));
    render(<DeleteRecordButton action={action} {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Kategorie löschen" }));
    fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(action).toHaveBeenCalledTimes(1);
  });
});

describe("DeleteRecordButton trigger", () => {
  const record = {
    ...props,
    title: "Farbe löschen?",
    description: "„weiß“ wird endgültig gelöscht.",
    buttonLabel: "Farbe „weiß“ löschen",
  };

  it("renders as an icon-only button with the record in its name when iconOnly", () => {
    render(
      <DeleteRecordButton action={async () => idle} {...record} iconOnly />
    );
    expectIconButton(
      screen.getByRole("button", { name: "Farbe „weiß“ löschen" }),
      "Farbe „weiß“ löschen"
    );
  });

  it("still opens the confirmation dialog from the icon button", () => {
    render(
      <DeleteRecordButton action={async () => idle} {...record} iconOnly />
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Farbe „weiß“ löschen" })
    );
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "„weiß“ wird endgültig gelöscht."
    );
    expect(
      screen.getByRole("button", { name: "Endgültig löschen" })
    ).toHaveTextContent("Endgültig löschen");
  });

  it("keeps the visible text without iconOnly", () => {
    render(<DeleteRecordButton action={async () => idle} {...props} />);
    const trigger = screen.getByRole("button", { name: "Kategorie löschen" });
    expect(trigger).toHaveTextContent("Kategorie löschen");
    expect(trigger.querySelector("svg")).toBeNull();
  });
});
