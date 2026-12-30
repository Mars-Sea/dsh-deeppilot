# Compatibility

This branch builds against DSH `0.4.1-alpha.1`. The `0.4.1-alpha.1` Web profile
requires Node.js 24.22.3 or later in the 24.x line, or Node.js 26.13.1 or later
in the 26.x line. The plugin declares `>=0.4.0-alpha.1 <0.4.1-0 || >=0.4.1-alpha.1 <0.4.2-0` in `engines.dsh`
and its DSH peer declarations. This admits the `0.4.0` line from `0.4.0-alpha.1`
and the `0.4.1` line from `0.4.1-alpha.1` in both npm peer resolution and DSH
activation; every `0.3.x` release is refused. Development pins build against
DSH `0.4.1-alpha.1`, Cordis `4.3.1-alpha.1`, and Schemastery `3.21.1-alpha.1`,
while the vendor peer ranges also keep the earlier alpha and rc vendors. The
`0.4.1-alpha.1` audit read the `0.4.0-rc.2` and `0.4.1-alpha.1` upgrade guides
and compared the imported/called package surfaces; its outcome is recorded
below and in [the DSH release record](./docs/DSH_RELEASE_MEMORY.md).

| Component | Contract |
|---|---|
| DSH history | `SessionController.events` reads the original event records. The bridge converts the phone's exclusive sequence to the Host's inclusive cutoff. |
| Model catalog | `ctx.modelController.catalog()`, read per call so a late-mounting controller is picked up. The `0.2.x` `SessionController.modelCatalog()` path is removed. |
| DSH interactions | The resident client uses the Node Client exports and `installConnection`. It creates an owner/answer Peer for the Gateway stream and the shared Fetch handler. |
| Project files | `workspaceFiles.scopeOf` supplies the current root (`workspaceRoot` on `0.4.0-alpha.1`, `roots` on `0.4.0-alpha.2`+); the adapter uses the matching legacy or `WorkspaceLocation` RPC shape. Browsing can be turned off in the plugin settings. |
| Phone bridge | DeepPilot protocol v2 |
| Remote access | Tailscale Funnel on ports 443, 8443, or 10000 |
| Funnel helper platforms | macOS 13 Ventura or later, Linux, and Windows, on amd64 and arm64 |

The Host adapter retains a stable bridge-facing API, so protocol and device
compatibility do not depend on the shape of DSH controllers. See the
[DSH release record](./docs/DSH_RELEASE_MEMORY.md) for installation, runtime,
and phone-protocol verification.

## Separate protocol and data boundaries

