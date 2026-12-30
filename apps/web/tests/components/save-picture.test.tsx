import { render } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { SavePicture } from "@/features/booth/components/save-picture";
import { type GuestPicture, loadShot } from "@/features/booth/lib/guest-picture";

vi.mock("@/features/booth/lib/guest-picture", () => ({ loadShot: vi.fn() }));

const pictureAt = (path: string): GuestPicture => ({
  id: `id of ${path}`,
  path,
  canvas: document.createElement("canvas"),
  draw: vi.fn(),
  toJpeg: async () => new Blob(["jpeg"]),
  destroy: vi.fn(),
});

let saved: string[];
beforeEach(() => {
  saved = [];
  vi.stubGlobal("fetch", async (path: string) => {
    saved.push(path);
    return new Response();
  });
});

const save = (shots: string[], onSaved: () => void) =>
  render(
    <SavePicture
      picture={pictureAt("/collage")}
      look={{ rows: [], vignette: 0, grain: 0 }}
      filter="mono"
      shots={shots}
      onSaved={onSaved}
    />,
  );

test("the guest does not wait for the shots of a collage", async () => {
  let finishLoading = (_: GuestPicture) => {};
  vi.mocked(loadShot).mockReturnValueOnce(
    new Promise((resolve) => {
      finishLoading = resolve;
    }),
  );
  const onSaved = vi.fn();
  const { unmount } = save(["one"], onSaved);
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith("id of /collage"));
  expect(saved).toEqual(["/collage?filter=mono"]);
  unmount();
  finishLoading(pictureAt("/one"));
  await vi.waitFor(() => expect(saved).toEqual(["/collage?filter=mono", "/one?filter=mono"]));
});

test("a shot that cannot be loaded does not stop the next one", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const last = pictureAt("/two");
  vi.mocked(loadShot).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(last);
  save(["one", "two"], vi.fn());
  await vi.waitFor(() => expect(last.destroy).toHaveBeenCalledOnce());
  expect(saved).toEqual(["/collage?filter=mono", "/two?filter=mono"]);
});
