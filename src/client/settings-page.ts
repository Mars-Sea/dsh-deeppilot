import { createElement as h, useEffect, useId, useReducer, useRef, useState } from 'react'
import { Button, Switch } from '@deepseek-ai/dsh-client-ui-primitives'
import { DeviceActions } from './device-actions.ts'
import { settingsIcon } from './settings-icons.ts'
import * as QRCode from 'qrcode/lib/browser.js'
import type { DeepPilotReport, PairingGrantSnapshot, PushTestResult, RelayTestResult, ReportDiagnosticFailure } from '../report-wire.ts'
import { encodePairingLink, selectPairingTargets, type PairingTarget } from '../pairing-qr.ts'
import { initialPairingPanelState, pairingPanelReduce, pairingPanelView } from './pairing-panel.ts'
import { translateWith as t } from './i18n.ts'
import {
  normalizeSettingsPageProps,
  type SettingsCapability,
  type SettingsPageProps,
} from './settings-props.ts'
import type { PageState } from './index.ts'
import { DEFAULT_FUNNEL_CONNECTIONS_PER_SOURCE } from '../funnel-policy.ts'
import { DEFAULT_LOCAL_PORT } from '../local-policy.ts'
import {
  LOCAL_PHASE_META,
  LOCAL_PORT_RANGE,
  REMOTE_LIMIT_RANGE,
  REMOTE_PHASE_META,
  deviceLabel as deviceLabelOf,
  initialNumericDraft,
  numericDraftReduce,
  numericDraftView,
  serviceStatus,
  visibleDevices as visibleDevicesOf,
  type LocalPhaseLabel,
  type NumericDraftAction,
  type NumericDraftState,
  type RemotePhaseLabel,
} from './settings-view-models.ts'

type T = (key: string, vars?: Readonly<Record<string, unknown>>) => string

const KNOWN_ERROR_KEYS: Readonly<Record<string, string>> = {
  'host rejected the settings write': 'error.writeRejected',
  'settings scope unavailable': 'error.scopeUnavailable',
  'remote.deeppilot 未注册': 'error.remoteNotRegistered',
  'local port must be an integer between 1024 and 65535': 'local.portInvalid',
  'maxConnectionsPerSource must be an integer between 1 and 16': 'remote.limitInvalid',
}

/** 将已知客户端内部错误译为当前语言，其余保留原始信息放入括号便于排查。 */
const withErrorDetail = (translator: T | undefined, key: string, error: unknown): string => {
  const raw = error instanceof Error ? error.message : String(error)
  const mappedKey = KNOWN_ERROR_KEYS[raw]
  const detail = mappedKey !== undefined ? t(translator, mappedKey) : raw
  return t(translator, 'common.withDetail', { text: t(translator, key), detail })
}

/** 通道标题旁的短状态；完整端点和参数放入对应的连接选项。 */
const CHANNEL_STATE_KEY: Record<RemotePhaseLabel | LocalPhaseLabel, string> = {
  disabled: 'channel.state.disabled',
  starting: 'channel.state.starting',
  login_required: 'channel.state.login_required',
  online: 'channel.state.online',
  error: 'channel.state.error',
  unavailable: 'channel.state.unavailable',
  stopped: 'channel.state.stopped',
}
/** 服务状态 → i18n key。 */
const SERVICE_STATUS_KEY = {
  loading: 'status.loading',
  off: 'status.off',
  attention: 'status.attention',
  ready: 'status.ready',
} as const

/** Chevron icon (linear, currentColor). CSS rotates it 90° while its owner is
 *  expanded, so collapsed always means "points right, more content behind". */
const ChevronIcon = (): any =>
  h('svg', {
    className: 'pbb-chevIcon',
    viewBox: '0 0 16 16',
    width: 12,
    height: 12,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  },
    h('path', { d: 'M6 3.5 10.5 8 6 12.5' }),
  )

/** 诊断结果使用线性 SVG，与页面其余图标保持一致。 */
const CheckIcon = (): any =>
  h('svg', {
    viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', stroke: 'currentColor',
    strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
  }, h('path', { d: 'M3.5 8.5 6.5 11.5 12.5 4.5' }))

const CrossIcon = (): any =>
  h('svg', {
    viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', stroke: 'currentColor',
    strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
  }, h('path', { d: 'M4.5 4.5 11.5 11.5' }), h('path', { d: 'M11.5 4.5 4.5 11.5' }))

/** One result line: SVG mark + text; the mark carries the pass/fail state. */
const resultRow = (ok: boolean, text: string, key: string): any =>
  h('p', { className: 'pbb-diag pbb-resultRow', key },
    h('span', { className: 'pbb-resultIcon' + (ok ? '' : ' pbb-resultIconBad') },
      ok ? CheckIcon() : CrossIcon()),
    h('span', null, text))

