import { expect, test } from "vitest";
import { type Event, reduce, type State } from "@/lib/booth-machine";

const run = (events: Event[], from: State = { name: "start" }) => events.reduce(reduce, from);
const start = (id = "a"): Event => ({ type: "START", id });
const toReview: Event[] = [start(), { type: "COUNTDOWN_DONE" }, { type: "CAPTURED" }];

test("happy path", () => {
  expect(run([start()])).toEqual({ name: "countdown", id: "a", attempt: 1, retakeUsed: false });
  expect(run(toReview)).toEqual({ name: "review", id: "a", filter: "none", retakeUsed: false });
  const saving = run([...toReview, { type: "PICK", filter: "mono" }, { type: "DONE" }]);
  expect(saving).toEqual({ name: "saving", id: "a", filter: "mono" });
  expect(run([{ type: "SAVED" }], saving)).toEqual({ name: "done" });
  expect(run([{ type: "SAVED" }, { type: "DONE_TIMEOUT" }], saving)).toEqual({ name: "start" });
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
  expect(failed).toEqual({ name: "failed", retakeUsed: false });
  const again = run([{ type: "TRY_AGAIN", id: "b" }], failed);
  expect(again).toEqual({ name: "countdown", id: "b", attempt: 2, retakeUsed: false });
  expect(run(fail, again)).toEqual({ name: "host" });
});

test("one retake per guest, also after a failed retake", () => {
  const retake = run([...toReview, { type: "RETAKE", id: "b" }]);
  expect(retake).toEqual({ name: "countdown", id: "b", attempt: 1, retakeUsed: true });
  const second = run([{ type: "COUNTDOWN_DONE" }, { type: "CAPTURED" }], retake);
  expect(reduce(second, { type: "RETAKE", id: "c" })).toBe(second);
  const failedRetake = run([{ type: "COUNTDOWN_DONE" }, { type: "CAPTURE_FAILED" }, { type: "TRY_AGAIN", id: "c" }], retake);
  expect(failedRetake).toMatchObject({ name: "countdown", retakeUsed: true });
});

test("a guest who walks away", () => {
  const review = run([...toReview, { type: "PICK", filter: "warm" }]);
  expect(reduce(review, { type: "IDLE" })).toEqual({ name: "saving", id: "a", filter: "warm" });
  expect(reduce({ name: "failed", retakeUsed: false }, { type: "IDLE" })).toEqual({ name: "start" });
});

test("going offline never interrupts a photo that exists or is being taken", () => {
  const states: State[] = [
    { name: "start" },
    run([start()]),
    { name: "failed", retakeUsed: false },
    run([start(), { type: "COUNTDOWN_DONE" }]),
    run(toReview),
    { name: "saving", id: "a", filter: "none" },
    { name: "done" },
  ];
  const after = states.map((state) => reduce(state, { type: "OFFLINE" }).name);
  expect(after).toEqual(["host", "host", "host", "capturing", "review", "saving", "done"]);
});

test("recovery leaves only the host screen", () => {
  expect(reduce({ name: "host" }, { type: "RECOVERED" })).toEqual({ name: "start" });
  const review = run(toReview);
  expect(reduce(review, { type: "RECOVERED" })).toBe(review);
});
