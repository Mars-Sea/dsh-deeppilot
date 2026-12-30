# dsh-deeppilot

[English](./README.md) | **简体中文**

[![npm](https://img.shields.io/npm/v/dsh-deeppilot?style=flat-square)](https://www.npmjs.com/package/dsh-deeppilot)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-plugin-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness)
[![CI](https://github.com/Mars-Sea/dsh-deeppilot/actions/workflows/ci.yml/badge.svg)](https://github.com/Mars-Sea/dsh-deeppilot/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

**DeepPilot** 的开源 DSH 配套插件。DeepPilot 是一款原生 iPhone 客户端，
可远程使用 DeepSeek Harness；插件让 App 直接连接用户自己电脑上的 DSH Host，
不会替换或修改 DSH Web UI。

> DeepPilot 目前正在等待 TestFlight 审核。Apple 审核通过后，邀请链接即可加入测试。

[加入 DeepPilot TestFlight](https://testflight.apple.com/join/JHb4j5DV)

## 功能

- 在 iPhone 查看项目、会话、历史记录和 Agent 实时输出；
- 打开会话时实时显示助手正文与思考，断线后以正式历史恢复，不把半截输出当成完整答复；
- 导出完整 ZIP 日志归档；宿主提供相应能力时，也可分享 Markdown 对话正文；
- 在 App 检查插件更新，明确确认后安装兼容版本。宿主负责安装与失败回滚；
  启用 HMR（热重载）时，本次更新会因目录选择后端的组合冲突被宿主回滚，
  插件不会损坏（见下方[已知限制](#已知限制启用-hmr-时无法在线更新)）；
  未启用 HMR 或停机更新时，更新成功并提示需要重启 DSH；
- 发送提示词、切换模型、创建会话，并处理审批与提问；
- 使用 5 分钟有效的单次配对码与设备级 P-256 密钥；iPhone 真机私钥保存在
  Secure Enclave；
- 局域网连接全程 TLS：插件自签证书，App 按配对二维码中的指纹固定信任；
  也可选用内嵌 Tailscale Funnel 远程连接；
- 接收在线通知，以及可选的离线 APNs 推送；
- 本机网页预览：会话里出现的 `http://127.0.0.1:端口`、`localhost:端口` 链接
  （例如 Agent 启动的设计画布、开发服务器）直接在 App 内打开，页面实时刷新照常；
- 电脑端网页（默认关闭）：在 App 内打开这台电脑的 DSH 网页端，含第三方插件页面；
- 计划任务按需提醒：在任务提示词里写明规则，例如"一切正常就不用提醒我"，
  Agent 即可通过 `deeppilot_skip_completion_notice` 工具跳过这一轮的「任务完成」通知；
  审批、提问和出错照常提醒，没写规则的任务照旧每轮提醒；
- 更新提示：设置页底部显示当前插件版本，并在有新版本时附加一个指向
  对应 GitHub Release 的链接（后台静默检查，仅比较稳定版，不引入第
  三方依赖）。

## 从 npm 安装

当前分支以 DSH `0.4.1-alpha.1` 为构建基线。运行 `0.4.1-alpha.1` 的 `web` profile 需要
Node.js 24.22.3 以上的 24.x 版本，或 Node.js 26.13.1 以上的 26.x 版本。
DeepPilot 支持自 `0.4.0-alpha.1` 起的 DSH `0.4.0` 系列和自 `0.4.1-alpha.1` 起的
`0.4.1` 系列，不再支持 `0.3.x`。插件声明 `>=0.4.0-alpha.1 <0.4.1-0 || >=0.4.1-alpha.1 <0.4.2-0`，
在审计前拒绝 `0.4.2` 预发布版。
DSH 每次启动都会检查已安装插件声明的兼容范围，`0.3.x` 宿主会拒绝加载本版本，
而不是在缺少适配层的情况下运行。
具体范围和验证记录见 [Compatibility](./COMPATIBILITY.md)。

npm 包内置 macOS、Linux 和 Windows 的 amd64/arm64 Funnel helper。macOS 上
使用 Funnel 需要 **macOS 13 Ventura 或更高版本**。可信局域网模式无需 helper。

两条传输在手机支持时已经协商后量子密钥交换：局域网监听用 TLS 1.3 的混合组
`X25519MLKEM768`，helper 的 WireGuard 段用 Tailscale 1.106 起的混合 ML-KEM-768
握手。因此今天被录下的流量在量子计算机出现后仍然不可解，「先截获后解密」这一
风险已经覆盖。iOS 26 与具备当前 Google Play 系统更新的 Android 12+ 会提供混合组；
只支持经典 `X25519` 的手机仍可连接。设备身份签名暂时保持 P-256，因为移动端
keystore 目前还没有硬件级后量子签名密钥。

```sh
dsh plugin --profile web add dsh-deeppilot
dsh web
```

DSH 重启后，打开 **设置 → DeepPilot**，开启“允许手机连接”，在“已配对设备”右侧
点击“添加手机”，然后在 DeepPilot App 中扫码。配对面板中还显示一段可复制的「配对信息」（含地址、一次性配对码
与证书指纹），在 App 里粘贴一次即可完成配对，适合模拟器或相机不可用时使用；在「内网 /
公网」之间切换会立即为所选地址生成新的二维码与配对信息，面板保持展开。

局域网连接始终开启（没有开关），使用插件独立的 TCP `3098` 端口，且只提供 TLS。每次连上后，
插件会把当前的局域网地址和公网 Funnel 地址告诉 App：同一 Wi-Fi 下手机自动走局域网，在外自动
改走 Funnel，不需要重新配对。插件首次启动时生成
自签证书（私钥位于 `$DSH_HOME/deeppilot/lan-tls/`），配对二维码携带其公钥指纹，
App 只信任与该指纹一致的主机。DSH 可以继续只监听 `127.0.0.1:3080`；插件不再在
DSH Web 服务上注册任何 `/phone` 路由。启用系统防火墙时，请仅在你使用的网络放行
入站 TCP `3098`；端口可在 DeepPilot 设置页里修改（具体分区随 DSH 版本可能调整，
以设置页实际布局为准）。

从仍在局域网提供明文 `ws://` 的旧版本插件升级：通过局域网配对的设备需要重新扫码
配对，以接收证书指纹；经 Funnel 配对的设备不受影响。

npm 包：[npmjs.com/package/dsh-deeppilot](https://www.npmjs.com/package/dsh-deeppilot)

## 更新或卸载

```sh
dsh plugin --profile web update dsh-deeppilot
dsh plugin --profile web remove dsh-deeppilot
```

更新后请重启 DSH。卸载 npm 包不会删除 `$DSH_HOME/deeppilot/` 下的本地数据。

<a id="已知限制启用-hmr-时无法在线更新"></a>
### 已知限制：启用 HMR 时无法在线更新

DSH 默认启用 HMR（热重载）。它的插件更新走「先卸载再安装」，中间态会让本插件的
目录选择 patch 与宿主的 `directory-picker-auto` 重复注册同一个服务，宿主因此把
整次更新判为失败并回滚。手机端会显示「已回滚」，**插件不会损坏，已安装版本保持
可用**。原因与上游进展见
[deepseek-ai/deepseek-harness#12510](https://github.com/deepseek-ai/deepseek-harness/discussions/12510)。

当前可选两种更新方式：

- **推荐：停机更新**。关掉 DSH 后执行
  `dsh plugin --profile web add dsh-deeppilot@<目标版本>`，再启动；
  这次包变更不经过任何组合中间态，启动时一次性组合新版本。
  用上面 `update` 命令也可以，但同样需要重启。
- **或：为该 profile 禁用 HMR 后在 App 内一键更新**。在 profile 的
  `cordis.patch.yml` 加入：

  ```yaml
  - id: hmr
    disabled: true
  ```

  之后手机端更新会走「覆盖安装 + 提示重启」，更新成功后重启即可。
  代价是该 profile 的配置改动不再热重载。

## 发布说明（维护者）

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


## 连接与隐私

完整会话流量由 iPhone 直接连接用户自己的 DSH Host，且始终加密：独立 `3098`
端口的局域网监听器使用自签证书提供 TLS，指纹在配对时下发给 App；Funnel 模式
使用 Tailscale 签发的证书。App 拒绝明文 `ws://`。局域网监听器和可选 Funnel
模式都只暴露经过认证的 DeepPilot 连接、单次配对与健康检查端点，不会暴露完整
DSH Web UI。

本机网页预览经一条独立的认证连接，把原始字节转发到这台电脑的回环端口。端口必须
先在该会话的消息里出现过；插件自身端口、DSH Web 实际监听端口和默认端口 `3080` 始终拒绝，且只
接受带显式端口的 `http` 回环链接。本机网页预览默认开启；设置页不再提供这个开关，
需要关闭时在插件配置里写 `preview.enabled: false`，关闭后对所有已配对手机生效，正在打开的
通道立即断开。

设置页“允许手机打开电脑端网页”开关默认关闭，并依赖已开启的本机网页预览。打开后，已配对手机
可经同一条预览连接、凭宿主启动令牌登录 DSH 网页端，获得与本机浏览器相同的所有者权限
（含设置与插件管理）；网页端用新窗口打开的其他本机端口也不再要求在会话里出现过（保留端口
照旧拒绝）。仅支持 DSH 网页端以明文 HTTP 监听回环地址；关闭开关后新请求被拒，相关通道断开。

DeepPilot 设置页提供“每个公网来源的连接上限”，默认 `8`，可设置为 `1`–`16`
（具体分区随 DSH 版本可能调整，以设置页实际布局为准）。修改后 Funnel helper
会短暂重启，已连接的远程客户端会自动重连一次。设备列表支持为每台已配对设备设置
自定义名称；名称会保存在主机设备注册表中，即使 iPhone 重连或上报了新的系统名称
也不会被覆盖。留空保存可恢复 iPhone 上报的默认名称。

设备行的“更多操作”可查看指纹、重命名或删除设备；删除仍需再次确认。
连接选项、连接帮助、诊断工具和系统信息默认收起。桌面次要操作按钮高 28px，
自有操作的触屏点击区域至少 44px。“添加手机”直接使用 DSH 内置 `Button` 的小号描边样式，所有开关使用内置 `Switch`；这些原生控件的外观与尺寸均沿用宿主。布局与验收方式见 [设置页说明](docs/SETTINGS_UI.md)。

设置页的“诊断工具”分组下有一个 `debug` 开关，打开后会在 DSH host 的
终端输出里打印逐帧与推送等诊断信息（例如 `s2c.welcome` 里实际发出的能力位），
不会打印配对令牌、APNs token 或消息内容。该开关按连接快照，已建立的连接需要
重连一次才按新值工作。

**连不上时不需要打开这个开关**：插件会无条件记录准入拒绝、认证失败（4401 会区分
设备不存在、已撤销、签名错、挑战过期、时钟偏差等原因）、TLS 握手失败与配对失败，
在终端输出为 `[deeppilot] <时间> WARN <事件> <原因> src=<来源哈希> attempt=<尝试 ID>`，
并落盘到插件数据目录的 `diagnostics/`（保留 7 天、上限 5 MB）。设置页“连接诊断”
分组可查看最近失败并一键复制；`/phone/health` 额外返回本地传输相位与端口、数据面
相位、是否重建过 TLS 身份、启动时间与最近一次失败，手机端在连不上时也能据此定位。
记录只含来源哈希，不含原始 IP、配对码、密钥、APNs token 或消息内容。

手机端每次连接尝试会带一个随机的 `attemptId`（WebSocket 升级的 `?at=` 查询参数，
或配对/健康检查的 `X-DeepPilot-Attempt` 请求头）。插件把它写进上面的日志与诊断
事件；用户反馈时报告这个 ID，就能在主机日志里定位到同一次尝试。

离线推送是可选功能。中继模式只发送目标 APNs 设备 Token 和有限的通知内容；
完整会话历史与实时输出不会经过中继。启用远程访问或推送前，请阅读
[PRIVACY.md](./PRIVACY.md) 与 [SECURITY.md](./SECURITY.md)。协议 v2 的实现状态与
剩余发布验证记录在 [docs/SECURITY_ROADMAP.zh-CN.md](./docs/SECURITY_ROADMAP.zh-CN.md)。

## App 截图

| 首页 | 侧边栏 | 聊天 | 设置 |
| --- | --- | --- | --- |
| <img src="./assets/screenshots/home.png" alt="DeepPilot 首页" width="220"> | <img src="./assets/screenshots/sidebar.png" alt="DeepPilot 侧边栏" width="220"> | <img src="./assets/screenshots/chat.png" alt="DeepPilot 聊天界面" width="220"> | <img src="./assets/screenshots/settings.png" alt="DeepPilot 设置界面" width="220"> |

## 兼容性

已验证的基线与当前限制见 [COMPATIBILITY.md](./COMPATIBILITY.md)。DSH 仍在快速
迭代；提交问题时请附上准确的 DSH 与插件版本。

## 协议

[PROTOCOL.md](./PROTOCOL.md) 是 DeepPilot 桥接协议的规范性文档。任何 wire
变更都必须同步更新该文档与 `src/protocol.ts`，并与私有 iOS 客户端协调。
协议 v2 是唯一支持的 wire version；从 v1 升级必须重新配对。

## 开发

```sh
npm ci
npm test
npm run typecheck
npm run build
cd helper && go test ./...
```

## 社区与反馈

- [GitHub Issues](https://github.com/Mars-Sea/dsh-deeppilot/issues)
- [GitHub Releases](https://github.com/Mars-Sea/dsh-deeppilot/releases)
- [npm 包](https://www.npmjs.com/package/dsh-deeppilot)
- [Linux.do 社区](https://linux.do/)

DeepPilot 是独立社区项目，与 DeepSeek 官方无隶属或背书关系。

## 许可证

MIT — 见 [LICENSE](./LICENSE)。
