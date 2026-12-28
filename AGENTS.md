# AGENTS.md — dsh-deeppilot

Public source of truth for the DSH plugin, npm package, Funnel helper, `lib/`,
and protocol v2 (`PROTOCOL.md` ↔ `src/protocol.ts`).

## Cross-client & security guardrails

- Coordinate wire changes with the iOS and Android mirrors (v1 devices re-pair)
  and keep `/phone` and `/phone/health` compatible with current mobile clients.
- Edit `tests/fixtures/*.json` only here; afterwards run
  `scripts/sync-protocol-fixtures.sh` in each client checkout. Regenerate
  `tests/fixtures/auth-vectors.json` with `npx tsx scripts/gen-auth-vectors.mts`
  only together with `PROTOCOL.md` and Swift/Kotlin mirrors.
- Never pass raw message bodies, reminder prompts, or tool arguments to loggers.

## Checks & release authorization

- Run local checks directly without asking: `npm run check:docs` +
  `git diff --check` for docs; `npm test`, `npm run typecheck`, `npm run build`
  (commit regenerated `lib/`) for TS; `go test ./...`, rebuild binaries,
  `bin/SHA256SUMS`, `npm run smoke:helper`, and merge
  `chore/helper-matrix-refresh` before tagging for `helper/`.
- Pushing, tagging, publishing, and GitHub Releases require user authorization
  (a named release request authorizes all steps below).
- Release: bump `package.json` + `package-lock.json`, run `npm run verify:release`,
  draft `docs/RELEASE_NOTES-X.Y.Z.md` (user-visible bullets, compatibility last,
  ≤1 key number/item), push + wait for CI, tag annotated `vX.Y.Z`, dispatch
  `.github/workflows/publish.yml` on that tag (`latest`/`alpha`; see
  `docs/NPM_PUBLISHING.md`), verify npm install in a clean `DSH_HOME`, then
  publish the GitHub Release.
