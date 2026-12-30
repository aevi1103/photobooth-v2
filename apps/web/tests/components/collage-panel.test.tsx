import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { CollagePanel } from "@/features/collage/components/collage-panel";
import { DEFAULT_COLLAGE } from "@/features/collage/constants/collage";
import type { Collage } from "@/features/collage/types/collage";

vi.mock("@/features/collage/components/collage-sample", () => ({ CollageSample: () => null }));

const prepareFrame = vi.hoisted(() => vi.fn());
vi.mock("@/features/collage/lib/frame", () => ({ prepareFrame }));

const COLLAGE: Collage = { ...DEFAULT_COLLAGE, enabled: true };
const ID = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11";
const onChange = vi.fn();
const onSignedOut = vi.fn();

function Panel({ background, enabled = true }: { background: string | null; enabled?: boolean }) {
  const [collage, setCollage] = useState<Collage>({ ...COLLAGE, background, enabled });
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

async function pick(name: string) {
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
  expect(onChange).toHaveBeenLastCalledWith({ ...COLLAGE, background: ID });
});

test("going back to a color removes the background photo", async () => {
  render(<Panel background={ID} />);
  expect(screen.queryByLabelText("Color code")).toBeNull();
  await pick("Color");
  expect(onChange).toHaveBeenLastCalledWith(COLLAGE);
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

test("a frame replaces the strip settings, and its boxes set the number of photos", async () => {
  const fetch = vi.fn(async () => Response.json({ id: ID }));
  vi.stubGlobal("fetch", fetch);
  prepareFrame.mockResolvedValue({ picture: new Blob(["x"], { type: "image/png" }), boxes: 6 });
  render(<Panel background={null} />);
  await userEvent.click(screen.getByRole("button", { name: "Frame" }));
  expect(screen.queryByRole("combobox", { name: "Background" })).toBeNull();
  await choose();
  expect(await screen.findByText("6 photo boxes found")).toBeVisible();
  expect(fetch).toHaveBeenCalledWith("/api/staff/event-image?large=true", expect.anything());
  const framed = { ...DEFAULT_COLLAGE, enabled: true, framed: true };
  const frame = { image: ID, boxes: 6, photos: 6 };
  expect(onChange).toHaveBeenLastCalledWith({ ...framed, frame });

  const photos = screen.getByRole("textbox", { name: "Photos value" });
  await userEvent.clear(photos);
  await userEvent.type(photos, "3{Enter}");
  expect(onChange).toHaveBeenLastCalledWith({ ...framed, frame: { ...frame, photos: 3 } });

  await userEvent.click(screen.getByRole("button", { name: "Collage" }));
  expect(onChange).toHaveBeenLastCalledWith({
    ...framed,
    framed: false,
    frame: { ...frame, photos: 3 },
  });
  expect(screen.getByRole("combobox", { name: "Background" })).toBeVisible();
});

test.each([
  [0, "No photo boxes found. Make them transparent or plain white."],
  [13, "The frame has 13 photo boxes. Use one with at most 12."],
])("a frame with %i boxes is refused and not uploaded", async (boxes, message) => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  prepareFrame.mockResolvedValue({ picture: new Blob(["x"]), boxes });
  render(<Panel background={null} />);
  await userEvent.click(screen.getByRole("button", { name: "Frame" }));
  await choose();
  expect(await screen.findByText(message)).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
  expect(onChange).toHaveBeenCalledOnce();
});

test("an expired sign-in while adding a frame asks for the PIN", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({}, { status: 401 })),
  );
  prepareFrame.mockResolvedValue({ picture: new Blob(["x"]), boxes: 6 });
  render(<Panel background={null} />);
  await userEvent.click(screen.getByRole("button", { name: "Frame" }));
  await choose();
  await vi.waitFor(() => expect(onSignedOut).toHaveBeenCalledOnce());
  expect(onChange).toHaveBeenCalledOnce();
});

test("the collage settings are disabled while guests get one photo", async () => {
  render(<Panel background={null} enabled={false} />);
  const settings = () => screen.getByRole("combobox", { name: "Frame design", hidden: true });
  expect(settings().closest("[inert]")).not.toBeNull();
  expect(screen.getByText(/^Guests get one photo\./)).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Collage" }));
  expect(settings().closest("[inert]")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "One photo" }));
  expect(settings().closest("[inert]")).not.toBeNull();
  expect(screen.getByRole("button", { name: "Frame" }).closest("[inert]")).toBeNull();
});
