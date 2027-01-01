# Agent guide

## Purpose and architecture

Rail Map Generator (RMG) is a React + TypeScript application for creating railway maps and information panels in several transit-system styles. Its main parts are:

- **UI** (`src/components/`): lets people create and edit map parameters.
- **Redux store** (`src/redux/`): holds the shared application and map state.
- **SVG rendering** (`src/svgs/`): turns the current state into map canvases.

The UI dispatches actions to update the store; SVG components select or receive that state and render it. Keep this direction of data flow: rendering should reflect edits, rather than SVG output becoming a separate source of truth. Reusable railway SVG elements are provided by `@railmapgen/svg-assets`; prefer those components where appropriate.

## Alignment with `@railmapgen/svg-assets`

This project and `svg-assets` share the SVG and railway conventions but have complementary responsibilities:

- RMG owns the graph, station topology, branches, routes, loops, canvas dimensions, and final placement of elements in the assembled map.
- `@railmapgen/svg-assets` owns reusable railway component geometry, such as station numbers, line badges, interchange layouts, midpoint stations, and transport pictograms.
- Use SVG asset components for supported station and icon primitives instead of copying their shapes or geometry into RMG. Keep RMG layout decisions in graph/layout helpers; let asset components decide their internal normalised geometry.
- Import asset components from the narrow package entry points (for example, `@railmapgen/svg-assets/gzmtr` or `@railmapgen/svg-assets/mtr`) and preserve public props and SVG transforms instead of accessing package internals.
- Prefer exported constants from `@railmapgen/svg-assets` for component dimensions and layout values; avoid `useEffect` or DOM measurement for fixed-size geometry. If a needed constant is not exported, ask the user to add and export it from `svg-assets` rather than duplicating it in RMG.
- Do not duplicate asset constants or recalculate exact station/badge dimensions in RMG. Where placement depends on measured output, use the asset's public handles or SVG measurements. `getBBox()` reports geometry bounds in SVG user units and excludes stroke paint; use a component's corrected bounding-box API when it is available for painted bounds.
- SVG compound components may expose station coordinates or corrected boxes; translate those returned values by the compound component's SVG transform. Keep RMG responsible for the graph-derived origin and final composition.
- Station/text components may depend on SVG text measurement. Use `SvgAssetsContextProvider` and update the asset context from RMG when relevant fonts or layout inputs change. Do not introduce timers or DOM measurement as a substitute for the context unless the surrounding code already requires such a bridge.
- SVG asset alignment is an explicit cross-repository contract. Changes to shared station shapes, dimensions, anchors, transforms, or public handles should be coordinated with the `svg-assets` repository; preserve existing RMG state and package API compatibility in the meantime.
- Apply asset dimensions and stroke widths consistently with its public constants and props. Distinguish normalised or component-local coordinates from RMG canvas coordinates, and make SVG scaling explicit at the composition boundary.

## Geometry and rendering principles

Treat map layout as an analytic-geometry and graph-theory problem, not as visual alignment by eye. Station topology, branches, routes, loops, spacing, and canvas dimensions are related: derive positions and paths from the map data and layout rules, and keep calculations deterministic and testable.

Separate layout calculations from SVG presentation where practical. Reuse existing helpers and style-specific constants, avoid repeated magic dimensions, and preserve the intended SVG element/layer order when composing shapes. Changes to a layout or state shape should be reflected consistently in both the editor controls and rendered canvases.

The `StationDict` topology is a directed acyclic graph stored through each station's `parents` and `children` arrays, not necessarily a simple linear doubly linked list. Each array supports at most two IDs, and there must be at most two distinct directed paths between any pair of stations. Every parent-child edge must be reciprocal and refer to an existing station; `linestart` has no parents and `lineend` has no children. Preserve array ordering when editing or reversing topology, since rendering and branch operations use it to distinguish branch paths. In particular, `branch.right` identifies one of two children and `branch.left` one of two parents; branch and route traversal assumes these handles match the adjacency arrays. Update both ends of every changed edge together in a bulk topology update: MTR edge weighting looks up a child's first parent, so rendering assumes these links are valid. Before inserting into an existing branch, verify that the pivot is still in that branch and that the adjacent endpoints already form a reciprocal edge.

