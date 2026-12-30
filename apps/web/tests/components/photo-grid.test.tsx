import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Photo } from "@/features/gallery/types/photo";
import { PhotoGrid } from "@/features/staff/components/photo-grid";

const guestPhoto: Photo = {
  id: "photo-1",
  created_at: "2026-12-29T18:00:00+00:00",
  kind: "guest",
  filter: "mono",
  width: 6240,
  height: 4160,
  event_id: null,
};
const collage: Photo = { ...guestPhoto, kind: "collage", width: 2400, height: 3600 };

function open(photo: Photo, name: RegExp) {
  render(<PhotoGrid photos={[photo]} />);
  fireEvent.click(screen.getByRole("button", { name }));
}

const printedPage = () => {
  fireEvent.click(screen.getByRole("button", { name: "Print" }));
  return document.querySelector("iframe")!.srcdoc;
};

test("a photo opens with the guest's filter, and prints on landscape paper", () => {
  open(guestPhoto, /^Photo taken at/);
  const path = "/api/staff/photos/photo-1/filtered";
  expect(screen.getByRole("img", { name: "Photo" })).toHaveAttribute("src", path);
  const download = screen.getByRole("link", { name: "Download" });
  expect(download).toHaveAttribute("href", path);
  expect(download).toHaveAttribute("download", "photo-photo-1.jpg");
  expect(printedPage()).toContain("size:6in 4in");
});

test("a photo without a filtered copy opens as it was taken", () => {
  open({ ...guestPhoto, kind: "staff", filter: null }, /^Photo taken at/);
  expect(screen.getByRole("img", { name: "Photo" })).toHaveAttribute(
    "src",
    "/api/photos/photo-1/original",
  );
});

test("a collage opens in full quality, and prints on portrait paper", () => {
  open(collage, /^Collage taken at/);
  expect(screen.getByRole("img", { name: "Collage" })).toHaveAttribute(
    "src",
    "/api/photos/photo-1/original",
  );
  expect(printedPage()).toContain("size:4in 6in");
});

test("Close closes the photo", () => {
  open(guestPhoto, /^Photo taken at/);
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("button", { name: "Print" })).toBeNull();
});

test("a guest photo without a filtered copy is marked", () => {
  const { rerender } = render(<PhotoGrid photos={[{ ...guestPhoto, filter: null }]} />);
  expect(screen.getByText("No filtered copy")).toBeVisible();
  rerender(<PhotoGrid photos={[guestPhoto, { ...collage, id: "collage-1" }]} />);
  expect(screen.queryByText("No filtered copy")).toBeNull();
});
