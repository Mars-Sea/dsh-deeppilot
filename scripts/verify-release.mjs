/**
 * Single entrypoint for the full local release verification checklist.
 * Runs tests, typecheck, build, lib/ diff check, config schema projection,
 * release notes format check, helper smoke, Go helper tests, binary checksums,
 * and byte-reproducible helper matrix freshness.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'

function run(cmd, args, cwd = root, env = process.env) {
  console.log(`\n==> ${cmd} ${args.join(' ')} (cwd: ${cwd})`)
  const res = spawnSync(cmd, args, { cwd, env, stdio: 'inherit' })
  if (res.status !== 0) {
    process.exit(res.status ?? 1)
  }
}

const cleanGoEnv = { ...process.env }
delete cleanGoEnv.GOROOT

run(npmCmd, ['test'])
run(npmCmd, ['run', 'typecheck'])
run(npmCmd, ['run', 'build'])
run('git', ['diff', '--exit-code', '--', 'lib'])
run(npmCmd, ['run', 'check:config-schema'])
run(npmCmd, ['run', 'check:docs'])
run(npmCmd, ['run', 'check:release-notes'])
run(npmCmd, ['run', 'smoke:helper'])
run('go', ['test', './...'], join(root, 'helper'), cleanGoEnv)
run('shasum', ['-a', '256', '-c', 'SHA256SUMS'], join(root, 'bin'))
run('sh', ['scripts/build-all-helpers.sh'], root, cleanGoEnv)

const binStatus = execFileSync('git', ['status', '--porcelain', '--', 'bin'], {
  cwd: root,
  encoding: 'utf8',
}).trim()
if (binStatus.length > 0) {
  console.error('bin/ does not match current helper/ sources:\n' + binStatus)
  process.exit(1)
}

console.log('\nAll release verification checks passed.')