Branch and route helpers traverse outward from `linestart`, but GZMTR's `getXShare` also processes every station key and assumes each one belongs to a computed branch. An unreachable station can therefore fail rendering even when the main route is intact. When investigating a render failure, check reachability from `linestart`, reciprocal adjacency, cycles, degree limits, path counts, and branch handles—not only whether a station has non-empty `parents` and `children`. Parameter loading and migrations do not currently validate or repair adjacency. For a user-provided JSON with suspected topology damage, follow `scripts/repair-param.md`; review its report because inferred or reversed edges are heuristics, not proof of the user's intent.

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
- For UI tests, prefer `@testing-library/user-event` over `fireEvent`; query and interact through accessible roles and names, and assert user-visible or accessible outcomes.
- Keep translations consistent across the locale files when adding or changing user-facing text.

## Modal preview diagrams

Several modals preview their result before confirming (add station, new branch/external line, auto numbering). Keep them consistent:

- Reuse the shared node vocabulary in `src/components/modal/preview-node.tsx`: existing station = solid grey node, context = small dimmed grey, new station = outlined pulsing Mantine `Indicator processing` with plus icon, branch terminus = small solid primary-teal node. Labels are two centred truncated lines, Chinese first, English second; use the short `Start`/`End`/`New` labels. Out-of-scope continuation is a dashed segment, never an ellipsis node; many stations collapse to a `×N` node.
- Preview computation must mirror the underlying action exactly (same branch slice, formula and validation), not an approximation; show a placeholder until inputs are valid.
- Mantine `Stepper` (button/completed semantics) and `Timeline` (vertical only) are the wrong affordance for read-only previews. `Indicator` is inline by default and offsets nodes from the track line; make it flex with zero line-height and verify centre alignment on the rendered surface.
- The new branch/external line is primary teal; the existing main line stays grey.

## Style-specific semantics

- SHMetro: a new branch is always upper; an external line is a branch that is always at the bottom. A branch starting at the line start or ending at the line end has its own terminus node plus the new station; between existing stations it bypasses through one new station.
- Auto numbering is GZMTR-only; its preview uses the HTML `gzmtr-station-code` component from `src/components/common/` as the node, with the track in the line colour.

## Station name markup

