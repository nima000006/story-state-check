# Story State Check

A small, local TypeScript/Node CLI that compares a built Storybook index with the UI states your team explicitly requires. Three passing stories cannot tell you that the fourth was never written.

## Start here

Open `dist/story-state-check.html` in a browser to compare the incomplete and complete Orders Table samples interactively, or paste your own JSON. The page uses the same comparison code as the CLI. It has no server, accounts, telemetry, or network dependency.

For CI, the generated CLI is a single dependency-free ES module. With Node installed, copy it beside your Storybook build and run:

```sh
node dist/story-state-check.mjs --index storybook-static/index.json --contract story-states.json
```

Append `--json` for one parseable JSON line. Exit statuses:

| Code | Meaning |
| --- | --- |
| `0` | All required IDs refer to entries of type `story`. |
| `1` | A valid index is missing one or more required stories. |
| `2` | Invalid flags, unreadable/malformed files, or unsupported schema. |

Example contract:

```json
{
  "version": 1,
  "components": {
    "dashboard-orders-table": ["default", "loading", "empty", "error"]
  }
}
```

Use the **actual Storybook ID parts** from the built index; the checker looks for exact `component--state` strings, not a component's filename or a localized story label. Set explicit Storybook IDs where naming stability matters. Only `v: 5` indexes are supported. The CLI accepts local JSON files, up to 10 MiB each, and never executes project source or files named in the index. It checks story existence, not rendered behavior, assertions, coverage within a story, or whether the state was named accurately.

### Recreate the examples

```sh
node dist/story-state-check.mjs --index fixtures/index-missing.json --contract fixtures/contract.json
# MISSING · 3/4 required stories found.
#   - dashboard-orders-table--error

node dist/story-state-check.mjs --index fixtures/index-complete.json --contract fixtures/contract.json --json
# {"status":"pass","expected":4,"present":4,"missing":[]}
```

### Build and test

Node 22.18+ is the supported development runtime. `npm test` rebuilds the two standalone outputs from their shared source and runs the CLI/validation tests without installing any dependencies.

The integration fixture is a real React Storybook with a deliberately absent Error story in one build. To build both versions, check their generated indexes, and assert the resulting exit codes:

```sh
npm ci
npm run build
npm run verify:storybook
```
