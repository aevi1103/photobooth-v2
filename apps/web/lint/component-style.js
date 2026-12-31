import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

const EFFECTS = ["useEffect", "useLayoutEffect", "useInsertionEffect"];

export const noUseEffect = defineRule({
  query: ast(
    "JS_NAMED_IMPORT_SPECIFIER",
    "JS_SHORTHAND_NAMED_IMPORT_SPECIFIER",
    "JS_STATIC_MEMBER_EXPRESSION",
  ),
  run(node) {
    const name =
      node.kind === "JS_STATIC_MEMBER_EXPRESSION" ? node.member : (node.name ?? node.localName);
    if (!EFFECTS.includes(name?.text)) return;
    registerDiagnostic(
      node,
      "error",
      "Do not use effects. Calculate it while rendering, do it in an event handler, or use useMountEffect or useResource for work outside React.",
    );
  },
});

export const noComments = defineRule({
  query: ast("JS_MODULE"),
  run(root, { filePath }) {
    if (!/\/(components|hooks|stores)\//.test(filePath)) return;
    const visit = (element) => {
      if (element.childrenWithTokens) {
        for (const child of element.childrenWithTokens()) visit(child);
        return;
      }
      for (const comment of [...element.leadingComments(), ...element.trailingComments()]) {
        if (comment.text.includes("biome-ignore")) continue;
        registerDiagnostic(
          comment,
          "error",
          "Do not add a comment. Make the code say it with a name.",
        );
      }
    };
    visit(root);
  },
});

const BROWSER_CODE =
  /\buse[A-Z]\w*\s*\(|\bon[A-Z]\w*=\{|\bref=\{|<StoreProvider\b|\b(window|document|navigator)\./;

export const useClientOnlyInBrowser = defineRule({
  query: ast("JS_DIRECTIVE"),
  run(directive, { filePath }) {
    if (!/^["']use client["']/.test(directive.text)) return;
    if (/\/app\/(.+\/)?(page|layout)\.tsx$/.test(filePath)) {
      registerDiagnostic(
        directive,
        "error",
        "Pages and layouts are server components. Move use client into a component.",
      );
      return;
    }
    if (BROWSER_CODE.test(directive.ancestors().at(-1).text)) return;
    registerDiagnostic(directive, "error", "Remove use client: nothing here needs the browser.");
  },
});
