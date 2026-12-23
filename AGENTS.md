# Agent guide

## Purpose and architecture

Rail Map Generator (RMG) is a React + TypeScript application for creating railway maps and information panels in several transit-system styles. Its main parts are:

- **UI** (`src/components/`): lets people create and edit map parameters.
- **Redux store** (`src/redux/`): holds the shared application and map state.
- **SVG rendering** (`src/svgs/`): turns the current state into map canvases.

The UI dispatches actions to update the store; SVG components select or receive that state and render it. Keep this direction of data flow: rendering should reflect edits, rather than SVG output becoming a separate source of truth. Reusable railway SVG elements are provided by `@railmapgen/svg-assets`; prefer those components where appropriate.

## Geometry and rendering principles

Treat map layout as an analytic-geometry and graph-theory problem, not as visual alignment by eye. Station topology, branches, routes, loops, spacing, and canvas dimensions are related: derive positions and paths from the map data and layout rules, and keep calculations deterministic and testable.

Separate layout calculations from SVG presentation where practical. Reuse existing helpers and style-specific constants, avoid repeated magic dimensions, and preserve the intended SVG element/layer order when composing shapes. Changes to a layout or state shape should be reflected consistently in both the editor controls and rendered canvases.

## Repository map

- `src/components/` contains the editor UI, including modal dialogs, page headers, map selectors, and station, branch, and style side panels.
- `src/redux/` contains the Redux Toolkit store and slices: `app/` for UI/application state, `param/` for editable map parameters and actions, and `helper/` for derived helpers such as branch and route graph traversal.
- `src/svgs/` contains the style-specific SVG maps and information panels:
  - `gzmtr/` — Guangzhou Metro
  - `mtr/` — Hong Kong MTR
  - `shmetro/` — Shanghai Metro
  - `shanghaisuburbanrailway/` — Shanghai Suburban Railway
  - `methods/` — shared rendering/layout utilities
- `src/constants/` defines shared types, enums, and parameter structures.
- `src/i18n/` contains translation configuration and locale resources.
- `src/util/` and `src/hooks/` contain shared application utilities and hooks.
- Tests are colocated with their implementation as `*.test.ts` or `*.test.tsx`.

## Implementation conventions

- Keep state changes in Redux actions/reducers or the established listener middleware flow. Use the typed store hooks from `src/redux/` in React components, and avoid duplicating derived state that can be calculated from the existing parameters.
- Preserve Redux Toolkit's immutable-update conventions and keep parameter/state types aligned with `src/constants/`.
- Keep UI controls controlled by store state and dispatch focused actions for user edits. Use the existing Mantine components, CSS modules, translation setup (`useTranslation`), and nearby component patterns.
- Keep SVG rendering declarative and driven by the current parameters. Reuse `@railmapgen/svg-assets` for supported reusable elements, and follow nearby style-specific component patterns for dimensions, typography, colors, and composition.
- Preserve existing public action/component contracts and serialized map-parameter compatibility when changing state structures or defaults.
- Add or update focused tests for behavior changes. Test graph/layout calculations numerically where possible; for UI behavior, assert relevant controls, dispatched state effects, or rendered SVG structure rather than relying only on visual inspection.
- Keep translations consistent across the locale files when adding or changing user-facing text.

## Useful commands

- `npx vitest run src/path/to/file.test.tsx` runs a focused test.
- `npm test` runs the test suite with coverage.
- `npm run lint` checks `src/` with ESLint.
- `npm run build` runs the TypeScript check and production Vite build.
- `npm run dev` starts the local development server.

Run the smallest relevant test or check for a change; use the full build or suite when the scope warrants it.
