// Guards the LAN listener's post-quantum key exchange.
//
// `createPhoneServer` passes no `ecdhCurve` or `ciphers`, so the negotiated TLS
// 1.3 group comes from the runtime's OpenSSL defaults: OpenSSL 3.5 made
// X25519MLKEM768 the first default group, which is why `engines.node` keeps
// installs on Node 24.9 or later. Pinning a group list, or raising `minVersion`
// past the point where a classical fallback exists, changes what the phone
// negotiates without touching a route handler — which is what these two tests
// catch:
//
//   1. a default client must land on the hybrid group, and
//   2. a client that can only offer classical X25519 must still connect, because
//      iOS 17–25 and Android devices without a current Conscrypt module offer
//      nothing better, and dropping them would break pairing, not just PQ.

import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { connect } from 'node:tls'
import { loadOrCreateLanTlsIdentity } from '../src/lan-tls.ts'
import { closeServer, createPhoneServer, listen } from '../src/phone-server.ts'

const HYBRID_GROUP = 'X25519MLKEM768'
const CLASSICAL_GROUP = 'X25519'

/** `/^(\d+)\.(\d+)/` over `process.versions.openssl`, e.g. `3.5.9+quic` → [3, 5]. */
function opensslMajorMinor(): [number, number] | null {
  const match = /^(\d+)\.(\d+)/.exec(process.versions.openssl ?? '')
  if (match?.[1] === undefined || match[2] === undefined) return null
  return [Number(match[1]), Number(match[2])]
}

/** OpenSSL 3.5 is the first line whose default TLS 1.3 groups start with the hybrid one. */
function runtimeNegotiatesHybrid(): boolean {
  const version = opensslMajorMinor()
  if (version === null) return false
  const [major, minor] = version
  return major > 3 || (major === 3 && minor >= 5)
}

interface Negotiation {
  protocol: string | null
  group: string | undefined
  cipher: string | undefined
}

function negotiate(port: number, ecdhCurve?: string): Promise<Negotiation> {
  return new Promise((resolve, reject) => {
    const socket = connect({
      host: '127.0.0.1',
      port,
      // The peer certificate is the pinned LAN identity; trust is checked by
      // fingerprint in ServerTrustPolicy, not by a CA.
      rejectUnauthorized: false,
      minVersion: 'TLSv1.3',
      ...(ecdhCurve === undefined ? {} : { ecdhCurve }),
    }, () => {
      // `getEphemeralKeyInfo()` reports `{ type: 'TLSGroup', name }` for TLS 1.3
      // key shares, a shape @types/node does not model yet.
      const ephemeral = socket.getEphemeralKeyInfo() as { name?: string } | null
      resolve({
        protocol: socket.getProtocol(),
        group: ephemeral?.name,
        cipher: socket.getCipher()?.name,
      })
      socket.end()
    })
    socket.once('error', reject)
  })
}

async function withListener(run: (port: number) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), 'deeppilot-pq-tls-'))
  const identity = await loadOrCreateLanTlsIdentity(dir)
  const server = createPhoneServer({
    health(_req, res) {
      res.statusCode = 200
      res.end('{"ok":true}')
    },
    pair(_req, res) {
      res.statusCode = 405
      res.end('POST required')
    },
    upgrade(_req, socket) {
      socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n')
    },
  }, { key: identity.key, cert: identity.cert })
  try {
    await listen(server, 0, '127.0.0.1')
    const address = server.address()
    assert.ok(address && typeof address === 'object')
    await run(address.port)
  } finally {
    await closeServer(server)
    await rm(dir, { recursive: true, force: true })
  }
}

test('LAN listener negotiates the hybrid post-quantum group by default', async (t) => {
  if (!runtimeNegotiatesHybrid()) {
    t.skip(`OpenSSL ${process.versions.openssl} has no default X25519MLKEM768 group; engines.node requires Node 24.9 or later`)
    return
  }
  await withListener(async (port) => {
    const negotiation = await negotiate(port)
    assert.equal(negotiation.protocol, 'TLSv1.3')
    assert.equal(negotiation.group, HYBRID_GROUP)
    // Authenticated encryption with a 256-bit key: Grover leaves 128 bits, so
    // the symmetric half needs no migration.
    assert.equal(negotiation.cipher, 'TLS_AES_256_GCM_SHA384')
  })
})

test('LAN listener still accepts a client limited to classical X25519', async (t) => {
  if (!runtimeNegotiatesHybrid()) {
    t.skip(`OpenSSL ${process.versions.openssl} cannot offer ${HYBRID_GROUP}`)
    return
  }
  await withListener(async (port) => {
    const negotiation = await negotiate(port, CLASSICAL_GROUP)
    assert.equal(negotiation.protocol, 'TLSv1.3')
    assert.equal(negotiation.group, CLASSICAL_GROUP)
  })
})
