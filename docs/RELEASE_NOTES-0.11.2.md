DeepPilot 0.11.2

## 中文

- **适配 DSH 0.4.1-alpha.1**：`engines.dsh` 与 DSH peer 范围扩展为同时支持 `0.4.0` 线和自 `0.4.1-alpha.1` 起的 `0.4.1` 线，修复 DSH `0.4.1-alpha.1` 将本插件判定为不兼容而跳过加载的问题。
- **Cordis 与开发基线更新**：插件注册迁移到 `ctx.use()`，开发依赖升级到 DSH `0.4.1-alpha.1`、Cordis `4.3.1-alpha.1` 与 Schemastery `3.21.1-alpha.1`，vendor peer 范围继续兼容旧版运行时。
- **兼容性**：手机协议 v2、配对数据与设置格式不变，现有手机不需要重新配对。

## English

- **DSH 0.4.1-alpha.1 support:** `engines.dsh` and the DSH peer ranges now accept both the `0.4.0` line and the `0.4.1` line from `0.4.1-alpha.1` onward, fixing the incompatible-version refusal that skipped this plugin on DSH `0.4.1-alpha.1`.
- **Cordis and development baseline update:** plugin registration moves to `ctx.use()`, and development dependencies move to DSH `0.4.1-alpha.1`, Cordis `4.3.1-alpha.1`, and Schemastery `3.21.1-alpha.1`, with vendor peer ranges retaining older runtimes.
- **Compatibility:** phone protocol v2, pairing data, and settings formats are unchanged; existing phones need not pair again.
