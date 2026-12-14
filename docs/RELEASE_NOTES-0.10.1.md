DeepPilot 0.10.1

## 中文

- **设置页重新分组**：页面改为「连接」「已配对设备」「高级」三组，连接渠道与工具改为单列，展开区域紧跟所属行。
- **浏览项目文件与本机网页预览默认开启**：两项设置不再显示在设置页；仍可在插件配置中用 `files.browse`、`preview.enabled` 关闭。
- **电脑端网页仍默认关闭**：会把宿主网页端所有者权限交给手机的开关留在「高级」组，需显式开启。
- **兼容性**：已在 DSH `0.3.0-rc.2` 上验证；手机协议 v2、配对数据与设置格式不变。

## English

- **Settings page regrouped:** the page now has Connection, Paired devices, and Advanced groups, with connection channels and tools in single-column rows and each expanded panel under its own row.
- **Project-file browsing and local web preview on by default:** both switches are gone from the settings page; set `files.browse` or `preview.enabled` in the plugin config to turn them off.
- **Desktop web access stays off by default:** the switch that grants a phone the Host Web UI owner access remains in Advanced and must be enabled explicitly.
- **Compatibility:** verified on DSH `0.3.0-rc.2`; phone protocol v2, pairing data, and settings formats are unchanged.
