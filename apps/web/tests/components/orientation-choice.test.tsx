import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { OrientationChoice } from "@/features/staff/components/orientation-choice";

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

test("landscape asks nothing about the camera", () => {
  const onChange = vi.fn();
  render(<OrientationChoice orientation="landscape" onChange={onChange} />);
  expect(screen.getByRole("button", { name: "Landscape" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("group", { name: "Camera mount" })).toBeNull();
  press("Portrait");
  expect(onChange).toHaveBeenCalledExactlyOnceWith("portrait");
});

test("a portrait photo comes from a level camera or one on its side", () => {
  const onChange = vi.fn();
  render(<OrientationChoice orientation="portrait-left" onChange={onChange} />);
  expect(screen.getByRole("button", { name: "Portrait" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "On its left side" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  for (const name of ["Level", "On its right side", "Landscape"]) press(name);
  expect(onChange.mock.calls).toEqual([["portrait"], ["portrait-right"], ["landscape"]]);
});
