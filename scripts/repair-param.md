# Repairing an uploaded RMG parameter

Use `repair-param.mjs` when an uploaded RMG JSON parameter fails to render and its station topology is suspected to be inconsistent. The tool repairs `stn_list` topology; it does not repair arbitrary style, rendering, or parameter-schema errors.

## Run it

```sh
node scripts/repair-param.mjs /path/to/uploaded-param.json
```

By default, the script writes `uploaded-param.repaired.json` beside the input. An output path can be supplied explicitly:

```sh
node scripts/repair-param.mjs /path/to/uploaded-param.json /path/to/repaired-param.json
```

The input is never overwritten. The output path must not already exist. The script prints every topology change. If it cannot recover a valid route from `linestart` to `lineend`, it exits with an error and writes no output.

## Repair policy

The script rebuilds adjacency from both `parents` and `children` declarations. Edges declared by both endpoints take priority. One-sided edges are restored only when they preserve these invariants:

- The graph is a directed acyclic graph.
- Every edge has reciprocal parent and child references.
- Each station has at most two parents and at most two children.
- There are at most two directed paths between any pair of stations.
- `linestart` has no parents, `lineend` has no children, and retained stations lie on a complete `linestart`-to-`lineend` route.

Before removing a station that is not on a complete route, the script tries to reconnect it when it has exactly one existing parent and one existing child. It tests the declared direction first, then the reversed direction; it keeps a direction only if the station becomes part of a complete route without breaking an invariant. Names beginning with “Unnamed” are considered first as a recency hint, but do not determine whether a station is retained. Stations with no safe inferred connection are removed and reported. Invalid branch handles are rebuilt or removed as needed; `current_stn_idx` and the loop midpoint are updated if their stations were removed.

This is a conservative heuristic, not a guarantee of recovering the user's intent. In particular, a reversed connection may be structurally valid but differ from the user's intended direction. Agents should review the printed changes, especially any reversed edges or removed stations, and tell the user what changed. Do not silently replace the uploaded file; provide the repaired output as a separate candidate.

Run the utility's regression tests with:

```sh
node --test scripts/repair-param.node-tests.mjs
```

## Deferred maintenance plan

This is not part of the current repair utility. To reduce drift between the CLI and RMG, a future change should extract shared topology invariants and validation into a runtime-compatible module under `src`, then have the application and repair CLI use that module. The CLI currently runs as plain Node ESM; importing TypeScript directly would require a build step or TypeScript loader. Prefer a module that Node can import directly and the application build can bundle, avoiding a separate CLI build. Keep repair heuristics in the CLI unless the application itself needs them, and add tests that verify both consumers use the same graph constraints.
