/**
 * Internationalization for the DeepPilot settings page.
 *
 * Architecture:
 *  - The DSH host shell (via dsh-client-locale) owns language switching and
 *    owns the locale face every client module can register against. When
 *    that face is present we forward our strings to it and look them up via
 *    `ctx.locale.bind(namespace)(key)`, which is the runtime's contract.
 *  - When the locale face is absent (offline build, headless test, a
 *    profile that doesn't include dsh-client-locale) we still need to
 *    render the page in the user's language, so the same module ships a
 *    built-in fallback table keyed identically and resolves keys locally.
 *  - The `t(ctx, key, vars?)` helper hides which path is in use; callers
 *    always go through it. The optional second argument performs
 *    `{name}`-style substitution that the host bind() does not do.
 *
 * The tables below are the source of truth; the section header comment
 * here is the place to look when adding a key. A test in
 * `tests/i18n.test.ts` walks the table to guarantee every key in zh has a
 * matching en entry and vice versa, so a partial translation trips CI.
 */

import type { Context } from '@deepseek-ai/cordis'

/** DSH runtime locale face — structural, not imported (the package is not
 *  on this plugin's dependency surface). */
interface LocaleFace {
  register: (namespace: string, table: unknown) => () => void
  bind: (namespace: string) => (key: string, vars?: Readonly<Record<string, unknown>>) => string
  getSnapshot?: () => { active: string; revision: number }
}

interface AnyCtx extends Context {
  locale?: LocaleFace
}

/** Single namespace shared with the host's locale registry, so other
 *  host-side modules (if any) can translate the same keys. */
export const DEEPPILOT_LOCALE_NS = 'settings.deeppilot'

/** Locale codes this module currently ships. Keep in sync with the
 *  language switches the host exposes; the fallback picks `en` if a user
 *  ever requests a locale we don't translate. */
export type SupportedLocale = 'zh' | 'en'

/** Translation function injected by a locale-aware slot. */
export type Translate = (key: string, vars?: Readonly<Record<string, unknown>>) => string

interface LocaleTables {
  zh: Record<string, string>
  en: Record<string, string>
}

/**
 * Single source of truth. Every key here MUST have a translation in every
 * supported locale; the i18n.test.ts "table parity" check enforces that.
 *
 * Shape: `{ locale: { key: value } }` — the same shape `dsh-client-locale`'s
 * `register(namespace, table)` accepts (and the same shape we already used
 * at the bottom of client/index.ts before this module existed).
 *
 * Naming convention: `<section>.<field>` (two dotted segments, lowercase,
 * ASCII-only). Names longer than two segments are reserved for future
 * sub-section splits and intentionally absent today.
 */