Station names are plain strings with two conventions, in every style: `\` splits the name into lines, and `^{...}` marks free text as superscript (e.g. `Jianshe 6^{th} Road` for 建设六马路 on Guangzhou Metro Line 12). Parse with `parseStationName` in `src/util/station-name.ts` and render inside SVG `<text>` with `SuperscriptText` from `src/svgs/superscript-text.tsx`; do not re-implement parsing per style. Lines are split first, so a superscript never spans a line break, and malformed markup (empty, unclosed, lone `^`/`}`) renders literally. Plain-text contexts (selectors, preview labels, filenames) use `stripStationNameMarkup` / `stationNameLabel` from the same util so markup never leaks into labels: superscript text stays, and `\` becomes a space so names read and search naturally. Character-count layout based on a name must count the stripped name.

## Dominant baseline and text positioning

Many element positions are calculated from text geometry, and what a text element's `y`/`dy` means depends on its dominant baseline, which is mostly set outside this repo: the per-style `share_<style>.css` sheets (loaded by `use-canvas-map`) set `dominant-baseline: central` on `.rmg-name__zh` and `middle` on `.rmg-name__en` for GZMTR and MTR, while SHMetro and Shanghai Suburban Railway set neither, leaving the default alphabetic baseline. Some components also set `dominantBaseline` explicitly (e.g. `central` platform numbers), which overrides the sheet. Before positioning anything relative to a name, check which baseline that text actually has in that style; do not assume `y` is the alphabetic baseline.

- Alphabetic: `y` is the baseline glyphs sit on. Middle: `y` is the centre of the x-height, about half an x-height above the alphabetic baseline. Central: `y` is about half a cap height above the alphabetic baseline. The same `y`/`dy` therefore places text at different heights per style and per language class, and offsets tuned in one style (e.g. SHMetro) are wrong by roughly 0.26em (middle) or 0.36em (central) in another.
- A `<tspan>` with a different font size inheriting `middle`/`central` is not portable: Chromium recomputes its baseline offset from its own x-height/cap height (a 65% superscript lands about 0.09em/0.12em higher than its `dy` alone suggests), while WebKit keeps the parent font size's shift, landing the same tspan about 0.15em lower than Chromium (measured in Safari iOS, #860 — it is not non-inheritance, which would land it higher at the parent middle point). Pinning `dominant-baseline: alphabetic` on the tspan does not fix it either: WebKit ignores the pin and still applies the parent shift, turning the superscript into a subscript. `SuperscriptText` therefore feature-detects the engine once with a probe text (`getExtentOfChar` on a 65% tspan under `middle`) and adds 0.08em of `dy` raise on non-recomputing engines (tuned to match the alphabetic styles in the same engine, not Chromium's height), for middle/central styles only; alphabetic styles need no compensation anywhere. A `dy` chosen this way is baked into exported SVG, so an export made in Safari sits 0.08em high in Chromium viewers (PNG export rasterises in the same engine and is exact).
- `text-anchor` is unaffected by dominant baseline; it anchors the whole text chunk including tspans. `getBBox()`/`getExtentOfChar()` report the shifted glyphs, so measured layout stays truthful, but mixing measured boxes with hand-computed `y` offsets must account for which baseline each side uses.
- Export copies the computed `dominant-baseline` onto `text`/`tspan` elements (`src/util/export-utils.ts`), so exported SVG/PNG keeps the same positioning; a fix that only works via a stylesheet the export does not inline would not survive.
- Verify text-position changes on the rendered surface per style (Playwright `getExtentOfChar` against a reference glyph), not by reasoning from `dy` values alone. When a `useEffect` re-measures text with `getBBox()`, its dependencies must be the actual name strings (`zh`/`en` or `JSON.stringify(name)`): a `Translation` object's `toString()` is the constant `[object Object]`, so the effect never re-runs when the name changes (this left GZMTR run-in secondary-name parentheses stale).

## Useful commands

- `npx vitest run src/path/to/file.test.tsx` runs a focused test.
- `npm test` runs the test suite with coverage.
- `npm run lint` checks the repository with Biome.
- `npm run build` runs the TypeScript check and production Vite build.
- `npm run dev` starts the local development server.

Run the smallest relevant test or check for a change; use the full build or suite when the scope warrants it.

## Git naming conventions

- A new task starts with a new issue before branch/code; subtasks may share an issue, and follow-up to a closed issue may reuse its number unless the change is large.
- Name issue branches `#<issue-number>-<short-kebab-case-description>` (for example, `#833-station-branch-browser`).
- Start commit subjects with `#<issue-number>` followed by a concise imperative summary (for example, `#833 Improve station and branch browsing`). Add an optional commit body after a blank line and place trailers at the end.
- Start PR bodies with `Resolve #<issue-number>`; after merge, tick the issue acceptance checklist.
- Stack review tweaks as new commits; do not amend and force-push a branch under review.

## Preview deployment

- After pushing a branch change to the remote, an agent may trigger the `.github/workflows/build2.yml` workflow upon request.
- Select the branch that was just pushed, set `auto_deploy` to `UAT`, and set `bump_version` to `patch`.
- Do not select `PRD` for a preview deployment.
- After triggering the workflow, report the run link and do not wait for the result; it takes a while.
