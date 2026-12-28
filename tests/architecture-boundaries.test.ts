/**
 * Structural architecture, logging redaction, and release-notes guards.
 *
 * These checks replace prose rules that used to live in AGENTS.md / SKILL.md:
 * - Server modules route all stdout/stderr logs through `src/diagnostics.ts`.
 * - Phone-wire and bridge modules stay behind `ApiProxyLike` (no direct DSH
 *   package or `dsh-api-proxy` imports).
 * - Sensitive secrets and message bodies never appear in logs, even with
 *   `diagnostics.debug` enabled.
 * - Release notes follow the single-line bilingual structure enforced at release.
 */

import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { BridgeConnection } from '../src/connection.ts'
import { DiagnosticsStore, formatLogLine, redactLogMessage } from '../src/diagnostics.ts'
import { HostBridge, type ApiProxyLike } from '../src/host-bridge.ts'
import { PairingCodeManager } from '../src/device-auth.ts'
import { DeviceStore } from '../src/token.ts'
import { authenticateTestSocket, createTestIdentity, registerTestIdentity } from './auth-fixture.ts'
import { validateReleaseNotes } from '../scripts/check-release-notes.mjs'

const SRC_DIR = fileURLToPath(new URL('../src', import.meta.url))

/** Strip line and block comments so comment examples do not trigger source scans. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

// ---------- 1. Centralized server logging ----------

test('server modules route all logs through src/diagnostics.ts (no raw console.*)', async () => {
  const entries = await readdir(SRC_DIR, { withFileTypes: true })
  const violations: string[] = []
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.ts')) continue
    if (entry.name === 'diagnostics.ts') continue
    const raw = await readFile(join(SRC_DIR, entry.name), 'utf8')
    const stripped = stripComments(raw)
    const lines = stripped.split('\n')
    lines.forEach((line, idx) => {
      if (/\bconsole\.(log|warn|error|info|debug)\s*\(/.test(line)) {
        violations.push(`src/${entry.name}:${idx + 1}: ${line.trim()}`)
      }
    })
  }
  assert.deepEqual(
    violations,
    [],
    `Route server logs through emitLog/createLogger in src/diagnostics.ts instead of raw console.*:\n${violations.join('\n')}`,
  )
})

// ---------- 2. ApiProxyLike import boundary ----------

test('phone wire and bridge modules stay behind ApiProxyLike (no direct DSH imports)', async () => {
  const entries = await readdir(SRC_DIR, { withFileTypes: true })
  const targets = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => entry.name)
    .filter((name) =>
      name === 'protocol.ts'
      || name === 'host-bridge.ts'
      || name.startsWith('wire-')
      || name.startsWith('connection'),
    )
  assert.ok(targets.length >= 10, 'expected to scan protocol, wire-*, connection*, and host-bridge modules')

  const violations: string[] = []
  const importPattern = /(?:import|export)\s+(?:type\s+)?[\s\S]*?\bfrom\s+['"]([^'"]+)['"]/g
  for (const name of targets) {
    const raw = stripComments(await readFile(join(SRC_DIR, name), 'utf8'))
    for (const match of raw.matchAll(importPattern)) {
      const specifier = match[1] ?? ''
      if (
        specifier.startsWith('@deepseek-ai/dsh')
        || specifier === './dsh-api-proxy.ts'
        || specifier === './dsh-api-proxy'
      ) {
        violations.push(`src/${name} imports ${specifier}`)
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Keep DSH host controller imports behind ApiProxyLike (src/dsh-api-proxy.ts):\n${violations.join('\n')}`,
  )
})

// ---------- 3. Log redaction & debug-mode canary non-leak ----------

test('formatLogLine and DiagnosticsStore redact credentials while keeping fingerprints and audit hashes', () => {
  const apnsHex = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90'
  const bearer = 'relay_bearer_secret_XYZ987654'
  const queryToken = 'host_web_secret_QWE123'
  const pairingCode = 'PAIR-CANARY-9988'
  const tlsFingerprint = 'sha256:AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdE'
  const auditHash = 'a1b2c3d4e5f6'

  const sample = [
    `Authorization: Bearer ${bearer}`,
    `https://127.0.0.1:3100/?token=${queryToken}`,
    `apns=${apnsHex}`,
    `pairingCode=${pairingCode}`,
    `fingerprint=${tlsFingerprint}`,
    `src=${auditHash}`,
  ].join(' ')

  const formatted = formatLogLine('warn', sample, Date.parse('2026-12-24T00:00:00.000Z'))
  for (const secret of [apnsHex, bearer, queryToken, pairingCode]) {
    assert.equal(formatted.includes(secret), false, `log line must redact ${secret}`)
  }
  assert.ok(formatted.includes(tlsFingerprint), 'TLS SPKI fingerprint must remain readable')
  assert.ok(formatted.includes(`src=${auditHash}`), '12-char audit hash must remain readable')

  const lines: string[] = []
  const store = new DiagnosticsStore({ write: (line) => lines.push(line) })
  const event = store.record('connection-error', 'relay-auth', {
    detail: `Authorization: Bearer ${bearer} ?token=${queryToken}`,
  })
  assert.equal(event.detail?.includes(bearer), false)
  assert.equal(event.detail?.includes(queryToken), false)
  assert.equal(lines.join('\n').includes(bearer), false)
  assert.equal(redactLogMessage('-----BEGIN PRIVATE KEY-----\nSECRET\n-----END PRIVATE KEY-----').includes('SECRET'), false)
})

class CanaryFakeSocket {
  static OPEN = 1
  OPEN = 1
  readyState = 1
  bufferedAmount = 0
  sent: unknown[] = []
  private handlers = new Map<string, (arg?: unknown) => void>()

  on(event: string, handler: (arg?: unknown) => void): void {
    this.handlers.set(event, handler)
  }

  send(data: string | Buffer): void {
    if (typeof data === 'string') this.sent.push(JSON.parse(data))
  }

  close(): void {
    this.readyState = 3
    this.handlers.get('close')?.(1000)
  }

  terminate(): void {
    this.readyState = 3
    this.handlers.get('close')?.(1006)
  }

  receive(payload: unknown): void {
    this.handlers.get('message')?.(Buffer.from(JSON.stringify(payload)))
  }
}

test('BridgeConnection with diagnostics.debug=true never logs message bodies, reminders, APNs tokens, or pairing codes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'deeppilot-canary-'))
  const captured: string[] = []
  const originalLog = console.log
  console.log = (...args: unknown[]) => {
    captured.push(args.map(String).join(' '))
  }
  try {
    const devices = await DeviceStore.load(join(dir, 'devices-v2.json'))
    const identity = createTestIdentity()
    registerTestIdentity(devices, identity)

    const pairing = new PairingCodeManager()
    const grant = pairing.issue(Date.now())

    const bodyCanary = 'CANARY_MESSAGE_BODY_DO_NOT_LOG_49102'
    const reminderCanary = 'CANARY_SCHEDULE_PROMPT_DO_NOT_LOG_88317'
    const apnsCanary = 'f0e1d2c3b4a5968778695a4b3c2d1e0ff0e1d2c3b4a5968778695a4b3c2d1e0f'
    const enrollCanary = 'CANARY_ENROLL_KEY_77219'

    const proxy: ApiProxyLike = {
      sessions: {
        list: async () => ({ result: { ok: true, value: { items: [] } } }),
        history: async () => ({ result: { ok: true, value: { events: [], hasMore: false } } }),
        prompt: async () => ({ result: { ok: true, value: { accepted: true } } }),
        create: async () => ({ result: { ok: true, value: { sessionId: 's-1' } } }),
        attachment: async () => ({ result: { ok: true, value: { attachment: { mediaType: 'text/plain' }, data: '' } } }),
        projections: async () => ({ result: { ok: true, value: null } }),
      },
      schedule: {
        list: async () => ({ result: { ok: true, value: { tasks: [], shown: 0, total: 0, limit: 100, offset: 0 } } }),
        view: async () => ({ result: { ok: true, value: { kind: 'not-found', id: 't-1' } } }),
        create: async () => ({
          result: {
            ok: true,
            value: {
              id: 't-1',
              title: 'canary-task',
              prompt: reminderCanary,
              target: { kind: 'session', sessionId: 's-1' },
              timing: { kind: 'at', at: new Date(Date.now() + 60_000).toISOString() },
              status: 'active',
              scheduledAt: new Date(Date.now() + 60_000).toISOString(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          },
        }),
        edit: async () => ({ result: { ok: true, value: { kind: 'not-found', id: 't-1' } } }),
        run: async () => ({ result: { ok: true, value: { kind: 'not-found', id: 't-1' } } }),
        history: async () => ({ result: { ok: true, value: { id: 't-1', records: [], earlierRecordsUnavailable: false, retention: { days: 0, records: 0 } } } }),
        limits: async () => ({ result: { ok: true, value: { newSessionIntervalSeconds: 60 } } }),
        deleteEnded: async () => ({ result: { ok: true, value: { deleted: 0 } } }),
      },
      respond: async () => ({ accepted: true }),
      events: {
        mux: async function* () { await new Promise(() => {}) },
        host: async function* () { await new Promise(() => {}) },
      },
    }

    const bridge = new HostBridge(proxy)
    const ws = new CanaryFakeSocket()
    const conn = new BridgeConnection(ws as never, {
      bridge,
      devices,
      serverVersion: '0.0.0-test',
      audience: 'deeppilot:canary-aud',
      debug: true,
      log: (message) => captured.push(formatLogLine('info', message)),
      onPushEnrollKey: () => {},
    })

    authenticateTestSocket(ws, identity)
    ws.receive({
      v: 2,
      type: 'c2s.session.prompt',
      id: 'p-1',
      ts: Date.now(),
      payload: { sessionId: 's-1', text: bodyCanary, clientSendId: 'cs-1' },
    })
    ws.receive({
      v: 2,
      type: 'c2s.push.register',
      id: 'r-1',
      ts: Date.now(),
      payload: { token: apnsCanary, environment: 'sandbox', enrollKey: enrollCanary },
    })
    ws.receive({
      v: 2,
      type: 'c2s.schedule.create',
      id: 'sc-1',
      ts: Date.now(),
      payload: {
        sessionId: 's-1',
        name: 'canary-task',
        prompt: reminderCanary,
        schedule: { kind: 'once', at: Date.now() + 60_000 },
      },
    })
    ws.receive({
      v: 2,
      type: 'c2s.session.open',
      id: 'o-1',
      ts: Date.now(),
      payload: { sessionId: 's-1' },
    })
    await new Promise((resolve) => setTimeout(resolve, 20))
    // Trigger outbound debug frame log carrying canary text in payload.
    conn.push('s2c.session.event', {
      sessionId: 's-1',
      event: { seq: 1, kind: 'assistant.message', text: bodyCanary },
    }, 1)
    await new Promise((resolve) => setTimeout(resolve, 40))

    const allLogs = captured.join('\n')
    assert.ok(allLogs.includes('push s2c.session.event'), 'debug mode should emit diagnostic frame logs')
    for (const canary of [bodyCanary, reminderCanary, apnsCanary, enrollCanary, grant.code]) {
      assert.equal(allLogs.includes(canary), false, `logs leaked sensitive value: ${canary}`)
    }
    ws.close()
    await new Promise((resolve) => setTimeout(resolve, 40))
  } finally {
    console.log = originalLog
    await rm(dir, { recursive: true, force: true })
  }
})

// ---------- 4. Release notes format validator ----------

test('check-release-notes validates current release notes and rejects malformed drafts', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }
  const current = await readFile(new URL(`../docs/RELEASE_NOTES-${pkg.version}.md`, import.meta.url), 'utf8')
  assert.deepEqual(validateReleaseNotes(pkg.version, current), [], 'current release notes must pass')

  // Bad title with `#` prefix and tagline
  assert.ok(
    validateReleaseNotes('1.2.3', '# DeepPilot 1.2.3 — tagline\n\n## 中文\n\n- **改动**：说明。\n\n## English\n\n- **Change:** detail.\n').length > 0,
    'must reject title with "#" prefix or tagline',
  )
  // English before Chinese
  assert.ok(
    validateReleaseNotes('1.2.3', 'DeepPilot 1.2.3\n\n## English\n\n- **Change:** detail.\n\n## 中文\n\n- **改动**：说明。\n').length > 0,
    'must reject English before Chinese',
  )
  // Hard-wrapped bullet
  assert.ok(
    validateReleaseNotes('1.2.3', 'DeepPilot 1.2.3\n\n## 中文\n\n- **改动**：第一行\n  第二行。\n\n## English\n\n- **Change:** detail.\n').length > 0,
    'must reject hard-wrapped bullet',
  )
  // Mismatched bullet counts
  assert.ok(
    validateReleaseNotes('1.2.3', 'DeepPilot 1.2.3\n\n## 中文\n\n- **改动一**：说明。\n- **改动二**：说明。\n\n## English\n\n- **Change:** detail.\n').length > 0,
    'must reject mismatched ZH/EN bullet counts',
  )
})