const TABLES: LocaleTables = {
  zh: {

    // 紧凑设置页：默认仅展示连接、设备与两个工具折叠行。
    'common.withDetail': '{text}（{detail}）',
    'error.writeRejected': '主机拒绝保存设置',
    'error.scopeUnavailable': '设置服务暂不可用',
    'error.remoteNotRegistered': '插件服务未就绪',
    'local.options': '局域网连接选项',
    'remote.options': '远程连接选项',
    'files.title': '允许手机浏览项目文件',
    'files.description': '手机可只读浏览、搜索和下载当前项目文件',
    'preview.title': '本机网页预览',
    'preview.description': '手机可在 App 内打开会话里出现过的本机网页',
    'hostWeb.title': '允许手机打开电脑端网页',
    'hostWeb.description': '拥有与本机浏览器相同的完整权限（含设置和插件管理），需先开启「本机网页预览」',
    'local.errorDetails': '局域网连接异常，请检查连接选项（{message}）。',
    'remote.errorDetails': '远程连接异常，请检查授权与连接选项（{message}）。',
    'pair.add': '添加手机',
    'pair.close': '收起',
    'devices.count': '{count} 台',
    'devices.moreAria': '设备“{name}”的更多操作',
    'tools.title': '工具与信息',
    'diag.reportFailed': '读取连接状态失败',
    'diagnostics.historyCount': '{count} 条历史失败记录',
    'diagnostics.reason': '（{kind} / {reason}）',
    'diagnostics.kind.upgrade': '连接请求被拒绝',
    'diagnostics.kind.pair': '配对请求被拒绝',
    'diagnostics.kind.auth': '设备认证失败',
    'diagnostics.kind.opened': '连接已建立',
    'diagnostics.kind.closed': '连接异常断开',
    'diagnostics.kind.error': '连接发生错误',
    'diagnostics.kind.identity': '设备身份异常',
    'diagnostics.kind.storage': '设备信息保存失败',
    'diagnostics.kind.unknown': '连接异常',
    'push.outcome.sent': '已发送',
    'push.outcome.failed': '发送失败',
    'push.outcome.invalid': '设备推送凭证无效',
    'push.environment.development': '开发环境',
    'push.environment.production': '正式环境',
    'push.environment.other': '其他环境（{environment}）',
    'push.outcome.other': '推送状态（{outcome}）',
    'push.resultDetail': '推送结果（{message}）',
    'push.stepRow': '{step}{latency}（{message}）',
    'push.deviceRow': '{name}（{env}） · {outcome}{reason}{token}',

    // ---- meta / nav ----
    'nav': 'DeepPilot',
    'meta.intro': '在手机上使用这台电脑的 DSH。',
    'meta.refresh': '刷新',

    // ---- master switch ----
    'master.title': '允许手机连接',

    // ---- compact page hierarchy ----
    'status.loading': '正在读取状态…',
    'status.off': '未启用',
    'status.ready': '服务已就绪',
    'status.attention': '需要处理',
    'connection.title': '连接',
    'troubleshooting.summary': '诊断工具',
    'troubleshooting.debugTitle': '调试日志',
    'troubleshooting.debugDescription': '在 DSH 终端输出详细日志（需重连生效），不含配对码、凭证与消息内容。',
    // ---- 连接诊断（P0：最近失败可观测） ----
    'diagnostics.title': '连接诊断',
    'diagnostics.description': '最近的连接失败事件；可一键复制后发给维护者排查。',
    'diagnostics.recent': '最近失败',
    'diagnostics.empty': '最近没有失败记录',
    'diagnostics.staleHost': '插件版本过旧，请更新 DeepPilot 后查看诊断信息。',
    'diagnostics.copy': '复制诊断信息',
    'diagnostics.copied': '诊断信息已复制',
    'diagnostics.copyFailed': '复制诊断信息失败',
    'diagnostics.item': '{time} · {kind} · {reason}',
    'diagnostics.attempt': '尝试 {id}',
    'diagnostics.source': '来源 {label}',
    'diagnostics.closeCode': '关闭码 {code}',
    'diagnostics.duration': '耗时 {ms}ms',
    'diagnostics.startedAt': '启动于 {time}',
    'diagnostics.reportTitle': 'DeepPilot 诊断信息',
    'diagnostics.reportGeneratedAt': '生成时间',
    'diagnostics.reportVersion': '插件版本',
    'diagnostics.reportEnabled': '总开关',
    'diagnostics.reportLocal': '局域网',
    'diagnostics.reportRemote': '公网',
    'diagnostics.reportConnections': '当前连接',
    'diagnostics.reportFailureHeader': '最近失败',
    'diagnostics.reportNone': '（无）',
    'diagnostics.on': '已启用',
    'diagnostics.off': '已关闭',
    'system.summary': '系统信息',
    'system.title': '运行信息',

    // ---- local connection ----
    'local.title': '局域网连接',
    'local.autoRoute': '同一 Wi-Fi 下自动走局域网，外出自动切公网。',
    'local.tlsFingerprint': '证书指纹',
    'local.tlsRegenerated': '局域网证书已重置，此前配对的手机需重新扫码。',
    'local.portTitle': '局域网端口',
    'local.portDescription': '默认 3098（1024–65535），仅用于加密的手机连接，不会暴露完整 DSH。',
    'local.portApplied': '局域网端口已保存，监听器正在重新加载。',
    'local.portInvalid': '请输入 1024–65535 之间的整数。',
    'local.portFailed': '局域网端口保存失败',

    // ---- remote switch (Tailscale Funnel) ----
    'remote.title': '远程连接',
    'remote.openAuth': '打开授权页面',
    'remote.limitTitle': '单来源远程连接上限',
    'remote.limitDescription': '默认 8（1–16）。修改后远程连接会短暂重连。',
    'remote.limitApply': '应用',
    'remote.limitApplied': '连接上限已保存，远程入口正在重新加载。',
    'remote.limitInvalid': '请输入 1–16 之间的整数。',
    'remote.limitFailed': '连接上限保存失败',

    // ---- remote phases ----
    'phase.unknown': '状态未知',

    // ---- short channel states shown beside each switch ----
    'channel.state.disabled': '未启用',
    'channel.state.starting': '正在启动',
    'channel.state.login_required': '待授权',
    'channel.state.online': '已就绪',
    'channel.state.error': '失败',
    'channel.state.unavailable': '不可用',
    'channel.state.stopped': '已停止',

    // ---- connection panel ----
    'panel.activeConnections': '当前连接',
    'panel.identity': '设备身份认证',
    'panel.identityReady': 'v2 已就绪',
    'panel.identityNotReady': '不可用',
    'panel.tokenAction.copy': '复制',

    // ---- pairing QR ----
    'pair.qrPanelTitle': '添加手机',
    'pair.kind.public': '公网',
    'pair.kind.lan': '内网',
    'pair.noAddressHelp': '暂无可用地址，请等待局域网就绪或开启远程连接。',
    'pair.disabledHelp': '请先开启「允许手机连接」，再添加手机。',
    'pair.qrAlt': 'DeepPilot 配对二维码',
    'pair.qrShow': '显示二维码',
    'pair.qrHide': '隐藏二维码',
    'pair.qrGenerating': '生成中…',
    'pair.qrExpired': '配对码已过期，请重新显示二维码',
    'pair.qrFailed': '二维码生成失败',
    'pair.qrRetry': '重试',
    'pair.infoLabel': '配对信息（复制到 App 中粘贴）',
    'pair.infoCopyDone': '配对信息已复制',
    'pair.infoCopyFailed': '配对信息复制失败',
    // `{kind}`: public | lan
    'pair.qrHint': '扫码或复制下方「配对信息」均可配对（当前为{kind}地址，5 分钟内有效）。切换网络会自动刷新。',

    // ---- advanced info ----
    'advanced.protocolVersion': '协议版本',
    'advanced.serverVersion': '服务器版本',
    // 内嵌 Funnel helper 自报的 tailscale.com 版本；未上报时显示未获取。
    'advanced.tailscaleVersion': 'Tailscale 版本',
    'advanced.tailscaleVersionUnknown': '未获取',
    'advanced.identityPath': '设备注册表路径',
    'advanced.bufferMax': '重放缓冲上限',
    'advanced.frames': ' 帧',

    // ---- push tests ----
    'push.relayTitle': '离线推送中继',
    'push.testRelay': '测试访问与注册',
    'push.testPush': '发送测试通知',
    'push.relayTesting': '测试中…',
    'push.pushSending': '发送中…',
    'push.relayDefault': '检查推送服务的连通性与自动注册状态。',
    'push.pushDefault': '向所有已注册手机发送一条测试推送（忽略免打扰与在线状态）。',
    'push.relayOk': '通过',
    'push.relayBad': '存在问题',
    'push.relayUrlEmpty': '（未启用）',
    'push.pushSent': '已送达',
    'push.pushFailed': '发送失败',
    'push.pushNoTargets': '无已注册设备',
    'push.pushNotEnabled': '推送未启用',
    'push.relayStep.health': '服务可达',
    'push.relayStep.enroll': '自动注册',

    // ---- devices table ----
    'devices.title': '已配对设备',
    'devices.col.name': '设备',
    'devices.col.lastSeen': '最近在线',
    'devices.col.fingerprint': '密钥指纹',
    'devices.col.actions': '操作',
    'devices.rename': '重命名',
    'devices.renameAria': '重命名设备“{name}”',
    'devices.nameLabel': '设备名称',
    'devices.namePlaceholder': '例如：工作手机',
    'devices.nameSave': '保存',
    'devices.nameCancel': '取消',
    'devices.nameSaving': '保存中…',
    'devices.nameInvalid': '设备名称不能超过 64 个字符。',
    'devices.customBadge': '自定义',
    'devices.unnamed': '未命名设备',
    'devices.renamed': '设备名称已保存',
    'devices.nameCleared': '已恢复设备默认名称',
    'devices.renameFailed': '设备名称保存失败',
    'devices.renameStaleHost': '插件版本过旧，请更新 DeepPilot 后再重命名。',
    'devices.revoke': '删除',
    'devices.revokeAria': '删除设备“{name}”',
    'devices.deleting': '删除中…',
    'devices.revokeConfirm': '确定删除设备“{name}”吗？该设备会立即断开，再次使用时需要重新配对。',
    'devices.revoked': '设备已删除',
    'devices.revokeFailed': '设备删除失败',
    'devices.empty': '还没有配对设备。点击「添加手机」，然后在 DeepPilot 中扫码连接。',

    // ---- remote help ----
    'help.remoteTitle': '远程连接帮助',
    'help.recommended': '推荐设置流程',
    'help.step1': '开启「允许手机连接」和「远程连接」。',
    'help.step2': '状态显示「待授权」后，点击「打开授权页面」。',
    'help.step3': '登录有管理权限的 Tailscale 账号，按提示启用 Funnel。',
    'help.step4': '回到本页点「刷新」，显示「已就绪」后即可点「添加手机」扫码。',
    'help.funnelHint': '电脑和手机都无需安装 Tailscale App，首次使用只需登录授权一次。',
    'help.httpsTitle': '授权页未自动完成时：开启 HTTPS',
    'help.httpsStep1': '打开 Tailscale 管理后台的 Network → DNS。',
    'help.httpsStep2': '确认 MagicDNS 已开启。',
    'help.httpsStep3': '在 HTTPS Certificates 中点击 Enable HTTPS。',
    'help.httpsHint': '注意：开启 HTTPS 会公开设备域名，如设备名敏感请先在 Tailscale 重命名。',
    'help.allowTitle': '授权页未自动完成时：允许 Funnel',
    'help.allowBody': '在 Access controls → Definitions → Node attributes 中，向现有 nodeAttrs 数组追加下方配置（勿覆盖原有规则）：',
    'help.allowHint': '保存策略后回到本页刷新。公共 DNS 和权限变更可能需要几分钟生效。',
    'help.faqTitle': '常见问题',
    'help.faq1': '提示「HTTPS must be enabled」：完成上面的 HTTPS Certificates 设置。',
    'help.faq2': '提示「Funnel not available」：确认 nodeAttrs 已保存，且当前节点属于规则的 target。',
    'help.faq3': '已有公网地址但连接超时：稍等几分钟，确认电脑未休眠且 DSH 运行中后重试。',
    'help.faq4': '没有公网地址：检查 Tailscale 授权是否完成，然后点击「刷新」或重启 DSH。',
    'help.securityTitle': '安全说明',
    'help.security1': '仅已配对手机可通过加密验证接入，切勿向他人分享有效配对码。',
    'help.security2': '丢失设备时可在设备列表中单独删除；该设备会立即断开，不影响其他手机。',
    'help.security3': '仅开放必要的手机通信接口，不会暴露完整的 DSH 网页和 API。',
    'help.security4': '局域网走独立加密端口（默认 3098），请勿转发到公网。',
    'help.security5': '关闭远程连接开关会停止 Funnel，但不会影响可用的局域网连接。',
    'help.funnelDocs': 'Tailscale Funnel 官方文档',
    'help.docsPrefix': '更多信息：',

    // ---- diagnostic line (visible when something is missing) ----
    'diag.summary': '技术诊断',
    'diag.remoteUnavailable': 'remote 服务不可用',
    'diag.remoteUnmounted': 'report remote 未挂载',
    'diag.mountFailed': '无法连接插件后台服务，请重启 DSH 或更新插件。',
    'diag.mountFailedShort': '插件服务连接失败',
    'diag.callFailed': 'report remote 调用失败',
    'diag.settingsUnavailable': '设置表单不可用（configForms 未提供）',
    'diag.missingReportHook': 'useDeepPilotReport hook 缺失',
    'diag.missingEnabledHook': 'useDeepPilotEnabled hook 缺失',
    'diag.missingLocalPortHook': 'useDeepPilotLocalPort hook 缺失',
    'diag.missingRemoteEnabledHook': 'useDeepPilotRemoteEnabled hook 缺失',
    'diag.missingRemoteLimitHook': 'useDeepPilotRemoteConnectionLimit hook 缺失',
    'diag.missingDebugHook': 'useDeepPilotDebug hook 缺失',
    'diag.missingRefresh': 'refresh 回调缺失',
    'diag.missingReveal': 'beginPairing 回调缺失',
    'diag.missingRotate': 'revokeDevice 回调缺失',
    'diag.missingRename': 'setDeviceName 回调缺失',
    'diag.missingTestRelay': 'testRelay 回调缺失',
    'diag.missingTestPush': 'testPush 回调缺失',
    'diag.missingSetEnabled': 'setDeepPilotEnabled 回调缺失',
    'diag.missingSetLocalPort': 'setDeepPilotLocalPort 回调缺失',
    'diag.missingSetRemote': 'setDeepPilotRemoteEnabled 回调缺失',
    'diag.missingSetRemoteLimit': 'setDeepPilotRemoteConnectionLimit 回调缺失',
    'diag.missingSetDebug': 'setDeepPilotDebug 回调缺失',
    'diag.missingPreviewHook': 'useDeepPilotPreview hook 缺失',
    'diag.missingSetPreview': 'setDeepPilotPreview 回调缺失',
    'diag.missingSetHostWeb': 'setDeepPilotHostWeb 回调缺失',
    'diag.renderError': '页面渲染异常',
    'diag.prefix': 'diag: ',

    // ---- clipboard fallback error (unrelated to user action) ----
    'clipboard.rejected': '浏览器拒绝了剪贴板写入',

    // ---- push test edge cases (server-side messages the UI surfaces verbatim) ----
    'push.staleHost': '插件版本过旧，不支持推送测试',
    'push.staleHostRelay': '插件版本过旧，不支持中继测试',
    'push.staleHostPush': '插件版本过旧，请更新 DeepPilot 后测试推送。',
    'push.staleHostPushRelay': '插件版本过旧，请更新 DeepPilot 后测试中继。',

    // ---- update checker ----
    'update.badge': '有新版本',
  },

  en: {

    // Compact settings surface.
    'common.withDetail': '{text} ({detail})',
    'error.writeRejected': 'Host rejected the settings write',
    'error.scopeUnavailable': 'Settings service unavailable',
    'error.remoteNotRegistered': 'Plugin service not ready',
    'local.options': 'LAN connection options',
    'remote.options': 'Remote connection options',
    'files.title': 'Allow phones to browse project files',
    'files.description': 'Read-only browse, search, and download project files on your phone.',
    'preview.title': 'Local web preview',
    'preview.description': 'Phones can open local pages linked in the conversation',
    'hostWeb.title': 'Allow phones to open the desktop web UI',
    'hostWeb.description': 'Grants full browser-level access including settings and plugins. Requires local web preview.',
    'local.errorDetails': 'LAN connection failed. Check the connection options ({message}).',
    'remote.errorDetails': 'Remote connection failed. Check authorization and connection options ({message}).',
    'pair.add': 'Add phone',
    'pair.close': 'Collapse',
    'devices.count': '{count} devices',
    'devices.moreAria': 'More actions for “{name}”',
    'tools.title': 'Tools and information',
    'diag.reportFailed': 'Failed to read connection status',
    'diagnostics.historyCount': '{count} past failures',
    'diagnostics.reason': '({kind} / {reason})',
    'diagnostics.kind.upgrade': 'Connection request rejected',
    'diagnostics.kind.pair': 'Pairing request rejected',
    'diagnostics.kind.auth': 'Device authentication failed',
    'diagnostics.kind.opened': 'Connection opened',
    'diagnostics.kind.closed': 'Connection closed unexpectedly',
    'diagnostics.kind.error': 'Connection error',
    'diagnostics.kind.identity': 'Device identity error',
    'diagnostics.kind.storage': 'Saving device information failed',
    'diagnostics.kind.unknown': 'Connection problem',
    'push.outcome.sent': 'Sent',
    'push.outcome.failed': 'Failed to send',
    'push.outcome.invalid': 'Invalid push credentials',
    'push.environment.development': 'Development',
    'push.environment.production': 'Production',
    'push.environment.other': 'Other environment ({environment})',
    'push.outcome.other': 'Push status ({outcome})',
    'push.resultDetail': 'Push result ({message})',
    'push.stepRow': '{step}{latency} ({message})',
    'push.deviceRow': '{name} ({env}) · {outcome}{reason}{token}',

    // ---- meta / nav ----
    'nav': 'DeepPilot',
    'meta.intro': 'Use this computer’s DSH from your phone.',
    'meta.refresh': 'Refresh',

    // ---- master switch ----
    'master.title': 'Allow phone connections',

    // ---- compact page hierarchy ----
    'status.loading': 'Loading status…',
    'status.off': 'Disabled',
    'status.ready': 'Service ready',
    'status.attention': 'Needs attention',
    'connection.title': 'Connections',
    'troubleshooting.summary': 'Diagnostic tools',
    'troubleshooting.debugTitle': 'Debug logging',
    'troubleshooting.debugDescription': 'Logs connection details to the DSH terminal (reconnect to apply). Excludes codes, credentials, and messages.',
    // ---- connection diagnostics (P0: observable failures) ----
    'diagnostics.title': 'Connection diagnostics',
    'diagnostics.description': 'Recent connection failures; copy them for troubleshooting.',
    'diagnostics.recent': 'Recent failures',
    'diagnostics.empty': 'No recent failures',
    'diagnostics.staleHost': 'Update DeepPilot to view connection diagnostics.',
    'diagnostics.copy': 'Copy diagnostics',
    'diagnostics.copied': 'Diagnostics copied',
    'diagnostics.copyFailed': 'Failed to copy diagnostics',
    'diagnostics.item': '{time} · {kind} · {reason}',
    'diagnostics.attempt': 'attempt {id}',
    'diagnostics.source': 'source {label}',
    'diagnostics.closeCode': 'close code {code}',
    'diagnostics.duration': '{ms}ms',
    'diagnostics.startedAt': 'Started {time}',
    'diagnostics.reportTitle': 'DeepPilot diagnostics',
    'diagnostics.reportGeneratedAt': 'Generated',
    'diagnostics.reportVersion': 'Plugin version',
    'diagnostics.reportEnabled': 'Master switch',
    'diagnostics.reportLocal': 'LAN',
    'diagnostics.reportRemote': 'Funnel',
    'diagnostics.reportConnections': 'Active connections',
    'diagnostics.reportFailureHeader': 'Recent failures',
    'diagnostics.reportNone': '(none)',
    'diagnostics.on': 'enabled',
    'diagnostics.off': 'disabled',
    'system.summary': 'System information',
    'system.title': 'Runtime information',

    // ---- local connection ----
    'local.title': 'LAN connection',
    'local.autoRoute': 'Uses LAN on the same Wi-Fi and switches to remote when away.',
    'local.tlsFingerprint': 'Certificate fingerprint',
    'local.tlsRegenerated': 'LAN certificate reset. Re-scan the QR code on paired phones.',
    'local.portTitle': 'LAN port',
    'local.portDescription': 'Default 3098 (1024–65535). Encrypted phone traffic only; never exposes full DSH.',
    'local.portApplied': 'LAN port saved; the listener is reloading.',
    'local.portInvalid': 'Enter an integer from 1024 to 65535.',
    'local.portFailed': 'Failed to save LAN port',

    // ---- remote switch (Tailscale Funnel) ----
    'remote.title': 'Remote connection',
    'remote.openAuth': 'Open authorization page',
    'remote.limitTitle': 'Remote connections per source',
    'remote.limitDescription': 'Default 8 (1–16). Existing remote connections will briefly reconnect.',
    'remote.limitApply': 'Apply',
    'remote.limitApplied': 'Connection limit saved; the remote endpoint is reloading.',
    'remote.limitInvalid': 'Enter an integer from 1 to 16.',
    'remote.limitFailed': 'Failed to save connection limit',

    // ---- remote phases ----
    'phase.unknown': 'Status unknown',

    // ---- short channel states shown beside each switch ----
    'channel.state.disabled': 'Off',
    'channel.state.starting': 'Starting',
    'channel.state.login_required': 'Needs sign-in',
    'channel.state.online': 'Ready',
    'channel.state.error': 'Failed',
    'channel.state.unavailable': 'Unavailable',
    'channel.state.stopped': 'Stopped',

    // ---- connection panel ----
    'panel.activeConnections': 'Active connections',
    'panel.identity': 'Device authentication',
    'panel.identityReady': 'v2 ready',
    'panel.identityNotReady': 'Unavailable',
    'panel.tokenAction.copy': 'Copy',

    // ---- pairing QR ----
    'pair.qrPanelTitle': 'Add phone',
    'pair.kind.public': 'Public',
    'pair.kind.lan': 'LAN',
    'pair.noAddressHelp': 'No address available yet. Wait for LAN or turn on Remote connection.',
    'pair.disabledHelp': 'Turn on “Allow phone connections” before adding a phone.',
    'pair.qrAlt': 'DeepPilot pairing QR code',
    'pair.qrShow': 'Show QR code',
    'pair.qrHide': 'Hide QR code',
    'pair.qrGenerating': 'Generating…',
    'pair.qrExpired': 'Pairing code expired — show the QR code again',
    'pair.qrFailed': 'Failed to generate QR code',
    'pair.qrRetry': 'Retry',
    'pair.infoLabel': 'Pairing info (paste into app)',
    'pair.infoCopyDone': 'Pairing info copied',
    'pair.infoCopyFailed': 'Failed to copy pairing info',
    'pair.qrHint': 'Scan the QR code or copy the pairing info below ({kind} route, valid for 5 min). Switching routes refreshes automatically.',

    // ---- advanced info ----
    'advanced.protocolVersion': 'Protocol version',
    'advanced.serverVersion': 'Server version',
    'advanced.tailscaleVersion': 'Tailscale version',
    'advanced.tailscaleVersionUnknown': 'Not reported',
    'advanced.identityPath': 'Device registry path',
    'advanced.bufferMax': 'Replay buffer cap',
    'advanced.frames': ' frames',

    // ---- push tests ----
    'push.relayTitle': 'Offline push relay',
    'push.testRelay': 'Test reach & enroll',
    'push.testPush': 'Send test notification',
    'push.relayTesting': 'Testing…',
    'push.pushSending': 'Sending…',
    'push.relayDefault': 'Check push relay reachability and auto-enrollment.',
    'push.pushDefault': 'Send a test push to all registered phones (ignores online and mute states).',
    'push.relayOk': 'OK',
    'push.relayBad': 'Issues found',
    'push.relayUrlEmpty': '(disabled)',
    'push.pushSent': 'Delivered',
    'push.pushFailed': 'Send failed',
    'push.pushNoTargets': 'No registered devices',
    'push.pushNotEnabled': 'Push not enabled',
    'push.relayStep.health': 'Service reachable',
    'push.relayStep.enroll': 'Auto enrollment',

    // ---- devices table ----
    'devices.title': 'Paired devices',
    'devices.col.name': 'Device',
    'devices.col.lastSeen': 'Last seen',
    'devices.col.fingerprint': 'Key fingerprint',
    'devices.col.actions': 'Actions',
    'devices.rename': 'Rename',
    'devices.renameAria': 'Rename device “{name}”',
    'devices.nameLabel': 'Device name',
    'devices.namePlaceholder': 'For example: Work phone',
    'devices.nameSave': 'Save',
    'devices.nameCancel': 'Cancel',
    'devices.nameSaving': 'Saving…',
    'devices.nameInvalid': 'Device names cannot exceed 64 characters.',
    'devices.customBadge': 'Custom',
    'devices.unnamed': 'Unnamed device',
    'devices.renamed': 'Device name saved',
    'devices.nameCleared': 'Restored the device default name',
    'devices.renameFailed': 'Failed to save device name',
    'devices.renameStaleHost': 'Update DeepPilot to rename devices.',
    'devices.revoke': 'Delete',
    'devices.revokeAria': 'Delete device “{name}”',
    'devices.deleting': 'Deleting…',
    'devices.revokeConfirm': 'Delete “{name}”? It will disconnect immediately and must pair again before reconnecting.',
    'devices.revoked': 'Device deleted',
    'devices.revokeFailed': 'Failed to delete device',
    'devices.empty': 'No paired devices yet. Click “Add phone”, then scan the QR code in DeepPilot.',

    // ---- remote help ----
    'help.remoteTitle': 'Remote connection help',
    'help.recommended': 'Recommended setup',
    'help.step1': 'Turn on “Allow phone connections” and “Remote connection”.',
    'help.step2': 'When it shows “Needs sign-in”, click “Open authorization page”.',
    'help.step3': 'Sign in with a Tailscale admin account and enable Funnel as prompted.',
    'help.step4': 'Return and click “Refresh”. Once “Ready”, click “Add phone” to scan.',
    'help.funnelHint': 'Neither device needs the Tailscale app—just sign in once to authorize.',
    'help.httpsTitle': 'If authorization does not complete: enable HTTPS',
    'help.httpsStep1': 'Open the Tailscale admin console → Network → DNS.',
    'help.httpsStep2': 'Confirm MagicDNS is enabled.',
    'help.httpsStep3': 'In HTTPS Certificates click Enable HTTPS.',
    'help.httpsHint': 'Note: HTTPS publishes the device hostname publicly. Rename it in Tailscale first if sensitive.',
    'help.allowTitle': 'If authorization does not complete: allow Funnel',
    'help.allowBody': 'Under Access controls → Definitions → Node attributes, append this entry to your existing nodeAttrs array (don’t overwrite existing rules):',
    'help.allowHint': 'Save the policy and refresh this page. Public DNS and policy changes can take a few minutes to propagate.',
    'help.faqTitle': 'Frequently asked questions',
    'help.faq1': '“HTTPS must be enabled” — finish the HTTPS Certificates steps above.',
    'help.faq2': '“Funnel not available” — make sure the nodeAttrs snippet is saved and this node is in the rule’s target.',
    'help.faq3': 'Public URL times out: wait a few minutes and ensure your computer is awake with DSH running.',
    'help.faq4': 'No public URL: check that Tailscale authorization completed, then click “Refresh” or restart DSH.',
    'help.securityTitle': 'Security notes',
    'help.security1': 'Only paired phones can connect via cryptographic verification. Never share active pairing codes.',
    'help.security2': 'If a device is lost, delete only that device from the list. It disconnects immediately; other phones stay paired.',
    'help.security3': 'Exposes only phone bridge endpoints, never the full DSH Web/API.',
    'help.security4': 'LAN uses a dedicated encrypted port (default 3098). Never expose it to the public internet.',
    'help.security5': 'Disabling the remote switch stops Funnel but does not affect any LAN connection you already have.',
    'help.funnelDocs': 'Tailscale Funnel docs',
    'help.docsPrefix': 'More info: ',

    // ---- diagnostic line (visible when something is missing) ----
    'diag.summary': 'Technical diagnostics',
    'diag.remoteUnavailable': 'remote service unavailable',
    'diag.remoteUnmounted': 'report remote not mounted',
    'diag.mountFailed': 'Can’t connect to plugin backend. Restart DSH or update the plugin.',
    'diag.mountFailedShort': 'Failed to connect to plugin service',
    'diag.callFailed': 'report remote call failed',
    'diag.settingsUnavailable': 'Settings form unavailable (configForms not provided)',
    'diag.missingReportHook': 'useDeepPilotReport hook missing',
    'diag.missingEnabledHook': 'useDeepPilotEnabled hook missing',
    'diag.missingLocalPortHook': 'useDeepPilotLocalPort hook missing',
    'diag.missingRemoteEnabledHook': 'useDeepPilotRemoteEnabled hook missing',
    'diag.missingRemoteLimitHook': 'useDeepPilotRemoteConnectionLimit hook missing',
    'diag.missingDebugHook': 'useDeepPilotDebug hook missing',
    'diag.missingRefresh': 'refresh callback missing',
    'diag.missingReveal': 'beginPairing callback missing',
    'diag.missingRotate': 'revokeDevice callback missing',
    'diag.missingRename': 'setDeviceName callback missing',
    'diag.missingTestRelay': 'testRelay callback missing',
    'diag.missingTestPush': 'testPush callback missing',
    'diag.missingSetEnabled': 'setDeepPilotEnabled callback missing',
    'diag.missingSetLocalPort': 'setDeepPilotLocalPort callback missing',
    'diag.missingSetRemote': 'setDeepPilotRemoteEnabled callback missing',
    'diag.missingSetRemoteLimit': 'setDeepPilotRemoteConnectionLimit callback missing',
    'diag.missingSetDebug': 'setDeepPilotDebug callback missing',
    'diag.missingPreviewHook': 'useDeepPilotPreview hook missing',
    'diag.missingSetPreview': 'setDeepPilotPreview callback missing',
    'diag.missingSetHostWeb': 'setDeepPilotHostWeb callback missing',
    'diag.renderError': 'Render error',
    'diag.prefix': 'diag: ',

    // ---- clipboard fallback error (unrelated to user action) ----
    'clipboard.rejected': 'Clipboard write rejected by the browser',

    // ---- push test edge cases (server-side messages the UI surfaces verbatim) ----
    'push.staleHost': 'Update DeepPilot to test push notifications',
    'push.staleHostRelay': 'Update DeepPilot to test push relay',
    'push.staleHostPush': 'Update DeepPilot to test push notifications.',
    'push.staleHostPushRelay': 'Update DeepPilot to test push relay.',

    // ---- update checker ----
    'update.badge': 'New version available',
  },
}

