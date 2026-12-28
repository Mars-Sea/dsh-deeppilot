DeepPilot 0.10.0-alpha.3

## 中文

- **支持 DSH `0.3.0`**。版本范围扩展到 DSH `0.3.0` 的 Alpha 系列，装好新 DSH 后插件能正常激活，不用再等我们跟进。
- **继续会话在新宿主上可用**。DSH 新版换了读取会话状态的接口，我们同时适配新旧两套；旧接口在新版被标记为弃用，仍保留兼容。
- **会话继续按钮恢复显示**。之前在部分宿主上按钮会误判为不可用，现已修正。
- **兼容性**。协议 v2、配置字段、配对流程与已配对设备都不变，DSH `0.2.2` 的 RC 系列和 `0.2.3` 系列照旧支持。

## English

- **DSH `0.3.0` support.** The declared range now admits the DSH `0.3.0` Alpha series, so the plugin activates on the new host instead of waiting for a follow-up release.
- **Continue-session works on the new host.** DSH moved the session-state read from `snapshot` to `getProjections`; both are supported, with the deprecated one kept as a fallback.
- **The continue-session button is back.** A reflection probe no longer reports the projection as missing, which had hidden the button on some hosts.
- **Compatibility.** Protocol v2, configuration fields, pairing, and already-paired devices are unchanged; the DSH `0.2.2` RC series and `0.2.3` series stay supported.
