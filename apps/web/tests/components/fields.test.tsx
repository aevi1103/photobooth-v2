import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { ColorCode } from "@/components/color-code";
import { SliderRow } from "@/components/slider-row";
import { ToggleChoice } from "@/components/toggle-choice";

function Shadow() {
  const [value, setValue] = useState(1);
  return (
    <SliderRow name="Shadow" value={value} min={-2} max={4} step={1} whole onChange={setValue} />
  );
}

test("a typed value is used only when it is valid", async () => {
  const user = userEvent.setup();
  render(<Shadow />);
  const box = screen.getByLabelText("Shadow value");
  expect(box).toHaveValue("+1");
  await user.clear(box);
  await user.type(box, "9");
  expect(screen.getByRole("alert")).toHaveTextContent("Use -2 to 4");
  expect(box).toHaveAccessibleDescription("Use -2 to 4");
  await user.tab();
  expect(box).toHaveValue("+1");
  expect(screen.queryByRole("alert")).toBeNull();
  await user.clear(box);
  await user.type(box, "3{Enter}");
  expect(box).toHaveValue("+3");
});

test("a color code is used once it has six digits", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<ColorCode color="#ffffff" errorId="error" onChange={onChange} />);
  const box = screen.getByLabelText("Color code");
  await user.clear(box);
  await user.type(box, "#C7003");
  expect(screen.getByRole("alert")).toBeVisible();
  expect(onChange).not.toHaveBeenCalled();
  await user.type(box, "6");
  expect(onChange).toHaveBeenCalledExactlyOnceWith("#c70036");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a choice cannot be switched off by touching it again", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const options = { dark: "Dark", light: "Light" };
  render(
    <ToggleChoice name="Mode" value="dark" options={options} className="" onChange={onChange} />,
  );
  await user.click(screen.getByRole("button", { name: "Dark" }));
  expect(onChange).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Light" }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith("light");
});