const ALL_KEYS: ReadonlyArray<string> = Object.keys(TABLES.zh)
/** Throw-on-missing helper, used by tests and as a last-ditch fallback in
 *  `t()`. Kept exported so the parity test can walk the entire namespace. */
export function translateOrThrow(
  locale: SupportedLocale,
  key: string,
): string {
  const value = TABLES[locale][key]
  if (value === undefined) {
    throw new Error(`i18n: missing key "${key}" in ${locale} table`)
  }
  return value
}

/** Substitute every `{name}` in `template` with `String(vars[name])`. The
 *  host bind() does not interpolate, so we always run the result through
 *  here for any key the caller asked to format. Numeric / object placeholders
 *  are coerced to strings; missing placeholders are left intact so a
 *  missing key is visible in the rendered output. */
export function interpolate(
  template: string,
  vars?: Readonly<Record<string, unknown>>,
): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name]
    if (value === undefined) return match
    return String(value)
  })
}

/** Detect the active language from the locale snapshot or browser hints. */
function detectLocale(ctx: AnyCtx): SupportedLocale {
  try {
    const active = ctx.locale?.getSnapshot?.().active
    if (active === 'zh' || active?.toLowerCase().startsWith('zh-')) return 'zh'
    if (active === 'en' || active?.toLowerCase().startsWith('en-')) return 'en'
  } catch {
    // Fall through to browser hints when the locale face is unavailable.
  }

  const htmlLanguage = typeof document === 'undefined' ? '' : document.documentElement.lang
  if (htmlLanguage.toLowerCase().startsWith('zh')) return 'zh'
  const browserLanguages = typeof navigator === 'undefined' ? [] : navigator.languages
  if (browserLanguages.some((language) => language.toLowerCase().startsWith('zh'))) return 'zh'
  return 'en'
}

