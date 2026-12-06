// Guards the LAN listener's post-quantum key exchange.
//
// `createPhoneServer` passes no `ecdhCurve` or `ciphers`, so the negotiated TLS
// 1.3 group comes from the runtime's OpenSSL defaults: OpenSSL 3.5 made
// X25519MLKEM768 the first default group, which is why `engines.node` keeps
// installs on Node 24.9 or later. Pinning a group list, or raising `minVersion`
// past the point where a classical fallback exists, changes what the phone
// negotiates without touching a route handler — which is what these tests
// catch:
//
//   1. a client that offers nothing but the hybrid group completes the
//      handshake, so the listener itself can do hybrid, and
//   2. a client that can only offer classical X25519 still connects, because
//      iOS 17–25 and Android devices without a current Conscrypt module offer
//      nothing better, and dropping them would break pairing, not just PQ.
//
// The client trusts the generated leaf directly, so the handshake also checks
// the identity the pairing QR pins instead of disabling verification.

import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { connect } from 'node:tls'
import { LAN_TLS_COMMON_NAME, loadOrCreateLanTlsIdentity } from '../src/lan-tls.ts'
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

/**
 * Connect to the listener trusting exactly `ca`, the self-signed leaf that the
 * pairing QR pins. `ecdhCurve` restricts the client's group list, so omitting it
 * offers the runtime's defaults and naming the hybrid group offers nothing else.
 */
function negotiate(port: number, ca: string, ecdhCurve?: string): Promise<Negotiation> {
  return new Promise((resolve, reject) => {
    const socket = connect({
      host: '127.0.0.1',
      port,
      ca,
      // The leaf carries `CN=dsh-deeppilot` and `SAN dns:dsh-deeppilot`; the
      // connection targets a loopback address, so check that identity instead.
      servername: LAN_TLS_COMMON_NAME,
      minVersion: 'TLSv1.3',
      ...(ecdhCurve === undefined ? {} : { ecdhCurve }),
    }, () => {
      // `getEphemeralKeyInfo()` reports `{ type: 'TLSGroup', name }` for TLS 1.3
      // key shares, a shape later Node 24 patches expose; earlier patches on the
      // declared floor return nothing, which is why the assertions below treat
      // the name as optional evidence and the pinned-client handshake as proof.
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

async function withListener(run: (port: number, ca: string) => Promise<void>): Promise<void> {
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
    await run(address.port, identity.cert)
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
  await withListener(async (port, ca) => {
    // Hard proof that the listener can do hybrid: a client offering only the
    // hybrid group fails the handshake against a classical-only group list.
    const hybridOnly = await negotiate(port, ca, HYBRID_GROUP)
    assert.equal(hybridOnly.protocol, 'TLSv1.3')

    // A default client offers both, so the reported group is what the listener
    // picked. Runtimes below the shape that reports it still pass on the check
    // above rather than failing on a missing accessor.
    const byDefault = await negotiate(port, ca)
    assert.equal(byDefault.protocol, 'TLSv1.3')
    if (byDefault.group !== undefined) assert.equal(byDefault.group, HYBRID_GROUP)
    // AEAD with a 256-bit key either way: Grover leaves 128 bits, so the
    // symmetric half needs no migration. Which of the two suites wins depends
    // on the platform's AES acceleration, so accept both.
    assert.match(byDefault.cipher ?? '', /^TLS_(AES_256_GCM|CHACHA20_POLY1305)/)
  })
})

test('LAN listener still accepts a client limited to classical X25519', async () => {
  await withListener(async (port, ca) => {
    const negotiation = await negotiate(port, ca, CLASSICAL_GROUP)
    assert.equal(negotiation.protocol, 'TLSv1.3')
    if (negotiation.group !== undefined) assert.equal(negotiation.group, CLASSICAL_GROUP)
  })
})
