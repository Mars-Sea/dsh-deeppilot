import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import semver from 'semver'

const packageJson = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8'),
) as {
  engines?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
  devDependencies?: Record<string, string>
}

const DSH_BUILD_VERSION = '0.4.1-alpha.1'
const DSH_RANGE = '>=0.4.0-alpha.1 <0.4.1-0 || >=0.4.1-alpha.1 <0.4.2-0'
const DSH_ADMITTED = [
  '0.4.0-alpha.1',
  '0.4.0-alpha.2',
  '0.4.0-alpha.3',
  '0.4.0-rc.1',
  '0.4.0-rc.2',
  '0.4.0',
  '0.4.1-alpha.1',
  '0.4.1',
]
const DSH_REFUSED = [
  '0.2.2-rc.1',
  '0.2.2',
  '0.2.3',
  '0.2.4-alpha.1',
  '0.3.0-0',
  '0.3.0-alpha.1',
  '0.3.0-alpha.4',
  '0.3.0-rc.1',
  '0.3.0-rc.2',
  '0.3.0-rc.4',
  '0.3.0',
  '0.3.1-alpha.1',
  '0.3.1',
  '0.4.0-0',
  '0.4.0-alpha.0',
  '0.4.2-alpha.1',
  '0.5.0-rc.1',
  '1.0.0',
]
const DSH_PEERS = [
  '@deepseek-ai/dsh',
  '@deepseek-ai/dsh-api-gateway',
  '@deepseek-ai/dsh-api-remotes',
  '@deepseek-ai/dsh-client-connection',
  '@deepseek-ai/dsh-client-locale',
  '@deepseek-ai/dsh-client-ui-settings',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-settings',
  '@deepseek-ai/dsh-typert-protocol',
  '@deepseek-ai/dsh-typert-registry',
]
const HOST_RUNTIME_PEERS = [
  '@deepseek-ai/cordis',
  ...DSH_PEERS,
  '@deepseek-ai/schemastery',
  'react',
]

test('DSH peers declare the same supported versions as the engine', () => {
  for (const name of DSH_PEERS) {
    assert.equal(packageJson.peerDependencies?.[name], DSH_RANGE, name)
  }
  for (const name of HOST_RUNTIME_PEERS) {
    assert.equal(packageJson.peerDependenciesMeta?.[name]?.optional, true, `${name} optional peer`)
  }
})

test('the published range admits only the audited 0.4.0 and 0.4.1 lines', () => {
  for (const range of [packageJson.engines?.dsh, packageJson.peerDependencies?.['@deepseek-ai/dsh']]) {
    assert.equal(range, DSH_RANGE)
    for (const version of DSH_ADMITTED) {
      assert.equal(semver.satisfies(version, range), true, `npm peer check: ${version}`)
      assert.equal(semver.satisfies(version, range, { includePrerelease: true }), true, `DSH Host check: ${version}`)
    }
    for (const version of DSH_REFUSED) {
      assert.equal(semver.satisfies(version, range, { includePrerelease: true }), false, version)
    }
  }
})

test('the declared Node floor keeps TLS 1.3 hybrid post-quantum key exchange', () => {
  // OpenSSL 3.5 made X25519MLKEM768 the first default TLS 1.3 group, and Node
  // ships that OpenSSL from 22.20 and 24.5 on. The floor is below every Node
  // runtime the supported DSH 0.4.0 and 0.4.1 lines load on, so no supported host falls
  // back to classical key exchange without saying so.
  // tests/tls-post-quantum.test.ts asserts the negotiation itself.
  const floor = '>=24.9.0'
  assert.equal(packageJson.engines?.node, floor)
  assert.equal(semver.satisfies(process.version, floor), true, `test runtime ${process.version}`)
})

test('vendor peer ranges only admit the supported 0.4.x runtime libraries', () => {
  for (const [name, version, priors, older] of [
    ['@deepseek-ai/cordis', '4.3.1-alpha.1', ['4.3.0', '4.2.2-alpha.3'], '4.2.0'],
    ['@deepseek-ai/schemastery', '3.21.1-alpha.1', ['3.21.0', '3.20.2-alpha.3'], '3.20.0'],
  ] as const) {
    assert.equal(packageJson.devDependencies?.[name], version)
    const range = packageJson.peerDependencies?.[name]
    assert.ok(range, name)
    assert.equal(semver.satisfies(version, range), true, name)
    for (const prior of priors) assert.equal(semver.satisfies(prior, range), true, `${name} prior ${prior}`)
    assert.equal(semver.satisfies(older, range), false, name)
  }
})

test('typechecked DSH packages are pinned to the audited 0.4.1 alpha release', () => {
  for (const name of [
    '@deepseek-ai/dsh-api-gateway',
    '@deepseek-ai/dsh-client-connection',
    '@deepseek-ai/dsh-settings',
    '@deepseek-ai/dsh-client-ui-primitives',
    '@deepseek-ai/dsh-typert-protocol',
    '@deepseek-ai/dsh-typert-registry',
  ]) {
    const range = packageJson.devDependencies?.[name]
    assert.ok(range, `${name} devDependency present`)
    assert.equal(range, DSH_BUILD_VERSION, name)
  }
})

test('public compatibility docs stay aligned with the supported DSH version and range', async () => {
  for (const doc of ['README.md', 'README.zh-CN.md', 'COMPATIBILITY.md']) {
    const text = await readFile(new URL(`../${doc}`, import.meta.url), 'utf8')
    assert.ok(
      text.includes(DSH_BUILD_VERSION),
      `${doc} must reference current DSH build baseline ${DSH_BUILD_VERSION}`,
    )
  }
  const compat = await readFile(new URL('../COMPATIBILITY.md', import.meta.url), 'utf8')
  assert.ok(
    compat.includes(DSH_RANGE),
    `COMPATIBILITY.md must declare current engines.dsh range ${DSH_RANGE}`,
  )
})
