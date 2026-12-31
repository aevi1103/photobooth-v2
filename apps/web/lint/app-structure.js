import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

const TOP_FOLDERS = [
  "app",
  "components",
  "hooks",
  "lib",
  "stores",
  "features",
  "tests",
  "e2e",
  "lint",
];
const FEATURE_FOLDERS = ["components", "services", "types", "constants", "lib", "hooks", "stores"];
const FEATURE_IMPORTS = {
  collage: ["theme"],
  booth: ["collage", "event", "filters", "theme"],
  gallery: ["event"],
  staff: ["booth", "collage", "event", "filters", "gallery", "theme"],
};
const SHARED_FOLDERS = ["components", "hooks", "lib", "stores"];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const placeInApp = (filePath) =>
  filePath
    .replaceAll("\\", "/")
    .split(/\/apps\/[^/]+\//)
    .pop()
    .split("/");

function wrongName(kind, file) {
  const [name] = file.split(".");
  if (!KEBAB.test(name)) return "Use a kebab-case file name.";
  if (kind === "hooks" && !name.startsWith("use-")) return "A hook's file name starts with use-.";
  if (kind !== "hooks" && name.startsWith("use-")) return "Put hooks in a hooks/ folder.";
  if (kind === "stores" && !name.endsWith("-store")) return "A store's file name ends with -store.";
  if (kind === "components" && !file.endsWith(".tsx")) return "Components are .tsx files.";
}

function wrongPlace([top, ...rest]) {
  if (!rest.length) return;
  if (!TOP_FOLDERS.includes(top)) {
    return "Put code in features/<feature-name>/, or in components/, hooks/, lib/ or stores/ if features share it.";
  }
  if (top === "features") {
    const [feature, kind, file, ...deeper] = rest;
    if (!KEBAB.test(feature) || !FEATURE_FOLDERS.includes(kind) || !file || deeper.length) {
      return `Use features/<feature-name>/(${FEATURE_FOLDERS.join("|")})/<file>.`;
    }
    return wrongName(kind, file);
  }
  if (!SHARED_FOLDERS.includes(top) || (top === "components" && rest[0] === "ui")) return;
  if (rest.length > 1)
    return `Only shared code goes in ${top}/. Put this in features/<feature-name>/.`;
  return wrongName(top, rest[0]);
}

export const featureStructure = defineRule({
  query: ast("JS_MODULE"),
  run(root, { filePath }) {
    const message = wrongPlace(placeInApp(filePath));
    if (message) registerDiagnostic(root, "error", message);
  },
});

function importedPlace(from, source) {
  if (source.startsWith("@/")) return source.slice(2).split("/");
  if (!source.startsWith(".")) return null;
  const place = from.slice(0, -1);
  for (const part of source.split("/")) {
    if (part === "..") place.pop();
    else if (part !== ".") place.push(part);
  }
  return place;
}

function isRefused([top, feature], [importedTop, importedFeature]) {
  if (SHARED_FOLDERS.includes(top)) return ["app", "features"].includes(importedTop);
  if (top !== "features") return false;
  if (importedTop === "app") return true;
  if (importedTop !== "features" || importedFeature === feature) return false;
  return !FEATURE_IMPORTS[feature]?.includes(importedFeature);
}

export const featureImports = defineRule({
  query: ast("JS_MODULE_SOURCE", "JS_IMPORT_CALL_EXPRESSION", "TS_IMPORT_TYPE"),
  run(node, { filePath }) {
    const source = node.text.match(/["'`]([^"'`]+)["'`]/)?.[1];
    if (!source) return;
    const from = placeInApp(filePath);
    const imported = importedPlace(from, source);
    if (!imported || !isRefused(from, imported)) return;
    const place = from[0] === "features" ? `The ${from[1]} feature` : `Shared code in ${from[0]}/`;
    registerDiagnostic(node, "error", `${place} cannot import ${source}.`);
  },
});
