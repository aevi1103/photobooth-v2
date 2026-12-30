import { expect, test } from "vitest";
import { linkState } from "@/features/gallery/lib/link-state";
import { galleryPhoto, secondsToSign } from "@/features/gallery/lib/photo-address";
import { hash } from "@/features/gallery/lib/secrets";
import { timeLeft } from "@/features/gallery/lib/time-left";
import { uncovered } from "@/features/gallery/lib/uncovered";
import type { Link, OnlinePhoto } from "@/features/gallery/types/link";

const NOW = Date.parse("2027-01-10T18:00:00Z");
const link: Link = {
  id: "link",
  event_id: "wedding",
  photo_id: null,
  one_time: true,
  expires_at: "2027-01-11T18:00:00+00:00",
  device_hash: null,
  event: { name: "Ana & Ben" },
};
const photo: OnlinePhoto = {
  id: "a",
  event_id: "wedding",
  created_at: "2027-01-10T18:00:00+00:00",
  kind: "guest",
  width: 3,
  height: 2,
  in_gallery: true,
  by_hand: false,
};

test("only the first device keeps a one-time link", () => {
  expect(linkState(link, undefined, NOW)).toBe("new");
  const opened = { ...link, device_hash: hash("mine") };
  expect(linkState(opened, "mine", NOW)).toBe("open");
  expect(linkState(opened, "other", NOW)).toBe("taken");
  expect(linkState(opened, undefined, NOW)).toBe("taken");
});

test("a photo's link opens on any device", () => {
  expect(linkState({ ...link, one_time: false }, undefined, NOW)).toBe("open");
});

test("an expired or deleted link opens nothing, not even on its own device", () => {
  const expired = { ...link, device_hash: hash("mine"), expires_at: "2027-01-10T18:00:00Z" };
  expect(linkState(expired, "mine", NOW)).toBe("expired");
  expect(linkState({ ...expired, one_time: false }, undefined, NOW)).toBe("expired");
  expect(linkState(null, "mine", NOW)).toBe("gone");
});

test("photo addresses stop working with the link", () => {
  expect(secondsToSign("2027-01-20T18:00:00Z", NOW)).toBe(6 * 60 * 60);
  expect(secondsToSign("2027-01-10T18:10:00Z", NOW)).toBe(600);
});

test("the time left is in hours, and in days when it is long", () => {
  expect(timeLeft("2027-01-11T18:00:00Z", NOW)).toBe("24 hours");
  expect(timeLeft("2027-01-10T19:30:00Z", NOW)).toBe("2 hours");
  expect(timeLeft("2027-01-10T18:10:00Z", NOW)).toBe("1 hour");
  expect(timeLeft("2027-01-17T18:00:00Z", NOW)).toBe("7 days");
});

test("a photo downloads instead of opening", () => {
  const addresses = new Map([
    ["a.jpg", "https://x/a.jpg?token=1"],
    ["a-small.jpg", "https://x/a-small.jpg?token=2"],
  ]);
  expect(galleryPhoto(photo, addresses)).toMatchObject({
    thumbnail: "https://x/a-small.jpg?token=2",
    download: "https://x/a.jpg?token=1&download=1",
  });
});

test("the clean-up keeps what a link shows and what staff uploaded", () => {
  const photos = [
    photo,
    { ...photo, id: "hidden", in_gallery: false },
    { ...photo, id: "single", in_gallery: false },
    { ...photo, id: "other-event", event_id: "party" },
    { ...photo, id: "by-hand", event_id: null, by_hand: true },
    { ...photo, id: "no-event", event_id: null },
  ];
  const links = [link, { event_id: null, photo_id: "single" }];
  const deleted = uncovered(photos, links).map(({ id }) => id);
  expect(deleted).toEqual(["hidden", "other-event", "no-event"]);
});
