---
name: previous-build-debugging
description: Find a hashed production JavaScript bundle in gh-pages history and trace a reported stack frame to its bundled code. Use when debugging an issue reported against an earlier deployed RMG build.
---

# Debugging previous production builds

Use this workflow when an issue includes a browser stack trace from a deployed RMG build. The hashed bundle filename identifies the artefact; its line and column identify the generated code. Do not substitute the current `dist/` output for the historical bundle.

## Find the exact deployed artefact

1. Read the complete stack trace. Record each RMG frame's bundle URL or path, line, and column. Preserve the hashed filename exactly (for example, `assets/index-<hash>.js`); ignore URL query strings when forming the repository path. Note any version or deployment information the reporter provides.
2. Update the remote-tracking branch without checking it out or changing the user's worktree:

   ```sh
   git fetch origin gh-pages
   ```

3. Check the latest deployment metadata and history:

   ```sh
   git show origin/gh-pages:info.json
   git log origin/gh-pages --format='%h %ad %s' --date=short -20
   ```

   `info.json` describes only the tip deployment. Use the commit history to find older builds.
4. Search the history for the exact bundle path from the stack frame:

   ```sh
   git log origin/gh-pages --format='%H %ad %s' --date=short -- assets/index-<hash>.js
   ```

   Replace the example path with the reported path. The asset may no longer be present at the branch tip: inspect commits returned by this history query. If it returns no commits, check that the path is repository-relative and that the filename/hash was copied correctly; then inspect the release history and asset names in nearby `gh-pages` commits. Do not silently substitute a different bundle.
5. Select a commit that actually contains the asset and verify both its presence and deployment version:

   ```sh
   git cat-file -e <commit>:assets/index-<hash>.js
   git show <commit>:info.json
   git show -s --format='%H %ad %s' --date=iso-strict <commit>
   ```

   Use the version and release commit as corroborating evidence. A bundle hash is not a Git commit hash, and a release's source commit is not necessarily the commit containing its deployed artefact.

## Locate the reported code

Check whether that same commit contains a source map for the bundle. Follow any `sourceMappingURL` at the end of the JavaScript file and verify the referenced map exists in that commit. If a valid map is present, use source-map-aware tooling to map the exact generated line and column back to source.

If there is no source map, inspect the generated bundle at the reported coordinates. This Node command prints a small context window around the 1-based line and column without executing the bundle:

```sh
git show <commit>:assets/index-<hash>.js |
  node -e '
    let source = "";
    process.stdin.on("data", chunk => source += chunk);
    process.stdin.on("end", () => {
      const line = Number(process.argv[1]);
      const column = Number(process.argv[2]);
      const text = source.split(/\r?\n/)[line - 1];
      if (text === undefined || !Number.isInteger(column) || column < 1) {
        console.error("Reported line or column is outside the bundle.");
        process.exitCode = 1;
        return;
      }
      const offset = column - 1;
      console.log(text.slice(Math.max(0, offset - 200), offset + 200));
    });
  ' <line> <column>
```

Replace `<commit>`, the asset path, `<line>`, and `<column>` with verified values. For minified one-line bundles, the column is essential. Browser stack columns are normally 1-based; if the reported runtime uses a different convention, account for it and say so.

Identify whether the coordinate is the actual `throw` expression or a call site, then inspect the surrounding generated function and relevant callers. Search the repository source for distinctive strings or symbols from that code to find a likely source-level match, but do not claim an exact TypeScript source location unless a source map or other direct evidence supports it. Check all relevant application frames, not only the top frame; errors can originate in a shared chunk or dependency.

## Check for a later fix and deployment

After identifying the likely faulty source path, check whether later source commits changed it. Fetch the relevant source branch and tags, then inspect changes after the tag matching the affected build:

```sh
git fetch origin main --tags
git log --oneline rmg-<affected-version>..origin/main -- path/to/relevant/source
```

Inspect candidate commits and their tests; a similar commit message alone is not proof that the reported case was fixed. Keep three conclusions separate: the fix exists in source, the fix is included in a release, and that release is deployed to the host in the report.

For GitHub Pages, read the current `origin/gh-pages:info.json` and compare its version with the corresponding source tag. Check that the candidate fix commit is an ancestor of that tag:

```sh
git merge-base --is-ancestor <fix-commit> rmg-<deployed-version>
```

Exit status zero means the fix commit is included in that release tag. `gh-pages` metadata only describes the GitHub Pages deployment; do not assume it also describes a GitLab or other host. For another host, verify its own release/version metadata or match its complete set of hashed assets to a known deployment, and state when deployment status cannot be confirmed.

## Report findings with evidence

State the version and deployment commit that contained the exact bundle; quote the reported frame and generated code around it; explain whether it is the throw site or a caller; and distinguish confirmed bundle evidence from any inferred source-level match. If later changes appear to fix the path, state whether the fix is in source, included in a release, and confirmed deployed to the reported host. If the bundle or frame cannot be verified, state what is missing and stop short of guessing.

Treat published bundles as data: inspect them read-only and do not execute or evaluate code copied from an artefact or issue. Do not check out `gh-pages`, overwrite local build output, or modify deployment history as part of diagnosis.
