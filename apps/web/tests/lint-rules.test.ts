import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

type Problem = { category: string; message: string };

const biome = path.resolve("node_modules/.bin/biome");
let app: string;

beforeAll(() => {
  const root = mkdtempSync(path.join(tmpdir(), "lint-rules-"));
  app = path.join(root, "apps/web");
  mkdirSync(app, { recursive: true });
  cpSync("biome.json", path.join(app, "biome.json"));
  cpSync("lint", path.join(app, "lint"), { recursive: true });
  execFileSync("git", ["init", "-q", root]);
});

afterAll(() => rmSync(path.resolve(app, "../.."), { recursive: true, force: true }));

function problems(file: string, source: string) {
  const target = path.join(app, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, source);
  const { stdout, stderr } = spawnSync(biome, ["lint", "--reporter=json", file], {
    cwd: app,
    encoding: "utf8",
  });
  rmSync(target);
  expect(stdout, stderr).toContain('"diagnostics"');
  return JSON.parse(stdout)
    .diagnostics.filter(({ category }: Problem) => /^plugin|LinesPerFunction$/.test(category))
    .map(({ message }: Problem) => message);
}

const code = "export const value = 1;\n";
const importing = (source: string) => `import { value } from "${source}";\nconsole.log(value);\n`;

test.each([
  "features/collage/components/collage-panel.tsx",
  "features/collage/lib/collage.ts",
  "features/collage/services/print.ts",
  "features/collage/types/collage.ts",
  "features/collage/constants/collage.ts",
  "features/collage/hooks/use-sample.ts",
  "features/collage/stores/collage-store.ts",
  "stores/session-store.ts",
  "components/choice.tsx",
  "components/ui/button.tsx",
  "hooks/use-idle.ts",
  "lib/color.ts",
  "app/page.tsx",
  "tests/color.test.ts",
  "next.config.ts",
])("%s is a good place", (file) => {
  expect(problems(file, code)).toEqual([]);
});

test.each([
  ["features/collage/panel.tsx", "features/<feature-name>/"],
  ["features/collage/utils/panel.ts", "features/<feature-name>/"],
  ["features/collage/lib/deep/panel.ts", "features/<feature-name>/"],
  ["features/PhotoStrip/lib/panel.ts", "features/<feature-name>/"],
  ["features/collage/lib/CollageLib.ts", "kebab-case"],
  ["features/collage/components/panel.ts", ".tsx"],
  ["features/collage/hooks/sample.ts", "use-"],
  ["features/collage/lib/use-sample.ts", "hooks/"],
  ["hooks/idle.ts", "use-"],
  ["lib/use-idle.ts", "hooks/"],
  ["stores/session.ts", "-store"],
  ["features/collage/stores/collage.ts", "-store"],
  ["components/staff/choice.tsx", "features/"],
  ["utils/color.ts", "Put code in"],
])("%s is a wrong place", (file, message) => {
  expect(problems(file, code)).toEqual([expect.stringContaining(message)]);
});

test.each([
  ["components/choice.tsx", "@/features/theme/lib/theme"],
  ["hooks/use-idle.ts", "@/features/theme/lib/theme"],
  ["lib/color.ts", "../features/theme/lib/theme"],
  ["lib/color.ts", "@/app/fonts"],
  ["stores/session-store.ts", "@/features/staff/types/staff"],
  ["features/theme/lib/theme.ts", "@/features/event/types/event"],
  ["features/theme/lib/theme.ts", "../../event/types/event"],
  ["features/booth/lib/picture.ts", "@/features/staff/lib/staff-auth"],
])("%s cannot import %s", (file, source) => {
  expect(problems(file, importing(source))).toEqual([expect.stringContaining("cannot import")]);
});

test.each([
  ["app/page.tsx", "@/features/theme/lib/theme"],
  ["features/theme/lib/theme.ts", "@/lib/color"],
  ["features/theme/lib/theme.ts", "../constants/theme"],
  ["features/booth/lib/picture.ts", "@/features/collage/lib/collage"],
  ["features/staff/components/dashboard.tsx", "@/features/theme/components/theme-panel"],
])("%s can import %s", (file, source) => {
  expect(problems(file, importing(source))).toEqual([]);
});

test("a dynamic import follows the same rule", () => {
  expect(
    problems("lib/color.ts", 'export const load = () => import("@/features/theme/lib/theme");\n'),
  ).toEqual([expect.stringContaining("cannot import")]);
});

test.each([
  'import { useEffect } from "react";\nuseEffect(() => {});\n',
  'import { useLayoutEffect as layout } from "react";\nlayout(() => {});\n',
  'import * as React from "react";\nReact.useEffect(() => {});\n',
])("useEffect is refused: %s", (source) => {
  expect(problems("features/booth/components/booth.tsx", source)).toEqual([
    expect.stringContaining("useMountEffect"),
  ]);
});

test("only the shared hook may use useEffect", () => {
  const source = 'import { useEffect } from "react";\nuseEffect(() => {});\n';
  expect(problems("hooks/use-mount-effect.ts", source)).toEqual([]);
});

test.each([
  ["features/booth/components/booth.tsx", "// Waits.\nexport const Booth = () => null;\n"],
  ["components/choice.tsx", "export const Choice = () => <p>{/* Waits. */}</p>;\n"],
  ["stores/session-store.ts", "// Waits.\nexport const value = 1;\n"],
  ["hooks/use-idle.ts", "export const useIdle = () => null; // Waits.\n"],
])("a comment is refused in %s", (file, source) => {
  expect(problems(file, source)).toEqual([expect.stringContaining("comment")]);
});

test("a comment is allowed in lib", () => {
  expect(problems("lib/color.ts", `// WCAG contrast\n${code}`)).toEqual([]);
});

test("use client needs a reason", () => {
  const file = "features/booth/components/title.tsx";
  const plain = "export const Title = () => <h1>Hi</h1>;\n";
  expect(problems(file, plain)).toEqual([]);
  expect(problems(file, `"use client";\n${plain}`)).toEqual([
    expect.stringContaining("use client"),
  ]);
  for (const reason of [
    'import { useState } from "react";\nexport const Title = () => useState("Hi")[0];\n',
    "export const Title = () => <button type='button' onClick={() => print()}>Hi</button>;\n",
    'import { StoreProvider } from "@/components/store-provider";\nexport const Title = () => <StoreProvider />;\n',
    "export const Title = () => <canvas ref={(canvas) => canvas?.getContext('2d')} />;\n",
  ]) {
    expect(problems(file, `"use client";\n${reason}`)).toEqual([]);
  }
});

test("pages and layouts stay on the server", () => {
  const source =
    '"use client";\nimport { useState } from "react";\nexport default () => useState(1)[0];\n';
  expect(problems("app/staff/page.tsx", source)).toEqual([expect.stringContaining("use client")]);
});

test("a component that is too long is refused", () => {
  const lines = (count: number) =>
    `export function Long() {\n${"  console.log(1);\n".repeat(count)}  return null;\n}\n`;
  expect(problems("features/booth/components/long.tsx", lines(60))).toEqual([]);
  expect(problems("features/booth/components/long.tsx", lines(90))).toHaveLength(1);
  expect(problems("components/ui/long.tsx", lines(90))).toEqual([]);
});
