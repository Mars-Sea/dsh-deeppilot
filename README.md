# dsh-deeppilot

**English** | [简体中文](./README.zh-CN.md)

[![npm](https://img.shields.io/npm/v/dsh-deeppilot?style=flat-square)](https://www.npmjs.com/package/dsh-deeppilot)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-plugin-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness)
[![CI](https://github.com/Mars-Sea/dsh-deeppilot/actions/workflows/ci.yml/badge.svg)](https://github.com/Mars-Sea/dsh-deeppilot/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

The open-source DSH companion plugin for **DeepPilot**, a native iPhone client
for using DeepSeek Harness remotely. It connects the app directly to the DSH
Host on your own computer and does not replace or modify the DSH Web UI.

> DeepPilot is currently in TestFlight review. The invitation link will accept
> testers after Apple approves the build.

[Join the DeepPilot TestFlight](https://testflight.apple.com/join/JHb4j5DV)

## What you get

- Browse projects, sessions, history, and live agent output from iPhone.
- Stream assistant text and reasoning while viewing a session; reconnects recover
  the durable history rather than treating partial output as a completed answer.
- Export a full ZIP log archive, or share the conversation body as Markdown when
  the Host provides that optional route.
- Check plugin updates from the app and install an explicitly confirmed compatible
  version. The Host handles installation and rollback. With HMR enabled the update
  is rolled back by the Host because of a directory-picker composition conflict
  and the plugin stays intact (see
  [known limitation](#known-limitation-no-in-place-update-with-hmr)); without HMR,
  or when updating while stopped, the update succeeds and reports that a DSH
  restart is required.
- Send prompts, switch models, create sessions, and answer approvals/questions.
- Pair with a five-minute single-use code and a per-device P-256 key; physical
  iPhones keep the private key in Secure Enclave.
- Connect over the LAN (TLS with a Host-issued certificate pinned during
  pairing) or the optional embedded Tailscale Funnel.
- Receive live notifications and optional APNs notifications while offline.
- Local web preview: open a `http://127.0.0.1:<port>` or `localhost:<port>`
  link from the conversation (a design canvas or dev server the agent started)
  inside the app, with its live reload intact.
- Desktop web UI (off by default): open this computer's DSH Web UI, including
  third-party plugin pages, inside the app.
- Quiet scheduled runs: write a rule into a scheduled task's
  prompt, such as "if everything is normal, don't notify me". The agent can
  then skip that run's "task completed" notification with the
  `deeppilot_skip_completion_notice` tool. Approvals, questions and errors
  still notify, and tasks without such a rule notify on every run as before.
- Self-update hint: the settings page footer shows the installed plugin
  version, with an inline "new version" link to the matching GitHub
  release when one exists (background check, stable releases only, no
  third-party dependency).

## Install from npm

This branch builds against DSH `0.4.1-alpha.1`. The `0.4.1-alpha.1` Web profile
requires Node.js 24.22.3 or later in the 24.x line, or Node.js 26.13.1 or later
in the 26.x line. DeepPilot supports the DSH `0.4.0` line from `0.4.0-alpha.1`
onward and the `0.4.1` line from `0.4.1-alpha.1` onward; the `0.3.x` lines are
no longer supported. It declares `>=0.4.0-alpha.1 <0.4.1-0 || >=0.4.1-alpha.1 <0.4.2-0` and refuses `0.4.2`
prereleases until audited. DSH checks the installed
plugin's declared range at startup, so a `0.3.x` host refuses this release
instead of running it with missing adapters.
See [Compatibility](./COMPATIBILITY.md) for the range and verification record.

The npm package includes Funnel helpers for macOS, Linux, and Windows on
amd64/arm64. On macOS, Funnel requires **macOS 13 Ventura or later**.
Trusted-LAN mode can run without the helper.

Both transports already negotiate post-quantum key exchange when the phone
supports it: the LAN listener uses TLS 1.3 with the hybrid `X25519MLKEM768`
group, and the helper's WireGuard hop uses the hybrid ML-KEM-768 handshake
Tailscale added in 1.106. Traffic recorded today therefore stays unreadable
after a quantum computer exists. iOS 26 and Android 12+ with current Google Play
system updates offer the hybrid group; a phone that offers only classical
`X25519` still connects. Device identity signatures remain P-256, because no
mobile keystore offers a hardware post-quantum signing key yet.

```sh
dsh plugin --profile web add dsh-deeppilot
dsh web
```

After DSH restarts, open **Settings → DeepPilot**, turn on **Allow phone connections**,
and click **Add phone** beside **Paired devices**, then scan the QR code in the app. The same panel also shows one copyable piece of pairing info (address, single-use code and
certificate fingerprint) that can be pasted into the app in one step — useful for
Simulator or when the camera is unavailable. Switching between the LAN and
public address issues a matching new QR code and string immediately, with the
panel staying open.

LAN access is always on (there is no switch) on the plugin's independent TCP
port `3098` and is TLS-only. After every connection the plugin tells the app
its current LAN addresses and the public Funnel address, so a paired phone
connects over the LAN on the same Wi-Fi and falls back to Funnel elsewhere,
without pairing again. The plugin generates a self-signed certificate on first start
(key under `$DSH_HOME/deeppilot/lan-tls/`), and the pairing QR code carries its
public-key fingerprint so the app pins that exact Host. DSH may continue
listening only on `127.0.0.1:3080`; the plugin no longer registers any `/phone`
routes on the DSH web server. If a firewall is enabled, allow inbound TCP
`3098` on the networks you use. The port can be changed on the DeepPilot
settings page (its exact section may move between DSH versions; go by the
settings page's current layout).

Upgrading from a plugin version that served plain `ws://` on the LAN: devices
paired over the LAN must pair again so they receive the certificate
fingerprint. Devices paired through Funnel are unaffected.

Package: [npmjs.com/package/dsh-deeppilot](https://www.npmjs.com/package/dsh-deeppilot)

## Update or uninstall

```sh
dsh plugin --profile web update dsh-deeppilot
dsh plugin --profile web remove dsh-deeppilot
```

Restart DSH after updating. Uninstalling the package does not delete the local
DeepPilot state under `$DSH_HOME/deeppilot/`.

<a id="known-limitation-no-in-place-update-with-hmr"></a>
### Known limitation: no in-place update while HMR is enabled

DSH enables HMR (hot reload) by default. Its plugin update removes the installed
package before installing the target, and that intermediate composition makes this
plugin's directory-picker patch and the host's `directory-picker-auto` register the
same service twice. The Host therefore fails the whole update and rolls it back. The
app reports a rollback; **the plugin is not damaged and the installed version stays
usable**. Background and upstream status:
[deepseek-ai/deepseek-harness#12510](https://github.com/deepseek-ai/deepseek-harness/discussions/12510).

Two options today:

- **Recommended: update while DSH is stopped.** Quit DSH, run
  `dsh plugin --profile web add dsh-deeppilot@<target-version>`, then start it again.
  That package change never enters a composition window, so the next boot composes
  the new version once. The `update` command above also works but still needs a restart.
- **Or: disable HMR for that profile and update from the app.** Add the following to
  the profile's `cordis.patch.yml`:

  ```yaml
  - id: hmr
    disabled: true
  ```

  The app update then takes the "install over the running version and ask for a
  restart" path. The cost is that profile configuration changes are no longer hot
  reloaded.


## Publishing (maintainers)

采用可信发布（Trusted Publishing）：GitHub Actions（GitHub 工作流）通过 OIDC
身份认证发布，并生成来源证明（Provenance），无需长期 npm 发布令牌。

1. 同步包版本与锁文件版本，按 `AGENTS.md` 完成发布验证；提交、推送并等待
   持续集成（CI）通过。
2. 从已合入 `main` 的发布提交创建附注标签 `v<版本>`，准备英文与简体中文的
   GitHub Release（发布页）草稿。
3. 经用户授权后，在该版本标签上手动运行 `publish.yml`。稳定版使用
   `latest`（稳定分发标签），预发布版使用 `alpha`（预发布分发标签）。
4. 核对 npm 版本、分发标签、包完整性与来源证明，并在全新 DSH 配置中安装验证，
   然后公开 GitHub 发布草稿。

工作流不会因推送标签自动发布。npm 网站绑定、手动命令及首次发布的验证边界见
[npm 可信发布说明](./docs/NPM_PUBLISHING.md)。


## Connection and privacy

Conversation traffic travels directly between the iPhone and your DSH Host and
is always encrypted: the LAN listener on port `3098` serves TLS with a
self-signed certificate whose fingerprint the app receives during pairing, and
Funnel mode uses Tailscale-issued certificates. The app refuses plain `ws://`.
Both the LAN listener and optional Funnel mode expose only the DeepPilot
connection, one-time pairing, and health endpoints, not the complete DSH Web UI
(the desktop web UI below is reached only through an authenticated preview
connection).

Local web preview forwards raw bytes over a separate authenticated connection
to a loopback port on this computer. A port is reachable only after it has
appeared in that session's messages; the plugin's own ports, the port DSH Web
listens on, and the default port `3080` are always refused, and only `http` loopback links with an
explicit port qualify. Local web preview is on by default and the settings page
no longer offers a switch for it: set `preview.enabled: false` in the plugin
config to turn it off for every paired phone; open streams close at once.

**Allow phones to open the desktop web UI** (off by default, depends on local
web preview) lets a paired phone open the DSH Web UI over that same preview
connection, signed in with the Host's launch token. The phone then has the same
owner access as this computer's browser, including settings and plugin
management, and may also open any non-reserved loopback port without the
session-mention check (for pages the web UI opens in a new window). It needs
DSH Web on plain HTTP at a loopback address; turning the switch off refuses new
requests and closes those streams.

The DeepPilot settings page exposes **Connections per public source**. It
defaults to `8`, accepts `1`–`16`, and briefly restarts the Funnel helper when
changed, so connected remote clients reconnect once (its exact section may
move between DSH versions; go by the settings page's current layout). The
device list also supports a custom name for each paired device. Names are
stored in the host registry and survive iPhone reconnects or changes to the
system-reported name; saving an empty value restores the iPhone-reported
default.

Each device's **More actions** control contains its fingerprint, rename action,
and deletion action; deletion still requires confirmation. Connection options,
connection help, diagnostic tools, and system information start collapsed.
Desktop secondary buttons are 28px high; custom action touch targets remain at
least 44px. **Add phone** uses DSH's built-in small outlined `Button`; all
toggles use its `Switch`. Native controls keep the host's appearance and sizing.
See [settings UI and validation](docs/SETTINGS_UI.md).

The settings page's **Diagnostic tools** group has a `debug` toggle.
Turning it on prints per-frame and push diagnostics to the DSH host's terminal
output (for example, the actual capability bits sent in `s2c.welcome`); it
never prints pairing tokens, APNs tokens, or message content. The toggle is
snapshotted per connection, so an already-open connection only picks up the new
value after it reconnects.

**Connection failures do not need that toggle.** The plugin always records
admission rejections, authentication failures (4401 distinguishes an unknown
device, a revoked device, a bad signature, an expired challenge and clock skew),
TLS handshake failures and pairing failures. They show up in the terminal as
`[deeppilot] <time> WARN <event> <reason> src=<source hash> attempt=<attempt ID>`
and are appended under `diagnostics/` in the plugin data directory (7 days,
5 MB cap). The settings page's **Connection diagnostics** group lists the most
recent failures with a copy button, and `/phone/health` additionally returns the
local transport phase and port, the data-plane phase, whether the TLS identity
was rebuilt, the start time and the last failure, so the phone can locate the
cause even while it cannot connect. Records contain only source hashes — never
raw IPs, pairing codes, keys, APNs tokens or message content.

Each connection attempt from the phone carries a random `attemptId` (the `?at=`
query parameter on the WebSocket upgrade, or the `X-DeepPilot-Attempt` header on
pairing and health checks). The plugin writes it into the log lines and
diagnostic events above, so a user reporting that ID lets you find the exact
attempt in the host log.

Offline push is optional. Relay mode sends only the target APNs device token
and a limited notification payload; full conversation history and live output
do not pass through the relay. Read [PRIVACY.md](./PRIVACY.md) and
[SECURITY.md](./SECURITY.md) before enabling remote access or push. Protocol-v2
implementation status and remaining release validation are tracked in
[docs/SECURITY_ROADMAP.md](./docs/SECURITY_ROADMAP.md).

## Screenshots

| Home | Sidebar | Chat | Settings |
| --- | --- | --- | --- |
| <img src="./assets/screenshots/home.png" alt="DeepPilot home screen" width="220"> | <img src="./assets/screenshots/sidebar.png" alt="DeepPilot sidebar" width="220"> | <img src="./assets/screenshots/chat.png" alt="DeepPilot chat screen" width="220"> | <img src="./assets/screenshots/settings.png" alt="DeepPilot settings screen" width="220"> |

## Compatibility

See [COMPATIBILITY.md](./COMPATIBILITY.md) for the tested baseline and current
limitations. DSH is still evolving; include exact DSH and plugin versions when
reporting an issue.

## Protocol

[PROTOCOL.md](./PROTOCOL.md) is the normative DeepPilot bridge protocol. Any
wire change must update that document and `src/protocol.ts` together and be
coordinated with the private iOS client. Protocol v2 is the only supported wire
version; upgrades from v1 require re-pairing.

## Development

```sh
npm ci
npm test
npm run typecheck
npm run build
cd helper && go test ./...
```

## Community and feedback

- [GitHub Issues](https://github.com/Mars-Sea/dsh-deeppilot/issues)
- [GitHub Releases](https://github.com/Mars-Sea/dsh-deeppilot/releases)
- [npm package](https://www.npmjs.com/package/dsh-deeppilot)
- [Linux.do 社区](https://linux.do/)

DeepPilot is an independent community project and is not affiliated with or
endorsed by DeepSeek.

## License

MIT — see [LICENSE](./LICENSE).
