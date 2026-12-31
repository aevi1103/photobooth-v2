import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { CollagePanel } from "@/features/collage/components/collage-panel";
import { DEFAULT_COLLAGE } from "@/features/collage/constants/collage";
import type { Collage } from "@/features/collage/types/collage";
import { useSessionStore } from "@/stores/session-store";

vi.mock("@/features/collage/components/collage-sample", () => ({ CollageSample: () => null }));

const prepareFrame = vi.hoisted(() => vi.fn());
vi.mock("@/features/collage/lib/frame", () => ({ prepareFrame }));

const loadPhoto = vi.hoisted(() => vi.fn());
vi.mock("@/lib/load-photo", () => ({ loadPhoto }));

const COLLAGE: Collage = { ...DEFAULT_COLLAGE, enabled: true };
const ID = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11";
const onChange = vi.fn();
const onPage = vi.fn();

function Panel({ background, enabled = true }: { background: string | null; enabled?: boolean }) {
  const [collage, setCollage] = useState<Collage>({ ...COLLAGE, background, enabled });
  return (
    <CollagePanel
      collage={collage}
      title=""
      font="inter"
      photoId={undefined}
      orientation="landscape"
      onPage={onPage}
      onChange={(next) => {
        onChange(next);
        setCollage(next);
      }}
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

async function setPhotos(count: number) {
  const photos = screen.getByRole("textbox", { name: "Photos value" });
  await userEvent.clear(photos);
  await userEvent.type(photos, `${count}{Enter}`);
}

test("a full print suggests a grid for the number of photos, and staff can pick another", async () => {
  render(<Panel background={null} />);
  expect(screen.queryByRole("combobox", { name: "Grid columns" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Full 4x6" }));
  await setPhotos(12);
  expect(onChange).toHaveBeenLastCalledWith({ ...COLLAGE, full: true, photos: 12 });
  const grid = screen.getByRole("combobox", { name: "Grid columns" });
  expect(grid).toHaveTextContent(/^Auto \(\d\)/);
  await userEvent.click(grid);
  await userEvent.click(await screen.findByRole("option", { name: "4" }));
  expect(onChange).toHaveBeenLastCalledWith({ ...COLLAGE, full: true, photos: 12, columns: 4 });
  await setPhotos(10);
  expect(onChange).toHaveBeenLastCalledWith({ ...COLLAGE, full: true, photos: 10 });
  await userEvent.click(screen.getByRole("button", { name: "2 strips" }));
  expect(onChange).toHaveBeenLastCalledWith({ ...COLLAGE, photos: 4 });
});

test("staff write a title and a subtitle, and pick their fonts and place", async () => {
  render(<Panel background={null} />);
  await userEvent.type(screen.getByRole("textbox", { name: "Title" }), "Blair");
  await userEvent.type(screen.getByRole("textbox", { name: "Subtitle" }), "Bridesmaid?");
  await userEvent.click(screen.getByRole("button", { name: "Title on top" }));
  await userEvent.click(screen.getByRole("combobox", { name: "Title font" }));
  await userEvent.click(await screen.findByRole("option", { name: "Great Vibes" }));
  expect(onChange).toHaveBeenLastCalledWith({
    ...COLLAGE,
    title: "Blair",
    subtitle: "Bridesmaid?",
    title_on_top: true,
    title_font: "great-vibes",
  });
});

test.each([true, false])("staff change the text size, collage: %s", async (enabled) => {
  render(<Panel background={null} enabled={enabled} />);
  if (!enabled) await userEvent.click(screen.getByRole("button", { name: "Polaroid" }));
  const size = screen.getByRole("textbox", { name: "Text size (%) value" });
  await userEvent.clear(size);
  await userEvent.type(size, "130{Enter}");
  expect(onChange.mock.lastCall?.[0].text_size).toBe(130);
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
  expect(useSessionStore.getState().access).toBe("signed-out");
  expect(onChange).not.toHaveBeenCalled();
});

test("a frame replaces the strip settings, and its boxes set the number of photos", async () => {
  const fetch = vi.fn(async () => Response.json({ id: ID }));
  vi.stubGlobal("fetch", fetch);
  prepareFrame.mockResolvedValue({ picture: new Blob(["x"], { type: "image/png" }), boxes: 6 });
  loadPhoto.mockRejectedValue(new Error("offline"));
  render(<Panel background={null} />);
  await userEvent.click(screen.getByRole("button", { name: "Frame" }));
  expect(screen.queryByRole("combobox", { name: "Background" })).toBeNull();
  await choose();
  expect(await screen.findByText("6 photo boxes found")).toBeVisible();
  expect(fetch).toHaveBeenCalledWith("/api/staff/event-image?large=true", expect.anything());
  const framed = { ...DEFAULT_COLLAGE, enabled: true, framed: true };
  const frame = { image: ID, boxes: 6, photos: 6, orientation: "auto" };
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

test("the page of a frame is detected, staff can pick another, and the camera hears of it", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ id: ID })),
  );
  prepareFrame.mockResolvedValue({ picture: new Blob(["x"]), boxes: 3, landscape: true });
  loadPhoto.mockResolvedValue({ width: 1800, height: 1200, close: vi.fn() });
  const orientation = () => onChange.mock.lastCall?.[0].frame.orientation;
  render(<Panel background={null} />);
  await userEvent.click(screen.getByRole("button", { name: "Frame" }));
  expect(screen.queryByRole("button", { name: "Portrait" })).toBeNull();
  await choose();
  const auto = await screen.findByRole("button", { name: "Auto (Landscape)" });
  expect(auto).toHaveAttribute("aria-pressed", "true");
  expect(orientation()).toBe("auto");
  expect(onPage).toHaveBeenLastCalledWith(true);

  await userEvent.click(screen.getByRole("button", { name: "Portrait" }));
  expect(orientation()).toBe("portrait");
  expect(onPage).toHaveBeenLastCalledWith(false);
  await userEvent.click(auto);
  expect(orientation()).toBe("auto");
  expect(onPage).toHaveBeenLastCalledWith(true);
  await userEvent.click(screen.getByRole("button", { name: "Landscape" }));
  expect(orientation()).toBe("landscape");
  expect(onPage).toHaveBeenCalledTimes(4);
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
  await vi.waitFor(() => expect(useSessionStore.getState().access).toBe("signed-out"));
  expect(onChange).toHaveBeenCalledOnce();
});

test("one photo is plain or a polaroid, without the settings of a collage", async () => {
  render(<Panel background={null} enabled={false} />);
  expect(screen.getByText(/^Guests get one photo,/)).toBeVisible();
  expect(screen.queryByRole("combobox")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Polaroid" }));
  expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_COLLAGE, polaroid: true });
  expect(screen.queryByRole("combobox", { name: "Background" })).toBeNull();
  expect(screen.getByLabelText("Color code")).toHaveValue("#ffffff");
  expect(screen.getByRole("textbox", { name: "Caption" })).toBeVisible();
  expect(screen.queryByRole("textbox", { name: "Border (mm) value" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Gap (mm) value" })).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Frame design" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Photos value" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Collage" }));
  expect(screen.getByRole("combobox", { name: "Frame design" })).toHaveTextContent("Plain");
  await userEvent.click(screen.getByRole("button", { name: "One photo" }));
  await userEvent.click(screen.getByRole("button", { name: "Plain" }));
  expect(onChange).toHaveBeenLastCalledWith(DEFAULT_COLLAGE);
});
