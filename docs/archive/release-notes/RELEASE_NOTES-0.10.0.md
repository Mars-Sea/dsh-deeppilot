DeepPilot 0.10.0

## 中文

- **只支持 DSH 0.3.0**：兼容声明收紧为 `>=0.3.0-rc.1 <0.3.1-0`，`0.2.x` 与 `0.3.0` alpha 宿主会拒绝加载，不再带着缺失的适配层运行。
- **移除旧宿主回退**：模型目录只读 `ctx.modelController`，投影只读 `getProjections`，项目文件只走 `workspaceFiles.scopeOf`，静默工具只用 `tools.include`，电脑端网页只认 `webserver/entry-url`。
- **更小的宿主适配面**：五个按版本分叉的分支及其测试一起删除，0.3.0 上的行为保持不变，后续 DSH 变更只需维护一条路径。
- **开发基线同步**：类型检查与 schema 校验改用 DSH `0.3.0-rc.1`、Cordis `4.2.0` 和 Schemastery `3.20.0`。
- **兼容性**：手机协议 v2、设备作用域、配对数据与设置格式不变，现有手机不需要重新配对。

## English

- **DSH 0.3.0 only:** the compatibility declaration narrows to `>=0.3.0-rc.1 <0.3.1-0`; `0.2.x` and `0.3.0` alpha hosts now refuse to load the plugin instead of running it with missing adapters.
- **Old-host fallbacks removed:** the model catalog reads only `ctx.modelController`, projections only `getProjections`, project files only `workspaceFiles.scopeOf`, the quiet tool only `tools.include`, and the desktop web login only `webserver/entry-url`.
- **Smaller host adapter:** five version-split branches and their tests are gone; behavior on 0.3.0 is unchanged, and future DSH changes have a single path to maintain.
- **Development baseline synced:** typecheck and schema checks move to DSH `0.3.0-rc.1`, Cordis `4.2.0`, and Schemastery `3.20.0`.
- **Compatibility:** phone protocol v2, device scopes, pairing data, and settings formats are unchanged; existing phones need not pair again.