/**
 * Invoke the translation function supplied to a locale-aware slot. Keeping
 * this adapter distinct from `t(ctx, ...)` prevents a translator function
 * from being mistaken for a Cordis Context, which previously forced every
 * settings-page lookup through the English no-host fallback.
 */
export function translateWith(
  translator: unknown,
  key: string,
  vars?: Readonly<Record<string, unknown>>,
): string {
  if (typeof translator !== 'function') return key
  return (translator as Translate)(key, vars)
}

/** Translation function. Callers always go through this — never the
 *  underlying locale face — so the substitution / fallback path stays in
 *  one place. `ctx` may be omitted (offline / SSR / tests) and we resolve
 *  to en automatically. */
export function t(
  ctx: Context | undefined,
  key: string,
  vars?: Readonly<Record<string, unknown>>,
): string {
  const anyCtx = ctx as AnyCtx | undefined
  let template: string | undefined
  // Prefer the host locale when it can answer; fall back to our table only
  // when the host does not know the key (e.g. unsupported language) or
  // there is no host at all. The bind contract is `string`, so a missing
  // key is signalled by throwing — catch and fall through.
  if (anyCtx?.locale) {
    try {
      template = anyCtx.locale.bind(DEEPPILOT_LOCALE_NS)(key)
    } catch {
      template = undefined
    }
  }
  if (template === undefined || template === key) {
    const locale = detectLocale(anyCtx ?? ({ locale: undefined } as unknown as AnyCtx))
    // Walk the local tables; the test for a missing key in our own zh/en
    // tables is a *bug* in this module and must not crash the page. We
    // surface the key itself so the gap is visible in the rendered
    // output rather than masked by a blank or an exception.
    template = TABLES[locale][key] ?? TABLES.zh[key] ?? TABLES.en[key] ?? key
  }
  return interpolate(template, vars)
}

/** Register both dictionaries and return the host-owned disposer. */
export function registerLocale(ctx: Context): () => void {
  const anyCtx = ctx as AnyCtx
  if (anyCtx.locale === undefined) return () => {}
  return anyCtx.locale.register(DEEPPILOT_LOCALE_NS, {
    zh: TABLES.zh,
    en: TABLES.en,
  })
}

/** Test-time access: read every key we ship. Used by the parity test to
 *  guarantee zh and en stay in lock-step. */
export function _allKeysForTest(): ReadonlyArray<string> {
  return ALL_KEYS
}