/** 最近在线只细化到分钟：秒和年份对判断设备是否还连着没有意义。 */
function formatLastSeen(ts: number | undefined): string {
  if (ts === undefined || !Number.isFinite(ts) || ts <= 0) return '—'
  return new Date(ts).toLocaleString(undefined, {
    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

async function writeClipboard(t: T, value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value)
    return
  } catch {
    // Some embedded browsers expire user activation while a remote call is in
    // flight. Keep a synchronous fallback scoped to a short-lived textarea.
  }
  const textarea = document.createElement('textarea')
  textarea.value = value
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()
  if (!copied) throw new Error(t('clipboard.rejected'))
}

/**
 * Slot component: hooks come from the slot renderer, named use<Key>.
 *
 * 组件的接口是 `SettingsPageProps`（见 settings-props.ts）：宿主注入面与页面
 * 共享同一份类型。这里只做一次归一化，之后全程消费类型化对象——页面里不再
 * 出现任何 typeof 守卫，也不再自己拼诊断行。
 */
export function DeepPilotSettingsPage(rawProps: Record<string, any>): any {
  const surface = normalizeSettingsPageProps(rawProps)
  const props: SettingsPageProps = surface.props
  const can = (capability: SettingsCapability): boolean => surface.can.has(capability)

  const [remoteLimitDraft, dispatchRemoteLimitDraft] = useReducer(
    (state: NumericDraftState, action: NumericDraftAction) => numericDraftReduce(state, action, REMOTE_LIMIT_RANGE),
    initialNumericDraft(REMOTE_LIMIT_RANGE),
  )
  const [localPortDraft, dispatchLocalPortDraft] = useReducer(
    (state: NumericDraftState, action: NumericDraftAction) => numericDraftReduce(state, action, LOCAL_PORT_RANGE),
    initialNumericDraft(LOCAL_PORT_RANGE),
  )
  const [selectedPairingHost, setSelectedPairingHost] = useState<string | null>(null)
  const [pairingOpen, setPairingOpen] = useState(false)
  const pageId = useId()
  const localOptionsId = pageId + '-local'
  const remoteOptionsId = pageId + '-remote'
  const troubleshootingId = pageId + '-troubleshooting'
  const systemId = pageId + '-system'
  const pairingId = pageId + '-pairing'
  const [pairingPanel, dispatchPairingPanel] = useReducer(pairingPanelReduce, initialPairingPanelState)
  const qrRequestId = useRef(0)
  const [troubleshootingOpen, setTroubleshootingOpen] = useState(false)
  const [relayTestBusy, setRelayTestBusy] = useState(false)
  const [relayTestResult, setRelayTestResult] = useState<RelayTestResult | null>(null)
  const [relayTestError, setRelayTestError] = useState('')
  const [pushTestBusy, setPushTestBusy] = useState(false)
  const [pushTestResult, setPushTestResult] = useState<PushTestResult | null>(null)
  const [pushTestError, setPushTestError] = useState('')
  const [deviceBusy, setDeviceBusy] = useState<string | null>(null)
  const [deviceMessage, setDeviceMessage] = useState('')
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null)
  const [deviceNameDraft, setDeviceNameDraft] = useState('')
  /** 复制诊断信息的结果提示；failed 决定是否染红。 */
  const [diagnosticsCopy, setDiagnosticsCopy] = useState<{ message: string; failed: boolean }>({ message: '', failed: false })
  // 两条通道的「连接选项」都默认收起：端口、上限、帮助都是低频设置，不占首屏。
  const [localOptionsOpen, setLocalOptionsOpen] = useState(false)
  const [remoteOptionsOpen, setRemoteOptionsOpen] = useState(false)
  const [systemOpen, setSystemOpen] = useState(false)
  const [armedRevokeDeviceId, setArmedRevokeDeviceId] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!can('refresh')) return
    const refresh = props.refresh!
    refresh()
    const timer = globalThis.setInterval(() => refresh(), 3_000)
    return () => globalThis.clearInterval(timer)
  }, [props.refresh])

  const sendPushTest = (): void => {
    if (pushTestBusy) return
    if (!can('testPush')) {
      setPushTestError(t(props.t, 'push.staleHost'))
      return
    }
    setTroubleshootingOpen(true)
    setPushTestBusy(true)
    setPushTestError('')
    void props.testPush!().then((result: PushTestResult) => {
      setPushTestResult(result)
      setPushTestBusy(false)
    }, (error: unknown) => {
      setPushTestError(withErrorDetail(props.t, 'push.pushFailed', error))
      setPushTestBusy(false)
    })
  }

  const runRelayTest = (): void => {
    if (relayTestBusy) return
    if (!can('testRelay')) {
      setRelayTestError(t(props.t, 'push.staleHostRelay'))
      return
    }
    setTroubleshootingOpen(true)
    setRelayTestBusy(true)
    setRelayTestError('')
    void props.testRelay!().then((result: RelayTestResult) => {
      setRelayTestResult(result)
      setRelayTestBusy(false)
    }, (error: unknown) => {
      setRelayTestError(withErrorDetail(props.t, 'push.relayBad', error))
      setRelayTestBusy(false)
    })
  }

  // 两个草稿的「应用结果」消息四秒后自动消失。reducer 的 applied 动作把消息
  // 清空，因此这里只需要一个触发器。
  useEffect(() => {
    if (remoteLimitDraft.message === '') return
    const timer = globalThis.setTimeout(() => dispatchRemoteLimitDraft({ type: 'applied' }), 4_000)
    return () => globalThis.clearTimeout(timer)
  }, [remoteLimitDraft.message])

  useEffect(() => {
    if (localPortDraft.message === '') return
    const timer = globalThis.setTimeout(() => dispatchLocalPortDraft({ type: 'applied' }), 4_000)
    return () => globalThis.clearTimeout(timer)
  }, [localPortDraft.message])

  useEffect(() => {
    if (pairingPanel.grant === null) return
    // The panel carries a single-use code, so it must not outlive the grant.
    const remaining = Math.max(0, pairingPanel.grant.expiresAt - Date.now())
    const timer = globalThis.setTimeout(() => {
      dispatchPairingPanel({ type: 'close', message: t(props.t, 'pair.qrExpired') })
    }, remaining)
    return () => globalThis.clearTimeout(timer)
  }, [pairingPanel.grant])

  useEffect(() => {
    if (!pairingPanel.notice) return
    const timer = globalThis.setTimeout(() => dispatchPairingPanel({ type: 'dismissNotice' }), 2_500)
    return () => globalThis.clearTimeout(timer)
  }, [pairingPanel.notice])

  // hook 必须在组件体内无条件调用（React 规则）：归一化 seam 已保证它们永远是
  // 函数——宿主没给时换成引用恒定的 fallback，缺省态与迁移前逐项对齐。
  // 它们仍是整个渲染里唯一可能抛的点（宿主 store 自己炸），因此保留渲染异常
  // 诊断：与迁移前一样折算成一行 diag.renderError 并把详情块展开。
  const diag = surface.diagnostics
  let failed = surface.reportHookMissing
  const readHooks = (): void => {
    const reportState = props.useDeepPilotReport((s: PageState) => s)
    hooks.report = reportState.report
    if (reportState.status === 'error' && reportState.message) {
      diag.push(withErrorDetail(props.t, 'diag.reportFailed', reportState.message))
      failed = true
    }
    const enabledState = props.useDeepPilotEnabled((s) => s)
    hooks.enabled = enabledState.enabled
    hooks.switchReady = enabledState.status === 'ready'
    if (enabledState.status === 'unavailable') diag.push(t(props.t, 'diag.settingsUnavailable'))
    const localPortState = props.useDeepPilotLocalPort((s) => s)
    hooks.localPort = localPortState.value
    hooks.localPortReady = localPortState.status === 'ready'
    const remoteEnabledState = props.useDeepPilotRemoteEnabled((s) => s)
    hooks.remoteEnabled = remoteEnabledState.enabled
    hooks.remoteSwitchReady = remoteEnabledState.status === 'ready'
    const remoteLimitState = props.useDeepPilotRemoteConnectionLimit((s) => s)
    hooks.remoteConnectionLimit = remoteLimitState.value
    hooks.remoteConnectionLimitReady = remoteLimitState.status === 'ready'
    const debugState = props.useDeepPilotDebug((s) => s)
    hooks.debugEnabled = debugState.enabled
    hooks.debugSwitchReady = debugState.status === 'ready'
    const previewState = props.useDeepPilotPreview((s) => s)
    hooks.previewEnabled = previewState.enabled
    hooks.previewSwitchReady = previewState.status === 'ready'
    hooks.hostWebEnabled = previewState.hostWeb
    hooks.browseEnabled = previewState.browse === true
  }
  const hooks: {
    report: DeepPilotReport | null
    enabled: boolean
    switchReady: boolean
    localPort: number
    localPortReady: boolean
    remoteEnabled: boolean
    remoteSwitchReady: boolean
    remoteConnectionLimit: number
    remoteConnectionLimitReady: boolean
    debugEnabled: boolean
    debugSwitchReady: boolean
    previewEnabled: boolean
    previewSwitchReady: boolean
    browseEnabled: boolean
    hostWebEnabled: boolean
  } = {
    report: null, enabled: true, switchReady: false,
    localPort: DEFAULT_LOCAL_PORT, localPortReady: false,
    remoteEnabled: false, remoteSwitchReady: false,
    remoteConnectionLimit: DEFAULT_FUNNEL_CONNECTIONS_PER_SOURCE, remoteConnectionLimitReady: false,
    debugEnabled: false, debugSwitchReady: false,
    previewEnabled: true, previewSwitchReady: false, hostWebEnabled: false, browseEnabled: false,
  }
  try {
    readHooks()
  } catch (error) {
    diag.push(withErrorDetail(props.t, 'diag.renderError', error))
    failed = true
  }
  const report = hooks.report
  const enabled = hooks.enabled
  const switchReady = hooks.switchReady
  const localPort = hooks.localPort
  const localPortReady = hooks.localPortReady
  const remoteEnabled = hooks.remoteEnabled
  const remoteSwitchReady = hooks.remoteSwitchReady
  const remoteConnectionLimit = hooks.remoteConnectionLimit
  const remoteConnectionLimitReady = hooks.remoteConnectionLimitReady
  const debugEnabled = hooks.debugEnabled
  const debugSwitchReady = hooks.debugSwitchReady
  const previewEnabled = hooks.previewEnabled
  const previewSwitchReady = hooks.previewSwitchReady
  const hostWebEnabled = hooks.hostWebEnabled

  useEffect(() => {
    dispatchRemoteLimitDraft({ type: 'sync', value: remoteConnectionLimit })
  }, [remoteConnectionLimit])

  useEffect(() => {
    dispatchLocalPortDraft({ type: 'sync', value: localPort })
  }, [localPort])

  const localPortView = numericDraftView(localPortDraft, localPort, LOCAL_PORT_RANGE)
  const remoteLimitView = numericDraftView(remoteLimitDraft, remoteConnectionLimit, REMOTE_LIMIT_RANGE)
  const applyLocalPort = (): void => {
    if (!localPortView.valid || !can('setLocalPort')) {
      dispatchLocalPortDraft({ type: 'failed', message: t(props.t, 'local.portInvalid') })
      return
    }
    dispatchLocalPortDraft({ type: 'applied' })
    void Promise.resolve(props.setDeepPilotLocalPort!(localPortView.value)).then(() => {
      dispatchLocalPortDraft({ type: 'succeeded', message: t(props.t, 'local.portApplied') })
    }, (error: unknown) => {
      dispatchLocalPortDraft({
        type: 'failed',
        message: withErrorDetail(props.t, 'local.portFailed', error),
      })
    })
  }

  const applyRemoteLimit = (): void => {
    if (!remoteLimitView.valid || !can('setRemoteLimit')) {
      dispatchRemoteLimitDraft({ type: 'failed', message: t(props.t, 'remote.limitInvalid') })
      return
    }
    dispatchRemoteLimitDraft({ type: 'applied' })
    void Promise.resolve(props.setDeepPilotRemoteConnectionLimit!(remoteLimitView.value)).then(() => {
      dispatchRemoteLimitDraft({ type: 'succeeded', message: t(props.t, 'remote.limitApplied') })
    }, (error: unknown) => {
      dispatchRemoteLimitDraft({
        type: 'failed',
        message: withErrorDetail(props.t, 'remote.limitFailed', error),
      })
    })
  }

  const pairingTargets = report === null ? [] : selectPairingTargets(report.local, report.remote)
  const pairingTarget = pairingTargets.find(({ host }) => host === selectedPairingHost) ?? pairingTargets[0] ?? null
  const panel = pairingPanelView(pairingPanel)

  /**
   * Issue a grant and render the panel for one explicit target.
   *
   * The target is a parameter rather than component state on purpose: a click
   * handler must not depend on whether React has already re-rendered with the
   * newly selected host. A grant is bound to the host it was issued for, so
   * switching between LAN and public always mints a fresh one.
   */
  const showPairingQR = (target: PairingTarget): void => {
    if (!can('beginPairing')) return
    // Each request carries a token: a fast LAN/public switch can leave two
    // issues in flight, and only the newest may render its grant.
    const requestId = qrRequestId.current + 1
    qrRequestId.current = requestId
    dispatchPairingPanel({ type: 'show', target, requestId })
    void (props.beginPairing!() as Promise<PairingGrantSnapshot>)
      .then(async (grant: PairingGrantSnapshot) => {
        // The QR code and the copy field carry the same short link, so the app
        // accepts it from the camera and from the paste field alike.
        const link = encodePairingLink(target.host, grant, target.tlsFingerprint)
        return {
          grant,
          link,
          svg: await QRCode.toString(link, { type: 'svg', errorCorrectionLevel: 'M', margin: 2, width: 512 }),
        }
      })
      .then(({ grant, link, svg }) => {
        if (qrRequestId.current !== requestId) return
        dispatchPairingPanel({
          type: 'issued',
          requestId,
          grant,
          link,
          qrDataURL: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
        })
      }, (error: unknown) => {
        if (qrRequestId.current !== requestId) return
        dispatchPairingPanel({
          type: 'failed',
          requestId,
          message: withErrorDetail(props.t, 'pair.qrFailed', error),
        })
      })
  }

  const hidePairingQR = (): void => {
    // Invalidate any in-flight issue so a late response cannot reopen the panel.
    qrRequestId.current += 1
    dispatchPairingPanel({ type: 'close' })
  }

  const copyPairingInfo = (): void => {
    const link = pairingPanel.link
    if (link === null) return
    dispatchPairingPanel({ type: 'notice', message: '' })
    void writeClipboard(props.t as T, link).then(() => {
      dispatchPairingPanel({ type: 'notice', message: t(props.t, 'pair.infoCopyDone') })
    }, (error: unknown) => {
      dispatchPairingPanel({
        type: 'notice',
        message: withErrorDetail(props.t, 'pair.infoCopyFailed', error),
      })
    })
  }

  // 运行信息只在系统信息展开后显示；TLS 指纹属于局域网连接选项。
  const advancedRows: any[] = []
  if (report !== null) {
    advancedRows.push(
      h('div', { className: 'pbb-runtimeRow', key: 'proto' },
        h('div', { className: 'pbb-row' },
          h('span', { className: 'pbb-label' }, t(props.t, 'advanced.protocolVersion')),
          h('span', { className: 'pbb-value' }, 'v' + String(report.protocolVersion)))),
      h('div', { className: 'pbb-runtimeRow', key: 'server' },
        h('div', { className: 'pbb-row' },
          h('span', { className: 'pbb-label' }, t(props.t, 'advanced.serverVersion')),
          h('span', { className: 'pbb-value' }, report.serverVersion))),
      h('div', { className: 'pbb-runtimeRow', key: 'path' },
        h('div', { className: 'pbb-row' },
          h('span', { className: 'pbb-label' }, t(props.t, 'advanced.identityPath')),
          h('span', { className: 'pbb-value' }, report.identityPath))),
      h('div', { className: 'pbb-runtimeRow', key: 'buffer' },
        h('div', { className: 'pbb-row' },
          h('span', { className: 'pbb-label' }, t(props.t, 'advanced.bufferMax')),
          h('span', { className: 'pbb-value' }, String(report.historyBufferMax) + t(props.t, 'advanced.frames')))),
    )
  }

  // Revocation is armed in-page first (delete, then confirm delete); it
  // used to be a window.confirm dialog. Disconnect semantics are
  // unchanged: the device is revoked immediately on confirmation.
  const revokeDevice = (deviceId: string, _name: string): void => {
    void _name
    if (!can('revokeDevice')) return
    setDeviceBusy(deviceId)
    setDeviceMessage('')
    void props.revokeDevice!(deviceId).then(() => {
      setDeviceMessage(t(props.t, 'devices.revoked'))
    }, (error: unknown) => {
      setDeviceMessage(withErrorDetail(props.t, 'devices.revokeFailed', error))
    }).finally(() => {
      setDeviceBusy(null)
      })
  }

  const deviceLabel = (device: { deviceName: string; customName?: string }): string =>
    deviceLabelOf(device) || t(props.t, 'devices.unnamed')

  const beginDeviceRename = (device: { deviceId: string; deviceName: string; customName?: string }): void => {
    setArmedRevokeDeviceId(null)
    setEditingDeviceId(device.deviceId)
    setDeviceNameDraft(device.customName ?? device.deviceName)
    setDeviceMessage('')
  }

  const cancelDeviceRename = (): void => {
    setEditingDeviceId(null)
    setDeviceNameDraft('')
    setDeviceMessage('')
  }

  const saveDeviceName = (deviceId: string): void => {
    if (!can('setDeviceName')) return
    const normalized = deviceNameDraft.trim()
    if (normalized.length > 64) {
      setDeviceMessage(t(props.t, 'devices.nameInvalid'))
      return
    }
    setDeviceBusy(deviceId)
    setDeviceMessage('')
    void props.setDeviceName!(deviceId, normalized === '' ? null : normalized).then(() => {
      setDeviceMessage(normalized === '' ? t(props.t, 'devices.nameCleared') : t(props.t, 'devices.renamed'))
      setEditingDeviceId(null)
      setDeviceNameDraft('')
    }, (error: unknown) => {
      setDeviceMessage(withErrorDetail(props.t, 'devices.renameFailed', error))
    }).finally(() => {
      setDeviceBusy(null)
      })
  }

  const visibleDevices = visibleDevicesOf(report)
  // 列表只保留名称、版本和最近在线；指纹与自定义标记移入更多操作。
  // 重命名表单和删除确认仍在设备行内展开，沿用原有保存与撤销语义。
  const deviceRows = visibleDevices.length > 0
    ? h('div', { className: 'pbb-deviceList' }, visibleDevices.map((d) => {
        const editing = editingDeviceId === d.deviceId
        const busy = deviceBusy === d.deviceId
        const label = deviceLabel(d)
        const fingerprint = d.fingerprint ?? ''
        const armed = armedRevokeDeviceId === d.deviceId
        return h('div', {
          className: 'pbb-deviceRow',
          key: d.deviceId,
          'data-armed': armed || undefined,
          'aria-busy': busy,
          'aria-label': t(props.t, 'devices.col.name') + ': ' + label,
        },
          h('div', { className: 'pbb-deviceMain' },
            settingsIcon('phone'),
            h('div', { className: 'pbb-deviceText' },
              h('span', { className: 'pbb-deviceName', title: label }, label),
              h('div', { className: 'pbb-deviceMeta' },
                h('span', null, d.appVersion),
                h('span', null, t(props.t, 'devices.col.lastSeen') + ' ' + formatLastSeen(d.lastSeenTs))))),
          editing
            ? h('form', {
              className: 'pbb-deviceRenameForm',
              onSubmit: (event: { preventDefault: () => void }) => {
                event.preventDefault()
                saveDeviceName(d.deviceId)
              },
            },
              h('input', {
                className: 'pbb-deviceNameInput',
                type: 'text',
                value: deviceNameDraft,
                maxLength: 64,
                autoFocus: true,
                disabled: busy,
                placeholder: t(props.t, 'devices.namePlaceholder'),
                'aria-label': t(props.t, 'devices.nameLabel'),
                onChange: (event: { currentTarget: { value: string } }) => setDeviceNameDraft(event.currentTarget.value),
                onKeyDown: (event: { key: string; preventDefault: () => void }) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    saveDeviceName(d.deviceId)
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    cancelDeviceRename()
                  }
                },
              }),
              h('div', { className: 'pbb-deviceRenameActions' },
                h('button', {
                  type: 'submit',
                  className: 'pbb-action pbb-buttonPrimary',
                  disabled: busy || deviceNameDraft.length > 64,
                  title: busy ? t(props.t, 'devices.nameSaving') : t(props.t, 'devices.nameSave'),
                  'aria-label': busy ? t(props.t, 'devices.nameSaving') : t(props.t, 'devices.nameSave'),
                }, busy ? t(props.t, 'devices.nameSaving') : t(props.t, 'devices.nameSave')),
                h('button', {
                  type: 'button',
                  className: 'pbb-action',
                  disabled: busy,
                  title: t(props.t, 'devices.nameCancel'),
                  'aria-label': t(props.t, 'devices.nameCancel'),
                  onClick: cancelDeviceRename,
                }, t(props.t, 'devices.nameCancel'))),
              deviceNameDraft.length > 64
                ? h('p', { className: 'pbb-diag pbb-diagBad' }, t(props.t, 'devices.nameInvalid'))
                : null)
            : null,
          armed || editing ? null : h('div', { className: 'pbb-deviceActions' },
            busy
              ? h('span', { className: 'pbb-actionBusy', role: 'status' }, t(props.t, 'devices.deleting'))
              : h(DeviceActions, {
                  name: label, fingerprint, customName: d.customName,
                  canRename: editingDeviceId === null && can('setDeviceName'),
                  canRevoke: can('revokeDevice'), t: props.t,
                  onRename: () => beginDeviceRename(d),
                  onRevoke: () => {
                    cancelDeviceRename()
                    setArmedRevokeDeviceId(d.deviceId)
                  },
                })),
          armed && !busy
            ? h('div', { className: 'pbb-deviceConfirm' },
                h('p', { className: 'pbb-diag pbb-diagBad', role: 'alert' }, t(props.t, 'devices.revokeConfirm', { name: label })),
                h('div', { className: 'pbb-rowAction' },
                  h('button', {
                    type: 'button',
                    className: 'pbb-action pbb-actionDangerGhost',
                    'aria-label': t(props.t, 'devices.revokeAria', { name: label }),
                    onClick: () => {
                      setArmedRevokeDeviceId(null)
                      revokeDevice(d.deviceId, label)
                    },
                  }, t(props.t, 'devices.revoke')),
                  h('button', {
                    type: 'button',
                    className: 'pbb-action',
                    onClick: () => setArmedRevokeDeviceId(null),
                  }, t(props.t, 'devices.nameCancel'))))
            : null)
      }))
    : h('p', { className: 'pbb-empty' }, t(props.t, 'devices.empty'))

  const switchTitle = t(props.t, 'master.title')
  const localMeta = report === null ? null : LOCAL_PHASE_META[report.local.phase]
  const remoteMeta = report === null ? null : REMOTE_PHASE_META[report.remote.phase]
  // 服务状态与点位由 view model 推导：不再用类名 includes 反推布尔。
  const service = serviceStatus({
    enabled,
    switchReady: switchReady && report !== null,
    localDot: localMeta?.dot,
    remoteDot: remoteMeta?.dot,
  })
  const serviceStatusText = t(props.t, SERVICE_STATUS_KEY[service.kind])
  const localStateText = localMeta === null ? t(props.t, 'phase.unknown') : t(props.t, CHANNEL_STATE_KEY[localMeta.label])
  const remoteStateText = remoteMeta === null ? t(props.t, 'phase.unknown') : t(props.t, CHANNEL_STATE_KEY[remoteMeta.label])

  // ---------- 连接诊断（P0：最近失败可观测 + 一键复制） ----------

  /** 一条失败事件的单行文本：时间 · 类型 · 分因，附带可选排查字段。 */
  const diagnosticLine = (failure: ReportDiagnosticFailure): string => {
    const base = t(props.t, 'diagnostics.item', {
      time: new Date(failure.ts).toLocaleString(),
      kind: t(props.t, ({
        'upgrade-rejected': 'diagnostics.kind.upgrade', 'pair-rejected': 'diagnostics.kind.pair',
        'auth-failed': 'diagnostics.kind.auth', 'connection-opened': 'diagnostics.kind.opened',
        'connection-closed': 'diagnostics.kind.closed', 'connection-error': 'diagnostics.kind.error',
        identity: 'diagnostics.kind.identity', storage: 'diagnostics.kind.storage',
      } as Record<string, string>)[failure.kind] ?? 'diagnostics.kind.unknown'),
      reason: t(props.t, 'diagnostics.reason', { kind: failure.kind, reason: failure.reason }),
    })
    const extras: string[] = []
    if (failure.attemptId !== undefined) extras.push(t(props.t, 'diagnostics.attempt', { id: failure.attemptId }))
    if (failure.closeCode !== undefined) extras.push(t(props.t, 'diagnostics.closeCode', { code: failure.closeCode }))
    if (failure.durationMs !== undefined) extras.push(t(props.t, 'diagnostics.duration', { ms: failure.durationMs }))
    if (failure.source !== undefined) extras.push(t(props.t, 'diagnostics.source', { label: failure.source }))
    return extras.length === 0 ? base : base + ' · ' + extras.join(' · ')
  }

  /**
   * 复制诊断信息：报告里的结构化事实（版本 / 相位 / 连接数 / 最近失败）。
   * 走既有的 report 通道与 i18n；内容不含配对码、公钥、APNs token 与消息正文。
   */
  const copyDiagnostics = (): void => {
    if (report === null) return
    const enabledText = report.enabled ? t(props.t, 'diagnostics.on') : t(props.t, 'diagnostics.off')
    const failures = report.diagnostics?.recentFailures ?? []
    const lines = [
      t(props.t, 'diagnostics.reportTitle'),
      t(props.t, 'diagnostics.reportGeneratedAt') + ': ' + new Date().toLocaleString(),
      t(props.t, 'diagnostics.reportVersion') + ': v' + report.pluginVersion
        + ' (' + t(props.t, 'advanced.protocolVersion') + ' v' + String(report.protocolVersion) + ')',
      t(props.t, 'diagnostics.reportEnabled') + ': ' + enabledText,
      t(props.t, 'diagnostics.reportLocal') + ': ' + report.local.phase
        + (report.local.phase === 'online' ? ' :' + String(report.local.port) : ''),
      t(props.t, 'diagnostics.reportRemote') + ': ' + report.remote.phase,
      t(props.t, 'diagnostics.reportConnections') + ': ' + String(report.activeConnections),
    ]
    if (report.diagnostics !== undefined) {
      lines.push(t(props.t, 'diagnostics.startedAt', {
        time: new Date(report.diagnostics.startedAt).toLocaleString(),
      }))
    }
    lines.push(t(props.t, 'diagnostics.reportFailureHeader') + ':')
    if (failures.length === 0) {
      lines.push('- ' + t(props.t, 'diagnostics.reportNone'))
    } else {
      for (const failure of failures.slice(-5).reverse()) lines.push('- ' + diagnosticLine(failure))
    }
    void writeClipboard(props.t, lines.join('\n')).then(() => {
      setDiagnosticsCopy({ message: t(props.t, 'diagnostics.copied'), failed: false })
    }, (error: unknown) => {
      setDiagnosticsCopy({
        message: withErrorDetail(props.t, 'diagnostics.copyFailed', error),
        failed: true,
      })
    })
  }

  // 诊断区块放在「测试与故障排查」卡片内：与推送自测同一处，用户排查时不必
  // 在两块之间来回找。report 为 null（报告未就绪）时整块跳过。
  const diagnosticsSection = report === null ? null : h('div', { className: 'pbb-helpSection' },
    h('div', { className: 'pbb-row' },
      h('div', { className: 'pbb-controlText' },
        h('span', { className: 'pbb-testTitle' }, t(props.t, 'diagnostics.title')),
        h('span', { className: 'pbb-testDescription' }, t(props.t, 'diagnostics.description'))),
      h('button', {
        type: 'button',
        className: 'pbb-action',
        onClick: copyDiagnostics,
        'data-testid': 'diagnosticsCopy',
      }, t(props.t, 'diagnostics.copy'))),
    diagnosticsCopy.message
      ? h('p', { className: 'pbb-diag' + (diagnosticsCopy.failed ? ' pbb-diagBad' : ''), role: 'status' }, diagnosticsCopy.message)
      : null,
    report.diagnostics === undefined
      ? h('p', { className: 'pbb-diag' }, t(props.t, 'diagnostics.staleHost'))
      : (report.diagnostics.recentFailures.length === 0
          ? h('p', { className: 'pbb-diag' }, t(props.t, 'diagnostics.empty'))
          : h('div', null,
              h('span', { className: 'pbb-label' }, t(props.t, 'diagnostics.recent')),
              report.diagnostics.recentFailures.slice(-5).reverse().map((failure, index) =>
                h('p', { className: 'pbb-diag', key: String(index) }, diagnosticLine(failure))))),
  )

  // ---------- 新版布局的局部构造器（仅表现层） ----------

  // 原生 hidden 同时移出布局、焦点顺序和无障碍树；保留挂载以保留参数草稿。
  const fold = (open: boolean, body: any, extraClass = ''): any =>
    h('div', { className: 'pbb-fold' + (extraClass ? ' ' + extraClass : ''), hidden: !open }, body)

  /** 配对倒计时：仅在 QR 面板打开且 grant 在场时每秒刷新一次。 */
  useEffect(() => {
    if (!panel.open || pairingPanel.grant === null) return
    const timer = globalThis.setInterval(() => setNowMs(Date.now()), 1_000)
    return () => globalThis.clearInterval(timer)
  }, [panel.open, pairingPanel.grant])

  // 剩余时间由 grant.expiresAt 精确算出；进度条按 5 分钟窗口（qrHint 文案所载）封顶换算，仅作展示。
  const grantRemainingMs = pairingPanel.grant === null
    ? 0
    : Math.max(0, pairingPanel.grant.expiresAt - nowMs)
  const grantRemainingText = String(Math.floor(grantRemainingMs / 60_000)) + ':'
    + String(Math.floor(grantRemainingMs / 1_000) % 60).padStart(2, '0')
  const grantRemainingPct = Math.min(100, (grantRemainingMs / 300_000) * 100)

  const recentFailures = report?.diagnostics?.recentFailures ?? []
  const troubleGood = relayTestResult !== null
    ? relayTestResult.overall === 'ok'
    : pushTestResult !== null
      ? pushTestResult.overall === 'sent'
      : false
  const troubleBad = relayTestResult !== null
    ? relayTestResult.overall !== 'ok'
    : pushTestResult !== null
      ? pushTestResult.overall !== 'sent'
      : recentFailures.length > 0
  const troubleConclusion = relayTestResult !== null
    ? (relayTestResult.overall === 'ok' ? t(props.t, 'push.relayOk') : t(props.t, 'push.relayBad'))
    : pushTestResult !== null
      ? (pushTestResult.overall === 'sent' ? t(props.t, 'push.pushSent') : t(props.t, 'push.pushFailed'))
      : recentFailures.length > 0
        ? t(props.t, 'diagnostics.historyCount', { count: recentFailures.length })
        : ''

  // 默认状态与已确认画布一致；配对面板只在用户点击添加后生成一次性凭据。
  const pairingSection = h('div', { id: pairingId, hidden: !pairingOpen },
    !pairingOpen || report === null ? null : h('div', { className: 'pbb-pairingPanel' },
      h('div', { className: 'pbb-pairingHeader' },
        h('h3', { className: 'pbb-cardTitle' }, t(props.t, 'pair.qrPanelTitle')),
        !panel.open && pairingTarget !== null
          ? h('button', {
              type: 'button', className: 'pbb-action',
              disabled: panel.busy || !report.pairingReady,
              onClick: () => showPairingQR(pairingTarget),
            }, t(props.t, 'pair.qrShow'))
          : null),
      h('div', { className: 'pbb-pairingBody' },
        pairingTarget === null
          ? h('p', { className: 'pbb-diag' }, enabled ? t(props.t, 'pair.noAddressHelp') : t(props.t, 'pair.disabledHelp'))
          : null,
        pairingTargets.length < 2 ? null : h('div', { className: 'pbb-targetList' },
          pairingTargets.map((target) => h('button', {
            type: 'button',
            key: target.host,
            className: 'pbb-targetButton' + (target.host === pairingTarget?.host ? ' pbb-targetSelected' : ''),
            // A grant is single-use and cannot be recalled, so a switch clicked
            // while one is already being issued would spend a second code that
            // nothing ever displays. Wait for the in-flight issue instead.
            disabled: panel.busy,
            onClick: () => {
              setSelectedPairingHost(target.host)
              // Switching between LAN and public keeps the panel open by
              // re-issuing a grant for the newly selected address, so both
              // networks are one tap away instead of a collapse and re-open.
              if (panel.open) showPairingQR(target)
              else hidePairingQR()
            },
          }, (target.kind === 'public' ? t(props.t, 'pair.kind.public') : t(props.t, 'pair.kind.lan')) + ' · ' + target.host)),
        ),
        panel.message ? h('p', { className: 'pbb-diag pbb-diagBad', role: 'alert' }, panel.message) : null,
        panel.notice ? h('p', { className: 'pbb-diag', role: 'status' }, panel.notice) : null,
        panel.failed && pairingTarget !== null
          ? h('div', { className: 'pbb-rowAction' },
              h('button', {
                type: 'button',
                className: 'pbb-action',
                disabled: panel.busy || (report !== null && !report.pairingReady),
                onClick: () => showPairingQR(pairingTarget),
              }, t(props.t, 'pair.qrRetry')))
          : null,
        panel.open && !panel.failed ? h('div', { className: 'pbb-qrPanel' },
          h('div', null,
            panel.qrDataURL === null ? h('p', { className: 'pbb-diag' }, t(props.t, 'pair.qrGenerating')) : h('img', {
              className: 'pbb-qrImage',
              src: panel.qrDataURL,
              alt: t(props.t, 'pair.qrAlt'),
            }),
            pairingPanel.grant === null ? null : h('div', { className: 'pbb-countdown' },
              h('div', { className: 'pbb-countdownBar' },
                h('i', { style: { transform: 'scaleX(' + String(grantRemainingPct / 100) + ')' } })),
              h('span', { className: 'pbb-countdownText' }, grantRemainingText)),
          ),
          h('div', { className: 'pbb-pairInfo' },
            // The only credentials row on this page: host, single-use code and
            // (for LAN) the certificate pin travel together in one string, so the
            // phone needs one paste and nothing is shown twice.
            panel.link === null ? null : h('div', { className: 'pbb-pairCodeBlock' },
              h('span', { className: 'pbb-pairCodeLabel' }, t(props.t, 'pair.infoLabel')),
              h('div', { className: 'pbb-pairCodeRow' },
                h('code', { className: 'pbb-pairCode' }, panel.link),
                h('button', {
                  type: 'button',
                  className: 'pbb-action pbb-buttonPrimary',
                  onClick: copyPairingInfo,
                  'data-testid': 'pairingInfoCopy',
                }, t(props.t, 'panel.tokenAction.copy')))),
            h('p', { className: 'pbb-qrHint' },
              t(props.t, 'pair.qrHint', {
                kind: panel.target?.kind === 'public' ? t(props.t, 'pair.kind.public') : t(props.t, 'pair.kind.lan'),
              }),
            ),
          ),
        ) : null,
      ),
    ))

  return h('div', { className: 'pbb-section' },
    h('header', { className: 'pbb-pageHeader' },
      h('div', null,
        h('h2', { className: 'pbb-title' }, 'DeepPilot'),
        h('p', { className: 'pbb-intro' }, t(props.t, 'meta.intro'))),
      h('button', {
        type: 'button', className: 'pbb-refresh', disabled: !can('refresh'),
        onClick: () => props.refresh?.(),
      }, settingsIcon('refresh', 14), t(props.t, 'meta.refresh'))),
    h('section', { className: 'pbb-card pbb-connections', 'aria-label': t(props.t, 'connection.title') },
      h('div', { className: 'pbb-cardBody' },
        h('div', { className: 'pbb-masterRow' },
          h('div', { className: 'pbb-controlText' },
            h('span', { className: 'pbb-controlTitle' }, switchTitle),
            h('div', { className: 'pbb-serviceSummary' },
              h('span', { className: 'pbb-serviceState' + (service.kind === 'ready' ? ' pbb-ok' : service.kind === 'attention' ? ' pbb-bad' : '') },
                settingsIcon(service.kind === 'ready' ? 'ready' : service.kind === 'attention' ? 'attention' : 'info', 13)),
              h('span', null, serviceStatusText),
              h('span', { className: 'pbb-metaDivider', 'aria-hidden': true }),
              h('span', null, t(props.t, 'panel.activeConnections') + ' '
                + (report === null ? '—' : String(report.activeConnections))))),
          h(Switch, {
            checked: enabled,
            label: switchTitle,
            disabled: !switchReady,
            onChange: (next: boolean) => {
              if (can('setEnabled')) props.setDeepPilotEnabled!(next)
            },
          }),
        ),
        h('div', { className: 'pbb-channelGrid' },
          h('div', { className: 'pbb-channel pbb-channelCell' },
            h('div', { className: 'pbb-row pbb-channelRow' },
              settingsIcon('wifi'),
              h('div', { className: 'pbb-controlText' },
                h('span', { className: 'pbb-controlTitle' },
                  t(props.t, 'local.title')),
                h('div', { className: 'pbb-channelState' }, h('span', { className: localMeta?.label === 'online' ? 'pbb-ok' : localMeta?.label === 'error' ? 'pbb-bad' : undefined }, localStateText))),
              h('button', {
                type: 'button', className: 'pbb-iconButton pbb-expand',
                'aria-label': t(props.t, 'local.options'),
                'aria-expanded': localOptionsOpen, 'aria-controls': localOptionsId,
                onClick: () => setLocalOptionsOpen(!localOptionsOpen),
              }, h('span', { className: 'pbb-chev' }, ChevronIcon())),
            ),
            report !== null && report.local.message && report.local.phase === 'error'
              ? h('p', { className: 'pbb-diag pbb-diagBad', role: 'alert' }, t(props.t, 'local.errorDetails', { message: report.local.message }))
              : null,
            report !== null && report.local.tlsIdentityRegenerated === true
              ? h('p', { className: 'pbb-diag pbb-diagBad' }, t(props.t, 'local.tlsRegenerated'))
              : null,
          ),
          fold(localOptionsOpen, h('div', { className: 'pbb-channelBody', id: localOptionsId },
            // 局域网连接常开：说明手机如何选路，替代原来的开关。
            h('p', { className: 'pbb-controlDescription' }, t(props.t, 'local.autoRoute')),
            report !== null && report.local.phase === 'online'
              ? h('p', { className: 'pbb-diag pbb-endpoint' }, report.local.endpoints.join(' · ')) : null,
            h('div', { className: 'pbb-limitRow' },
              h('div', { className: 'pbb-controlText' },
                h('label', { className: 'pbb-controlTitle', htmlFor: 'deeppilot-local-port' }, t(props.t, 'local.portTitle')),
                h('span', { className: 'pbb-controlDescription' }, t(props.t, 'local.portDescription')),
                !localPortView.valid
                  ? h('p', { className: 'pbb-diag pbb-diagBad' }, t(props.t, 'local.portInvalid'))
                  : localPortDraft.message
                    ? h('p', {
                        className: 'pbb-diag' + (localPortDraft.failed ? ' pbb-diagBad' : ''),
                      }, localPortDraft.message)
                    : null,
              ),
              h('div', { className: 'pbb-limitControl' },
                h('input', {
                  id: 'deeppilot-local-port',
                  className: 'pbb-numberInput',
                  type: 'number',
                  min: LOCAL_PORT_RANGE.min,
                  max: LOCAL_PORT_RANGE.max,
                  step: 1,
                  inputMode: 'numeric',
                  value: localPortDraft.draft,
                  disabled: !localPortReady,
                  'aria-label': t(props.t, 'local.portTitle'),
                  onChange: (event: { currentTarget: { value: string } }) => dispatchLocalPortDraft({ type: 'edit', draft: event.currentTarget.value }),
                  onKeyDown: (event: { key: string; preventDefault: () => void }) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      applyLocalPort()
                    }
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'pbb-action',
                  disabled: !localPortReady || !localPortView.valid || localPortView.unchanged,
                  onClick: applyLocalPort,
                }, t(props.t, 'remote.limitApply')),
              ),
            ),
            report !== null && report.local.phase === 'online' && report.local.tlsFingerprint
              ? h('div', { className: 'pbb-limitRow' },
                  h('div', { className: 'pbb-controlText' },
                    h('span', { className: 'pbb-controlTitle' }, t(props.t, 'local.tlsFingerprint')),
                    h('code', { className: 'pbb-token' }, report.local.tlsFingerprint)))
              : null,
          ), 'pbb-channelFull'),
          h('div', { className: 'pbb-channel pbb-channelCell' },
            h('div', { className: 'pbb-row pbb-channelRow' },
              settingsIcon('globe'),
              h('div', { className: 'pbb-controlText' },
                h('span', { className: 'pbb-controlTitle' },
                  t(props.t, 'remote.title')),
                h('div', { className: 'pbb-channelState' }, h('span', { className: remoteMeta?.label === 'online' ? 'pbb-ok' : (remoteMeta?.label === 'error' || remoteMeta?.label === 'unavailable') ? 'pbb-bad' : undefined }, remoteStateText), h('span', { className: 'pbb-metaDivider', 'aria-hidden': true }), h('span', null, 'Tailscale Funnel'))),
              h(Switch, {
                checked: remoteEnabled,
                label: t(props.t, 'remote.title'),
                disabled: !remoteSwitchReady,
                onChange: (next: boolean) => {
                  if (can('setRemoteEnabled')) props.setDeepPilotRemoteEnabled!(next)
                },
              }),
              h('button', {
                type: 'button', className: 'pbb-iconButton pbb-expand',
                'aria-label': t(props.t, 'remote.options'),
                'aria-expanded': remoteOptionsOpen, 'aria-controls': remoteOptionsId,
                onClick: () => setRemoteOptionsOpen(!remoteOptionsOpen),
              }, h('span', { className: 'pbb-chev' }, ChevronIcon())),
            ),
            report !== null && report.remote.phase === 'login_required'
              && typeof report.remote.authURL === 'string' && report.remote.authURL.startsWith('https://')
              ? h('div', { className: 'pbb-rowAction' },
                  h('a', { className: 'pbb-action pbb-buttonPrimary', href: report.remote.authURL, target: '_blank', rel: 'noreferrer' }, t(props.t, 'remote.openAuth')))
              : null,
            report !== null && report.remote.message && (report.remote.phase === 'error' || report.remote.phase === 'unavailable')
              ? h('p', { className: 'pbb-diag pbb-diagBad', role: 'alert' }, t(props.t, 'remote.errorDetails', { message: report.remote.message }))
              : null,
          ),
          fold(remoteOptionsOpen, h('div', { className: 'pbb-channelBody', id: remoteOptionsId },
            report !== null && report.remote.phase === 'online'
              ? h('p', { className: 'pbb-diag pbb-endpoint' }, report.remote.publicURL) : null,
            h('div', { className: 'pbb-limitRow' },
              h('div', { className: 'pbb-controlText' },
                h('label', { className: 'pbb-controlTitle', htmlFor: 'deeppilot-funnel-source-limit' }, t(props.t, 'remote.limitTitle')),
                h('span', { className: 'pbb-controlDescription' }, t(props.t, 'remote.limitDescription')),
                !remoteLimitView.valid
                  ? h('p', { className: 'pbb-diag pbb-diagBad' }, t(props.t, 'remote.limitInvalid'))
                  : remoteLimitDraft.message
                    ? h('p', {
                        className: 'pbb-diag' + (remoteLimitDraft.failed ? ' pbb-diagBad' : ''),
                      }, remoteLimitDraft.message)
                    : null,
              ),
              h('div', { className: 'pbb-limitControl' },
                h('input', {
                  id: 'deeppilot-funnel-source-limit',
                  className: 'pbb-numberInput',
                  type: 'number',
                  min: 1,
                  max: REMOTE_LIMIT_RANGE.max,
                  step: 1,
                  inputMode: 'numeric',
                  value: remoteLimitDraft.draft,
                  disabled: !remoteConnectionLimitReady,
                  'aria-label': t(props.t, 'remote.limitTitle'),
                  onChange: (event: { currentTarget: { value: string } }) => dispatchRemoteLimitDraft({ type: 'edit', draft: event.currentTarget.value }),
                  onKeyDown: (event: { key: string; preventDefault: () => void }) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      applyRemoteLimit()
                    }
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'pbb-action',
                  disabled: !remoteConnectionLimitReady || !remoteLimitView.valid || remoteLimitView.unchanged,
                  onClick: applyRemoteLimit,
                }, t(props.t, 'remote.limitApply')),
              ),
            ),
            h('details', { className: 'pbb-helpDisclosure' },
              h('summary', null, h('span', { className: 'pbb-chev' }, ChevronIcon()), t(props.t, 'help.remoteTitle')),
              h('div', { className: 'pbb-helpBody' },
              h('div', { className: 'pbb-helpSection' },
                h('div', { className: 'pbb-helpHeading' }, t(props.t, 'help.recommended')),
                h('ol', { className: 'pbb-helpList' },
                  h('li', null, t(props.t, 'help.step1')),
                  h('li', null, t(props.t, 'help.step2')),
                  h('li', null, t(props.t, 'help.step3')),
                  h('li', null, t(props.t, 'help.step4')),
                ),
                h('p', { className: 'pbb-helpText' }, t(props.t, 'help.funnelHint')),
              ),
              h('div', { className: 'pbb-helpSection' },
                h('div', { className: 'pbb-helpHeading' }, t(props.t, 'help.httpsTitle')),
                h('ol', { className: 'pbb-helpList' },
                  h('li', null, t(props.t, 'help.httpsStep1')),
                  h('li', null, t(props.t, 'help.httpsStep2')),
                  h('li', null, t(props.t, 'help.httpsStep3')),
                ),
                h('p', { className: 'pbb-helpText' }, t(props.t, 'help.httpsHint')),
              ),
              h('div', { className: 'pbb-helpSection' },
                h('div', { className: 'pbb-helpHeading' }, t(props.t, 'help.allowTitle')),
                h('p', { className: 'pbb-helpText' }, t(props.t, 'help.allowBody')),
                h('code', { className: 'pbb-helpCode' }, '"nodeAttrs": [\n  {\n    "target": ["autogroup:member"],\n    "attr": ["funnel"],\n  },\n],'),
                h('p', { className: 'pbb-helpText' }, t(props.t, 'help.allowHint')),
              ),
              h('div', { className: 'pbb-helpSection' },
                h('div', { className: 'pbb-helpHeading' }, t(props.t, 'help.faqTitle')),
                h('ul', { className: 'pbb-helpList' },
                  h('li', null, t(props.t, 'help.faq1')),
                  h('li', null, t(props.t, 'help.faq2')),
                  h('li', null, t(props.t, 'help.faq3')),
                  h('li', null, t(props.t, 'help.faq4')),
                ),
              ),
              h('div', { className: 'pbb-helpSection' },
                h('div', { className: 'pbb-helpHeading' }, t(props.t, 'help.securityTitle')),
                h('ul', { className: 'pbb-helpList' },
                  h('li', null, t(props.t, 'help.security1')),
                  h('li', null, t(props.t, 'help.security2')),
                  h('li', null, t(props.t, 'help.security3')),
                  h('li', null, t(props.t, 'help.security4')),
                  h('li', null, t(props.t, 'help.security5')),
                ),
                h('p', { className: 'pbb-helpText' },
                  t(props.t, 'help.docsPrefix'),
                  h('a', { className: 'pbb-helpLink', href: 'https://tailscale.com/docs/features/tailscale-funnel', target: '_blank', rel: 'noreferrer' }, t(props.t, 'help.funnelDocs'))),
              ),
            )),
          ), 'pbb-channelFull'),
        ),
        h('div', { className: 'pbb-channel' },
          h('div', { className: 'pbb-row pbb-channelRow' },
            settingsIcon('window'),
            h('div', { className: 'pbb-controlText' },
              h('span', { className: 'pbb-controlTitle' }, t(props.t, 'files.title')),
              h('span', { className: 'pbb-controlDescription' }, t(props.t, 'files.description'))),
            h(Switch, { checked: hooks.browseEnabled, label: t(props.t, 'files.title'),
              disabled: !previewSwitchReady || props.setDeepPilotFileBrowse === undefined,
              onChange: (next: boolean) => props.setDeepPilotFileBrowse?.(next) }),
          ),
        ),
        // 本机预览开关（能力 localPreview）：与两条连接通道并列，作用于所有已配对手机。
        h('div', { className: 'pbb-channel' },
          h('div', { className: 'pbb-row pbb-channelRow' },
            settingsIcon('window'),
            h('div', { className: 'pbb-controlText' },
              h('span', { className: 'pbb-controlTitle' }, t(props.t, 'preview.title')),
              h('span', { className: 'pbb-controlDescription' }, t(props.t, 'preview.description'))),
            h(Switch, {
              checked: previewEnabled,
              label: t(props.t, 'preview.title'),
              disabled: !previewSwitchReady,
              onChange: (next: boolean) => {
                if (can('setPreview')) props.setDeepPilotPreview!(next)
              },
            }),
          ),
        ),
        // 电脑端网页开关（能力 hostWeb）：手机经预览连接打开本机 DSH 网页端，拿到所有者权限。
        // 依附本机预览：预览关闭时整条链路不通，开关置灰但保留已存的值，重新开启预览后照旧生效。
        h('div', { className: 'pbb-channel pbb-channelSub' },
          h('div', { className: 'pbb-row pbb-channelRow' },
            settingsIcon('monitor'),
            h('div', { className: 'pbb-controlText' },
              h('span', { className: 'pbb-controlTitle' }, t(props.t, 'hostWeb.title')),
              h('span', { className: 'pbb-controlDescription' }, t(props.t, 'hostWeb.description'))),
            h(Switch, {
              checked: hostWebEnabled,
              label: t(props.t, 'hostWeb.title'),
              disabled: !previewSwitchReady || !previewEnabled,
              onChange: (next: boolean) => {
                if (can('setHostWeb')) props.setDeepPilotHostWeb!(next)
              },
            }),
          ),
        ),
      ),
    ),
    h('section', { className: 'pbb-devicesSection', 'aria-label': t(props.t, 'devices.title') },
      h('div', { className: 'pbb-devicesHeader' },
        h('h3', { className: 'pbb-cardTitle' }, t(props.t, 'devices.title')),
        h('span', { className: 'pbb-deviceCount' }, t(props.t, 'devices.count', { count: visibleDevices.length })),
        h('div', { className: 'pbb-addAction' }, h(Button, {
          variant: 'outline', size: 'sm', icon: settingsIcon('plus', 16),
          disabled: panel.busy || report === null || !report.pairingReady || !can('beginPairing'),
          'aria-expanded': pairingOpen, 'aria-controls': pairingId,
          onClick: () => {
            if (pairingOpen) { hidePairingQR(); setPairingOpen(false); return }
            setPairingOpen(true)
            if (pairingTarget !== null && report?.pairingReady) showPairingQR(pairingTarget)
          },
        }, t(props.t, pairingOpen ? 'pair.close' : 'pair.add')))),
      pairingSection,
      h('div', { className: 'pbb-card pbb-devicesCard' },
        deviceMessage ? h('p', {
          className: 'pbb-diag pbb-deviceMessage' + (deviceMessage.startsWith(t(props.t, 'devices.renameFailed')) || deviceMessage.startsWith(t(props.t, 'devices.revokeFailed')) ? ' pbb-diagBad' : ''),
          role: 'status',
        }, deviceMessage) : null,
        deviceRows)),
    h('section', { className: 'pbb-card pbb-tools', 'aria-label': t(props.t, 'tools.title') },
      h('div', { className: 'pbb-toolSection pbb-toolCell' },
        h('button', {
          type: 'button',
          className: 'pbb-cardHead',
          'aria-expanded': troubleshootingOpen, 'aria-controls': troubleshootingId,
          onClick: () => setTroubleshootingOpen(!troubleshootingOpen),
        },
          settingsIcon('activity', 17),
          h('span', { className: 'pbb-cardTitle' }, t(props.t, 'troubleshooting.summary')),
          h('span', { className: 'pbb-toolMeta' + (troubleGood ? ' pbb-ok' : troubleBad && relayTestResult !== null ? ' pbb-bad' : '') }, troubleConclusion),
          h('span', { className: 'pbb-chev' }, ChevronIcon()))),
      fold(troubleshootingOpen, h('div', { className: 'pbb-cardBody pbb-toolPanel', id: troubleshootingId },
        h('div', { className: 'pbb-testGrid' },
          h('div', { className: 'pbb-testItem' },
            h('div', { className: 'pbb-controlText' },
              h('span', { className: 'pbb-testTitle' }, t(props.t, 'push.relayTitle')),
              h('span', { className: 'pbb-testDescription' }, t(props.t, 'push.relayDefault'))),
            h('button', {
              type: 'button',
              className: 'pbb-action',
              disabled: relayTestBusy,
              onClick: runRelayTest,
            }, relayTestBusy ? t(props.t, 'push.relayTesting') : t(props.t, 'push.testRelay'))),
          h('div', { className: 'pbb-testItem' },
            h('div', { className: 'pbb-controlText' },
              h('span', { className: 'pbb-testTitle' }, t(props.t, 'push.testPush')),
              h('span', { className: 'pbb-testDescription' }, t(props.t, 'push.pushDefault'))),
            h('button', {
              type: 'button',
              className: 'pbb-action',
              disabled: pushTestBusy,
              onClick: sendPushTest,
            }, pushTestBusy ? t(props.t, 'push.pushSending') : t(props.t, 'push.testPush'))),
          h('div', { className: 'pbb-testItem' },
            h('div', { className: 'pbb-controlText' },
              h('span', { className: 'pbb-testTitle' }, t(props.t, 'troubleshooting.debugTitle')),
              h('span', { className: 'pbb-testDescription' }, t(props.t, 'troubleshooting.debugDescription'))),
            h(Switch, {
              checked: debugEnabled,
              label: t(props.t, 'troubleshooting.debugTitle'),
              disabled: !debugSwitchReady,
              onChange: (next: boolean) => {
                if (can('setDebug')) props.setDeepPilotDebug!(next)
              },
            }))),
        relayTestError ? h('p', { className: 'pbb-diag pbb-diagBad', role: 'alert' }, relayTestError) : null,
        relayTestResult === null
          ? null
          : h('div', { className: 'pbb-helpBody' },
              h('div', { className: 'pbb-row' },
                h('span', { className: 'pbb-label' }, relayTestResult.url || t(props.t, 'push.relayUrlEmpty')),
                h('code', { className: 'pbb-token ' + (relayTestResult.overall === 'ok' ? 'pbb-ok' : 'pbb-bad') },
                  relayTestResult.overall === 'ok' ? t(props.t, 'push.relayOk') : t(props.t, 'push.relayBad')),
              ),
              relayTestResult.steps.map((step: any, index: number) =>
                resultRow(step.ok, t(props.t, 'push.stepRow', {
                  step: step.id === 'health' ? t(props.t, 'push.relayStep.health') : t(props.t, 'push.relayStep.enroll'),
                  latency: step.latencyMs !== undefined ? ` (${String(step.latencyMs)}ms)` : '',
                  message: step.message,
                }), String(index))),
            ),
        pushTestError ? h('p', { className: 'pbb-diag pbb-diagBad', role: 'alert' }, pushTestError) : null,
        pushTestResult === null
          ? null
          : h('div', { className: 'pbb-helpBody' },
              h('div', { className: 'pbb-row' },
                h('code', { className: 'pbb-token ' + (pushTestResult.overall === 'sent' ? 'pbb-ok' : pushTestResult.overall === 'failed' ? 'pbb-bad' : '') },
                  pushTestResult.overall === 'sent' ? t(props.t, 'push.pushSent')
                    : pushTestResult.overall === 'failed' ? t(props.t, 'push.pushFailed')
                      : pushTestResult.overall === 'no-targets' ? t(props.t, 'push.pushNoTargets') : t(props.t, 'push.pushNotEnabled'))),
              pushTestResult.message ? h('p', { className: 'pbb-diag' }, t(props.t, 'push.resultDetail', { message: pushTestResult.message })) : null,
              pushTestResult.results.map((r: any, index: number) => {
                const outcomeText = t(props.t, r.outcome === 'sent' ? 'push.outcome.sent' : r.outcome === 'invalid-token' ? 'push.outcome.invalid' : r.outcome === 'failed' ? 'push.outcome.failed' : 'push.outcome.other', { outcome: r.outcome })
                return resultRow(r.outcome === 'sent', t(props.t, 'push.deviceRow', {
                  name: r.name,
                  env: t(props.t, r.environment === 'production' ? 'push.environment.production' : r.environment === 'development' ? 'push.environment.development' : 'push.environment.other', { environment: r.environment }),
                  outcome: r.reason ? t(props.t, 'common.withDetail', { text: outcomeText, detail: r.reason }) : outcomeText,
                  reason: '',
                  token: r.tokenFingerprint ? ' token:' + r.tokenFingerprint + '…' : '',
                }), String(index))
              }),
            ),
        diagnosticsSection,
      ), 'pbb-toolFull'),
      report === null ? null : h('div', { className: 'pbb-toolSection pbb-toolCell' },
        h('button', {
          type: 'button',
          className: 'pbb-cardHead',
          'aria-expanded': systemOpen, 'aria-controls': systemId,
          onClick: () => setSystemOpen(!systemOpen),
        },
          settingsIcon('info', 17),
          h('span', { className: 'pbb-cardTitle' }, t(props.t, 'system.summary')),
          h('span', { className: 'pbb-toolMeta' + (report.updateAvailable === true ? ' pbb-ok' : '') },
            'v' + report.pluginVersion + (report.updateAvailable === true ? ' · ' + t(props.t, 'update.badge') : '')),
          h('span', { className: 'pbb-chev' }, ChevronIcon()))),
      report === null ? null : fold(systemOpen, h('div', { className: 'pbb-cardBody pbb-toolPanel', id: systemId },
        h('div', { className: 'pbb-sectionIntro' },
          h('h3', { className: 'pbb-cardTitle' }, t(props.t, 'system.title'))),
        h('div', { className: 'pbb-runtimeList' },
          h('div', { className: 'pbb-runtimeRow' },
            h('span', { className: 'pbb-label' }, 'DeepPilot'),
            h('span', { className: 'pbb-value' }, 'v' + report.pluginVersion)),
          // 内嵌 helper 自报的 Tailscale 版本：远程连接从未启动（或 helper 缺失）
          // 时 Host 不带该字段，这里显示「未获取」而不是从 go.mod 猜一个值。
          h('div', { className: 'pbb-runtimeRow' },
            h('span', { className: 'pbb-label' }, t(props.t, 'advanced.tailscaleVersion')),
            h('span', { className: 'pbb-value' },
              report.remote.tailscaleVersion ?? t(props.t, 'advanced.tailscaleVersionUnknown'))),
          h('div', { className: 'pbb-runtimeRow' },
            h('span', { className: 'pbb-label' }, t(props.t, 'panel.identity')),
            h('span', { className: 'pbb-value' }, t(props.t, report.pairingReady ? 'panel.identityReady' : 'panel.identityNotReady'))),
          advancedRows,
          report.updateAvailable === true
            ? h('a', {
                className: 'pbb-updateRow',
                href: typeof report.releaseUrl === 'string' && /^https:\/\//.test(report.releaseUrl)
                  ? report.releaseUrl
                  : 'https://github.com/Mars-Sea/dsh-deeppilot/releases',
                target: '_blank',
                rel: 'noreferrer',
              },
                h('span', null, t(props.t, 'update.badge')),
                h('span', { className: 'pbb-chev' }, ChevronIcon()))
            : null)), 'pbb-toolFull'),
    ),
    diag.length > 0 ? h('details', {
      className: 'pbb-card pbb-disclosure pbb-diagnostics',
      open: failed,
    },
      // 与其它可折叠卡同一个 SVG 箭头：收起朝右，展开转 90° 朝下。
      h('summary', null,
        h('span', { className: 'pbb-chev' }, ChevronIcon()),
        h('span', { className: 'pbb-disclosureTitle' }, t(props.t, 'diag.summary'))),
      h('div', { className: 'pbb-disclosureBody' },
        h('p', { className: 'pbb-diag' + (failed ? ' pbb-diagBad' : '') },
          t(props.t, 'diag.prefix') + diag.join(' | ')))) : null,
  )
}
