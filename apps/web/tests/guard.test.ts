import { expect, test } from "vitest";
import { isAllowed } from "@/lib/guard";

const request = (method: string, headers: Record<string, string>) =>
  new Request("http://0.0.0.0:3000/api/capture", { method, headers });

test.each(["localhost:3000", "127.0.0.1:3000", "[::1]:3000", "localhost"])(
  "allows this device as %s",
  (host) => {
    expect(isAllowed(request("GET", { host }))).toBe(true);
    expect(isAllowed(request("POST", { host, origin: `http://${host}` }))).toBe(true);
  },
);

test.each(["evil.example", "localhost.evil.example", "evil.example:3000", "192.168.1.5:3000", ""])(
  "refuses host %s",
  (host) => {
    expect(isAllowed(request("GET", { host }))).toBe(false);
  },
);

test.each(["http://evil.example", "http://localhost:4000", "null", ""])(
  "refuses a change from origin %s",
  (origin) => {
    expect(isAllowed(request("POST", { host: "localhost:3000", origin }))).toBe(false);
    expect(isAllowed(request("PUT", { host: "localhost:3000", origin }))).toBe(false);
  },
);

test("refuses a change without an origin", () => {
  expect(isAllowed(request("POST", { host: "localhost:3000" }))).toBe(false);
});
