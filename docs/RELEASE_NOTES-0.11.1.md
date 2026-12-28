DeepPilot 0.11.1

## 中文

- **适配 DSH 0.4.0-rc.1**：Workspace Files 改用 `roots` 作用域与绝对路径的 `WorkspaceLocation` 参数，同时保留对 `0.4.0-alpha.1` 旧作用域形状的支持；`engines.dsh` 与 DSH peer 范围保持 `>=0.4.0-alpha.1 <0.4.1-0`。
- **开发基线更新**：开发依赖升级到 DSH `0.4.0-rc.1`、Cordis `4.3.0` 和 Schemastery `3.21.0`，vendor peer 范围同时接受旧 alpha 与 rc 运行时。
- **兼容性**：手机协议 v2、配对数据与设置格式不变，现有手机不需要重新配对。

## English

- **DSH 0.4.0-rc.1 support:** Workspace Files adopts the `roots` scope and absolute-path `WorkspaceLocation` arguments while retaining support for the `0.4.0-alpha.1` legacy scope shape; `engines.dsh` and DSH peer ranges remain `>=0.4.0-alpha.1 <0.4.1-0`.
- **Development baseline update:** development dependencies move to DSH `0.4.0-rc.1`, Cordis `4.3.0`, and Schemastery `3.21.0`, with vendor peer ranges accepting both the earlier alpha and rc runtimes.
- **Compatibility:** phone protocol v2, pairing data, and settings formats are unchanged; existing phones need not pair again.
