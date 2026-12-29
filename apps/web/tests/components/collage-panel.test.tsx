import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { CollagePanel } from "@/features/collage/components/collage-panel";
import { DEFAULT_COLLAGE } from "@/features/collage/constants/collage";
import type { Collage } from "@/features/collage/types/collage";

vi.mock("@/features/collage/components/collage-sample", () => ({ CollageSample: () => null }));

const ID = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11";
const onChange = vi.fn();
const onSignedOut = vi.fn();

function Panel({ background }: { background: string | null }) {
  const [collage, setCollage] = useState<Collage>({ ...DEFAULT_COLLAGE, background });
  return (
    <CollagePanel
      collage={collage}
      title=""
      font="inter"
      photoId={undefined}
      onChange={(next) => {
        onChange(next);
        setCollage(next);
      }}
      onSignedOut={onSignedOut}
    />
  );
}

async function pick(name: "Photo" | "Color") {
  await userEvent.click(screen.getByRole("combobox", { name: "Background" }));
  await userEvent.click(await screen.findByRole("option", { name }));
}

const choose = () =>
  userEvent.upload(
    screen.getByLabelText("Choose image"),
    new File(["x"], "flowers.png", { type: "image/png" }),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test("a background photo takes the place of the color, in the size for prints", async () => {
  const fetch = vi.fn(async () => Response.json({ id: ID }));
  vi.stubGlobal("fetch", fetch);
  render(<Panel background={null} />);
  expect(screen.getByLabelText("Color code")).toBeVisible();
  await pick("Photo");
  expect(screen.queryByLabelText("Color code")).toBeNull();
  await choose();
  expect(fetch).toHaveBeenCalledWith("/api/staff/event-image?large=true", expect.anything());
  expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_COLLAGE, background: ID });
});

test("going back to a color removes the background photo", async () => {
  render(<Panel background={ID} />);
  expect(screen.queryByLabelText("Color code")).toBeNull();
  await pick("Color");
  expect(onChange).toHaveBeenLastCalledWith(DEFAULT_COLLAGE);
  expect(screen.getByLabelText("Color code")).toBeVisible();
});

test("an expired sign-in while adding a background asks for the PIN", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({}, { status: 401 })),
  );
  render(<Panel background={null} />);
  await pick("Photo");
  await choose();
  expect(onSignedOut).toHaveBeenCalledOnce();
  expect(onChange).not.toHaveBeenCalled();
});
