DeepPilot 0.9.27

## 中文

- **适配 DSH 0.2.3-alpha.4**。模型列表改从 DSH 新的模型控制器读取，模型目录、选择与切换保持正常；旧版 DSH 继续走原有路径。
- **设置页错误提示更直白**。已知错误先给中文结论，再在括号里保留原始信息；未知错误同样保留原文便于排查。
- **推送与中继诊断重写**。未启用推送、缺少中继凭证、地址不是 HTTPS 时，提示直接说明下一步该做什么。
- **插件更新提示重写**。安装、重启、回滚和失败的原因都改成可执行的说明，不再出现「宿主」「更新日志」这类内部说法。
- **兼容性**。最低要求 DSH `0.2.2-rc.1`，同时支持 `0.2.3` Alpha 系列；现有手机配对、协议 v2 和持久化数据保持不变。

## English

- **DSH 0.2.3-alpha.4 support.** The model list now reads from DSH's model controller, keeping the catalog, selection and switching working; older DSH versions keep the previous path.
- **Clearer settings errors.** Known failures lead with a plain conclusion and keep the raw detail in parentheses; unknown failures keep their original text for support.
- **Rewritten push and relay diagnostics.** Disabled push, missing relay credentials and non-HTTPS addresses now say what to do next.
- **Rewritten plugin update messages.** Install, restart, rollback and failure reasons describe the next action instead of internal terms.
- **Compatibility.** Requires DSH `0.2.2-rc.1` or later in the supported RC and Alpha series. Existing phone pairings, protocol v2 and persisted data are unchanged.
