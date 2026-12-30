import { expect, test } from "vitest";
import { type Event, reduce, type State } from "@/features/booth/lib/booth-machine";

const run = (events: Event[], from: State = { name: "start" }) => events.reduce(reduce, from);
const start = (id = "a", shots = 1): Event => ({ type: "START", id, shots });
const captured = (nextId = "next"): Event => ({ type: "CAPTURED", nextId });
const toReview: Event[] = [start(), { type: "COUNTDOWN_DONE" }, captured()];

test("happy path", () => {
  expect(run([start()])).toEqual({
    name: "countdown",
    id: "a",
    taken: [],
    shots: 1,
    attempt: 1,
    retakeUsed: false,
  });
  expect(run(toReview)).toEqual({ name: "review", ids: ["a"], filter: null, retakeUsed: false });
  const saving = run([...toReview, { type: "PICK", filter: "mono" }, { type: "DONE" }]);
  expect(saving).toEqual({ name: "saving", ids: ["a"], filter: "mono" });
  expect(run([{ type: "SAVED", id: "a" }], saving)).toEqual({ name: "done", id: "a" });
  expect(run([{ type: "SAVED", id: null }, { type: "DONE_TIMEOUT" }], saving)).toEqual({
    name: "start",
  });
});

test("double taps change nothing", () => {
  const counting = run([start("a")]);
  expect(reduce(counting, start("b"))).toBe(counting);
  const saving = run([...toReview, { type: "DONE" }]);
  expect(reduce(saving, { type: "DONE" })).toBe(saving);
});

test("the first failure offers another try and the second calls the host", () => {
  const fail: Event[] = [{ type: "COUNTDOWN_DONE" }, { type: "CAPTURE_FAILED" }];
  const failed = run([start(), ...fail]);
  expect(failed).toEqual({ name: "failed", taken: [], shots: 1, retakeUsed: false });
  const again = run([{ type: "TRY_AGAIN", id: "b" }], failed);
  expect(again).toEqual({
    name: "countdown",
    id: "b",
    taken: [],
    shots: 1,
    attempt: 2,
    retakeUsed: false,
  });
  expect(run(fail, again)).toEqual({ name: "host" });
});

test("one retake per guest, also after a failed retake", () => {
  const retake = run([...toReview, { type: "RETAKE", id: "b" }]);
  expect(retake).toEqual({
    name: "countdown",
    id: "b",
    taken: [],
    shots: 1,
    attempt: 1,
    retakeUsed: true,
  });
  const second = run([{ type: "COUNTDOWN_DONE" }, captured()], retake);
  expect(reduce(second, { type: "RETAKE", id: "c" })).toBe(second);
  const failedRetake = run(
    [{ type: "COUNTDOWN_DONE" }, { type: "CAPTURE_FAILED" }, { type: "TRY_AGAIN", id: "c" }],
    retake,
  );
  expect(failedRetake).toMatchObject({ name: "countdown", retakeUsed: true });
});

test("a guest who walks away", () => {
  const review = run([...toReview, { type: "PICK", filter: "warm" }]);
  expect(reduce(review, { type: "IDLE" })).toEqual({ name: "saving", ids: ["a"], filter: "warm" });
  expect(
    reduce({ name: "failed", taken: [], shots: 1, retakeUsed: false }, { type: "IDLE" }),
  ).toEqual({ name: "start" });
});

test("going offline never interrupts a photo that exists or is being taken", () => {
  const states: State[] = [
    { name: "start" },
    run([start()]),
    { name: "failed", taken: [], shots: 1, retakeUsed: false },
    run([start(), { type: "COUNTDOWN_DONE" }]),
    run(toReview),
    { name: "saving", ids: ["a"], filter: null },
    { name: "done", id: "a" },
  ];
  const after = states.map((state) => reduce(state, { type: "OFFLINE" }).name);
  expect(after).toEqual(["host", "host", "host", "capturing", "review", "saving", "done"]);
});

test("recovery leaves only the host screen", () => {
  expect(reduce({ name: "host" }, { type: "RECOVERED" })).toEqual({ name: "start" });
  const review = run(toReview);
  expect(reduce(review, { type: "RECOVERED" })).toBe(review);
});

test("a collage takes its photos one after another", () => {
  const shot = (nextId: string): Event[] => [{ type: "COUNTDOWN_DONE" }, captured(nextId)];
  const second = run([start("a", 3), ...shot("b")]);
  expect(second).toEqual({
    name: "countdown",
    id: "b",
    taken: ["a"],
    shots: 3,
    attempt: 1,
    retakeUsed: false,
  });
  // A failed photo is tried again; the ones before it stay.
  const failed = run([{ type: "COUNTDOWN_DONE" }, { type: "CAPTURE_FAILED" }], second);
  expect(failed).toEqual({ name: "failed", taken: ["a"], shots: 3, retakeUsed: false });
  const third = run([{ type: "TRY_AGAIN", id: "b2" }, ...shot("c")], failed);
  expect(third).toEqual({
    name: "countdown",
    id: "c",
    taken: ["a", "b2"],
    shots: 3,
    attempt: 1,
    retakeUsed: false,
  });
  const review = run(shot("unused"), third);
  expect(review).toEqual({
    name: "review",
    ids: ["a", "b2", "c"],
    filter: null,
    retakeUsed: false,
  });
  expect(reduce(review, { type: "RETAKE", id: "d" })).toEqual({
    name: "countdown",
    id: "d",
    taken: [],
    shots: 3,
    attempt: 1,
    retakeUsed: true,
  });
});