- Protocol v2 is the only supported phone wire version. Protocol-v1 devices must pair again. The LAN listener uses its own TLS identity and certificate pinning; old LAN pairings without a fingerprint must also pair again.
- The current app accepts the `deeppilot://pair` link and the JSON pairing payload. Bearer authentication, URL credentials, and first-frame shared tokens are rejected; devices register a P-256 public key and sign each WebSocket challenge.
- The plugin's persisted device and Funnel state migration remains separate from DSH API version support. Session logs written by earlier DSH builds are readable only when the current Host's own history reader accepts them; this plugin does not rewrite those logs.
- An unavailable optional OS facility, transport, or controller disables its dependent capability without crashing the Host.
- Local web preview (`welcome.capabilities.localPreview`) is plugin-level and needs no new Host interface: it reads session history through the existing history adapter to check that a port was mentioned, and forwards TCP to loopback with Node `net`. Its data frames are binary in both directions and pass through the Funnel helper unchanged. Older apps never open a `clientRole: "preview"` connection and older plugins never advertise the bit. Devices whose stored scopes equal either earlier full default set gain `preview.open` on load and when an older app pairs; a narrowed set is never widened. Earlier apps decode `welcome.scopes` as a closed enum and treat an unknown value as an incompatible plugin, so `preview.open` is listed only in the preview connection's welcome; main and widget welcomes omit it while authorization still applies.
- Desktop web UI (`welcome.capabilities.hostWeb`) uses the login URL the authentication plugin contributes through `webserver/entry-url` and requires loopback. The plugin reserves the DSH port and requires the `hostweb.open` device scope and `preview.hostWeb` setting. That setting defaults to `false`. See the [phone protocol](./PROTOCOL.md#电脑端网页v2-可选扩展) for authorization.
- Binary frames (`welcome.capabilities.binaryFrames`) are a plugin-level option between this plugin and the phone and do not depend on the DSH Host. The phone opts in per request with `binary: true`; older apps never do and keep receiving base64 text frames byte-for-byte as before, and older plugins ignore the field. The Funnel helper is a standard reverse proxy and passes binary WebSocket frames through unchanged.

## Schedules ship with the Web composition

The Web profile mounts DSH's host-level Schedule service. The plugin probes its
availability and exposes both schedule capabilities when the service is ready.
Session-level requests from older protocol v2 apps map to host-level tasks.
See [the schedule protocol](./PROTOCOL.md#schedule-宿主级任务扩展可选-v2-能力)
for the request mapping.

## Configuration migration

The verbose-diagnostics field moved from the top-level `debug` to
`diagnostics.debug` and gained a settings-page switch. A config file that still
carries the old top-level `debug: true` is accepted but that value is ignored:
verbose logging must be turned on again from the settings page. No other config
field changed shape, and the old key is not read anywhere in this version.

## 0.4.0-alpha.1 audit outcome

- **Upgrade guide.** Read all 40 guides under `v0.3.0-rc.2`, `v0.3.0-rc.3`, `v0.3.0-rc.4` and `v0.4.0-alpha.1`. Those that reach the plugin are `session-history-events`, `workspace-identity-by-id`, `workspace-environment`, `workspace-client-environments` and `cordis-associate-colon`; the two compaction guides affect only the synthetic smoke fixture's context window. The CUA, execution-host, forge/worktree, model-catalogue, session-persistence, subagent, credentials, auxiliary-model, agent-carrier and job-registry guides have no plugin call site.
- **Adaptations.** `SessionController.page` became `SessionController.events`, returning `{ records, hasMore }`; the bridge keeps mapping the phone's exclusive `beforeSeq` to an inclusive `throughSeq`. Host-level schedule create/edit requests now forward the optional `workspaceId` alongside `cwd` and `agentPreset`, because a new Session is no longer placed in a Workspace by its cwd. The client resolves its namespace through `ctx.get('remote:deeppilot')`. The same `workspaceId` field is mirrored in the iOS and Android protocol models. Cordis is `4.2.2-alpha.3` and Schemastery `3.20.2-alpha.3`; the development DSH pins and the compatibility gate use `0.4.0-alpha.1` at the `>=0.4.0-alpha.1 <0.4.1-0` range.
- **Verification.** `npm test` ran 800 tests: 798 pass, 0 fail, 1 existing skip, 1 existing todo; `npm run typecheck`, `npm run build`, `npm run check:config-schema`, `npm run smoke:helper`, all six `bin/SHA256SUMS`, and the helper Go tests pass after unsetting the stale `GOROOT`. An isolated 0.4.0-alpha.1 Web host accepted the linked bundle, answered `/phone/health` 200 (`protocolVersion` 2, `serverVersion` 0.10.1, data plane active), passed `smoke-live.mts commands` 29/29 and a 6/6 real-WSS schedule `workspaceId` create/view/delete probe, and rendered the DeepPilot settings page in Chrome with no console or page errors. iOS `HostScheduleTests` passed 33/33 and Android `:core:test` passed under JDK 21.
- **Boundaries.** Runtime checks used an isolated `DSH_HOME`, a synthetic device and a synthetic local model. The active `web` profile was not restarted, so it keeps its old bundle until reload; real phones, Funnel, APNs, provider turns and hosted Web UI on the production profile remain unverified. The Web UI's one historical-failure entry in the isolated settings page is the throwaway probe's WebSocket closing with code 1005 without a close code, not a plugin failure. Details are in [the DSH release record](./docs/DSH_RELEASE_MEMORY.md).

## 0.4.0-rc.1 audit outcome (2026-12-28)

- **Upgrade guide.** Registry tarballs for `0.4.0-alpha.1`, `0.4.0-alpha.2`, `0.4.0-alpha.3` and `0.4.0-rc.1` were compared path-by-path over the complete resolved package tree (738 packages in rc.1, including peers and unhoisted runtime packages, plus every `cordis.patch.yml`). The rc.1 package adds no upgrade-guide directory or item; the new guides end at `v0.4.0-alpha.3`, so the rc.1 delta is taken from the full tree diff.
- **Adaptations.** The only plugin call surface broken by the new releases is `workspaceFiles`: `0.4.0-alpha.2` moved `WorkspaceFileScope.workspaceRoot` to `roots` and changed all six file RPCs to `(scope, WorkspaceLocation { path, hostId? }, ...)`, requiring absolute paths. `src/session-resources.ts` now detects the scope shape and calls either shape; `workspaceFiles.stat/read/readBytes/list/search`, deliverables, search results and the phone wire remain compatible. `cordis`, `schemastery`, and the `0.4.0` packages otherwise keep the plugin's imported/called surfaces. Development pins are `0.4.0-rc.1`, Cordis `4.3.0`, and Schemastery `3.21.0`; `engines.dsh` and DSH peer ranges stay `>=0.4.0-alpha.1 <0.4.1-0`, while vendor peer ranges admit both alpha and rc vendors. Phone protocol v2 and stored state do not change.
- **Verification.** `npm test` ran 813 tests (811 pass, 0 fail, 1 existing skip, 1 existing todo, with the pre-existing auth-replay TODO assertion recorded); `npm run typecheck`, `npm run build` (regenerated `lib/`), `npm run check:config-schema -- 0.4.0-rc.1`, `npm run smoke:helper`, all six `bin/SHA256SUMS`, and `(cd helper && env -u GOROOT go test ./...)` pass. An isolated `0.4.0-rc.1` Web host with the linked bundle returned `/phone/health` 200 (`protocolVersion` 2, `serverVersion` 0.11.0-alpha.1, `dataPlane` true, local phase online), passed `smoke-live.mts commands` 29/29 and a 6/6 real-WSS schedule `workspaceId` create/view/delete probe, and rendered the DeepPilot settings page in Chrome with no console or page errors. iOS `HostScheduleTests` and Android `:core:test` results are recorded in the DSH release record below.
- **Boundaries.** Runtime checks use an isolated `DSH_HOME`, synthetic device and synthetic local model; the active production `web` profile and port 3080 were not restarted or modified. Real phones, Funnel, APNs, provider turns, hosted production Web UI, and real-disk workspace file browsing beyond the synthetic probes remain unverified. Details are in [the DSH release record](./docs/DSH_RELEASE_MEMORY.md).

## 0.4.1-alpha.1 audit outcome (2026-12-30)

- **Upgrade guide.** Read the 18 new items under `v0.4.0-rc.2` (1) and `v0.4.1-alpha.1` (17), plus the revised `v0.4.0-alpha.2/explicit-hostid-workspace-files` and `v0.2.2-rc.1/subagent-interrupt-default`. The plugin is affected by the Cordis `ctx.plugin()` deprecation (`ctx.use()` migration) and, only when a Host configures an installation directory, `workspace/installation-directory` on `workspaceController.create`. The latter is set by the Windows Desktop profile, while the plugin's documented target is the `web` profile; no protocol field was added. The new `workspace-file/changed` read error is not in a guide and currently falls back to `E_INTERNAL`. The remaining guides have no incompatible plugin call site: agent preset select, auto-review response review, DeepSeekAccount split, local shell providers, file write creation mode, sidebar code viewer, inbox projection, session modes/default `ptc`, browser binary Remote results, CUA presets, and pi-ai 1.12 catalog.
- **Adaptations.** `engines.dsh` and all ten DSH peer ranges now declare `>=0.4.0-alpha.1 <0.4.1-0 || >=0.4.1-alpha.1 <0.4.2-0`, keeping the `0.4.0` line while admitting the `0.4.1` alpha line in both npm prerelease resolution and DSH activation. Vendor peer ranges add `~4.3.1-alpha.1` and `~3.21.1-alpha.1`; development pins/lock move to DSH `0.4.1-alpha.1`, Cordis `4.3.1-alpha.1`, and Schemastery `3.21.1-alpha.1`. `src/dsh-remote-interactions.ts` uses `ctx.use()`. Phone protocol v2, stored state, and the iOS/Android mirrors do not change.
- **Verification.** `npm test` ran 813 tests (811 pass, 0 fail, 1 existing skip, 1 existing todo); `npm run typecheck`, `npm run build` (regenerated `lib/`), `npm run check:config-schema -- 0.4.1-alpha.1`, `npm run check:config-schema -- 0.4.0-rc.1`, `npm run check:docs`, and `git diff --check` pass. An isolated linked Web profile under `/tmp/dsh-home-041-repo-verify` booted the installed 0.4.1-alpha.1 CLI on port 53901; `/phone/health` returned 200 (`protocolVersion` 2, `serverVersion` 0.11.1, `dataPlane` true, local phase online). The isolated host was stopped and the production `web` profile and port 3080 were not modified.
- **Boundaries.** Runtime checks used an isolated `DSH_HOME` and no real phone pairing, Funnel, APNs, provider turn, or production reload. The production profile still rejects this branch's previous bundle until the widened 0.11.1 build is installed and restarted. No package version bump, commit, push, tag, or publish was performed.


## Historical DSH audits

Earlier DSH compatibility audits (`0.2.0-rc.1` through `0.2.2-rc.1`) are archived in [docs/archive/COMPATIBILITY_HISTORY.md](./docs/archive/COMPATIBILITY_HISTORY.md).
