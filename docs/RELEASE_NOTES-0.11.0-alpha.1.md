DeepPilot 0.11.0-alpha.1

## 中文

- **适配 DSH 0.4.0-alpha.1**：兼容范围收紧为 `>=0.4.0-alpha.1 <0.4.1-0`，会话历史改读新的 `SessionController.events`；仍停留在 `0.3.x` 的电脑端会拒绝加载本版本。
- **日程可绑定工作区**：新建会话的日程目标新增可选 `workspaceId`，与 `cwd` 互斥；在电脑端按工作区创建的定时任务，手机端查看和回写时不再丢失位置字段。
- **内置 helper 随依赖更新**：隧道 helper 的 Tailscale 依赖升至 `1.106.7`，六个平台的二进制与校验和已重新生成，运行时 `ws` 升至 `8.23.4`。
- **兼容性**：手机协议 v2、配对数据与设置格式不变，现有手机不需要重新配对。

## English

- **DSH 0.4.0-alpha.1 support:** the supported range narrows to `>=0.4.0-alpha.1 <0.4.1-0`, and session history reads the new `SessionController.events` API; hosts still on `0.3.x` refuse to load this release.
- **Workspace-bound schedules:** new-session schedule targets accept an optional `workspaceId`, mutually exclusive with `cwd`; a scheduled task created for a workspace on the desktop keeps its location field when viewed or edited on the phone.
- **Embedded helper dependency update:** the tunnel helper's Tailscale dependency moves to `1.106.7` with regenerated binaries and checksums for all six platforms, and the runtime `ws` moves to `8.23.4`.
- **Compatibility:** phone protocol v2, pairing data, and settings formats are unchanged; existing phones need not pair again.
