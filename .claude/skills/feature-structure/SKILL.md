---
name: feature-structure
description: Use when adding, moving or changing code in apps/web or apps/gallery - components, hooks, services, types, constants or lib files - to decide where it goes and how a component is written
---

# Web app structure

Paths are relative to `apps/web`. `apps/gallery` has the same structure and lint rules.

| Code | Place |
|---|---|
| Belongs to one feature | `features/<feature-name>/` |
| Used by several features | `components/`, `hooks/`, `lib/`, `stores/` |
| shadcn/ui | `components/ui/` |
| Used by both web apps (gallery, button, dialog) | `packages/photos` |
| Routes, pages, layout | `app/` |
| Unit tests of logic (Vitest) | `tests/*.test.ts` |
| Unit tests of components and hooks (React Testing Library) | `tests/components/*.test.tsx` |
| Browser tests (Playwright) | `e2e/` |

A feature has only these folders, and only the ones it needs:

| Folder | Holds |
|---|---|
| `components/` | `.tsx` components |
| `hooks/` | `use-*.ts` |
| `services/` | Calls to an API or the camera service |
| `stores/` | `*-store.ts`: Zustand state that several components of the feature use |
| `lib/` | Logic without React |
| `types/` | Types that several files use |
| `constants/` | Fixed values and choices |

- Feature folders are only for code of that feature. Once a second feature needs it, move it to the shared folders, or allow the import in `FEATURE_IMPORTS` of `lint/app-structure.js` if it still belongs to the first one.
- Shared code never imports from `features/` or `app/`.
- File names are kebab-case.

# Components

- Server component by default. `"use client"` only for state, event handlers or browser APIs. Pages and layouts read data on the server and pass it down.
- No `useEffect`. Instead:
  - calculate it while rendering
  - do it in the event handler
  - give the component a `key` to start over when a prop changes
  - `useResource` to load something and free it again
  - `useMountEffect` for a timer, a listener or the camera. It is the only place with an effect
  - a `ref` callback to draw on a canvas
- No `useMemo` or `useCallback`: the React Compiler does it.
- No comments. Use a name that says it.
- Declarative: a component describes what is on the screen. Logic goes to `lib/`, `services/` or a hook.
- At most 80 lines per component or hook. Split longer ones by what the parts mean.

# State

- One component uses it: `useState`.
- Several components of one feature use it: a store in `features/<feature-name>/stores/`. Export `create…Store`, its context and its hook, and show the components inside `<StoreProvider context create>`. The store then starts over with each screen, and requests on the server never share it.
- Several features use it: a global store in `stores/`. Change it only in the browser, never while rendering on the server.
- Select one value per hook call. A selector that builds a new array or object renders forever: select the parts and combine them while rendering.

# All code

- `for...of` instead of `forEach`. With an index: `for (const [i, item] of items.entries())`.

# Check

Run `pnpm lint` after every change, before calling it done.

`pnpm lint` checks all of this except the choice between shared and feature code. `pnpm --filter web format` fixes formatting. The rules are in `lint/` and `biome.json`, their tests in `tests/lint-rules.test.ts`.
