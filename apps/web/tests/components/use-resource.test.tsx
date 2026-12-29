import { act, renderHook, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { expect, test, vi } from "vitest";
import { useResource } from "@/hooks/use-resource";

test("a resource is loaded, and freed when it leaves the screen", async () => {
  const release = vi.fn();
  const { result, unmount } = renderHook(() => useResource(async () => "photo", release));
  expect(result.current).toEqual({ status: "loading", value: null });
  await waitFor(() => expect(result.current).toEqual({ status: "ready", value: "photo" }));
  expect(release).not.toHaveBeenCalled();
  unmount();
  await waitFor(() => expect(release).toHaveBeenCalledExactlyOnceWith("photo"));
});

test("one that arrives too late is freed too", async () => {
  const release = vi.fn();
  let arrive = (_value: string) => {};
  const load = () =>
    new Promise<string>((resolve) => {
      arrive = resolve;
    });
  renderHook(() => useResource(load, release)).unmount();
  arrive("photo");
  await waitFor(() => expect(release).toHaveBeenCalledExactlyOnceWith("photo"));
});

test("the resource in use is never the one that was freed", async () => {
  let loads = 0;
  const release = vi.fn();
  const { result } = renderHook(() => useResource(async () => ++loads, release), {
    wrapper: StrictMode,
  });
  await waitFor(() => expect(result.current.status).toBe("ready"));
  expect(release).not.toHaveBeenCalledWith(result.current.value);
});

test("a failure is reported", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { result } = renderHook(() =>
    useResource(async () => {
      throw new Error("photo: 404");
    }),
  );
  await act(async () => {});
  expect(result.current).toEqual({ status: "failed", value: null });
});
