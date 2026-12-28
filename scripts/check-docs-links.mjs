/**
 * Verify that relative Markdown links in live tracked documentation resolve to
 * existing files in the repository. Excludes `docs/archive/**` (historical) and
 * `docs/adr/**` (local-only gitignored notes).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const LINK_RE = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g

/** Return a list of broken relative link descriptions (empty = all valid). */
export function checkDocsLinks(root) {
  const tracked = execFileSync(
    'git',
    ['ls-files', '-z', '*.md', 'docs/*.md', 'scripts/**/*.md', 'tests/**/*.md'],
    { cwd: root, encoding: 'utf8' },
  )
    .split('\0')
    .filter(Boolean)
    .filter((rel) => !rel.startsWith('docs/archive/') && !rel.startsWith('docs/adr/'))

  const broken = []
  for (const rel of tracked) {
    const abs = join(root, rel)
    if (!existsSync(abs)) continue
    const raw = readFileSync(abs, 'utf8')
    // Strip fenced code blocks so example markdown inside ``` doesn't false-positive.
    const lines = raw.split('\n')
    let inFence = false
    lines.forEach((line, idx) => {
      if (/^\s*```/.test(line)) {
        inFence = !inFence
        return
      }
      if (inFence) return
      // Strip inline code spans so `[text](example)` inside backticks is ignored.
      const cleaned = line.replace(/`[^`]*`/g, '')
      for (const match of cleaned.matchAll(LINK_RE)) {
        const rawTarget = match[1] ?? ''
        if (
          rawTarget === ''
          || rawTarget.startsWith('#')
          || /^[a-z][a-z0-9+.-]*:/i.test(rawTarget)
          || rawTarget.startsWith('//')
        ) {
          continue
        }
        const pathPart = decodeURIComponent(rawTarget.split('#')[0] ?? '').split('?')[0] ?? ''
        if (pathPart === '') continue
        // Local gitignored ADR pointers are allowed.
        if (pathPart.includes('docs/adr/') || pathPart.startsWith('adr/')) continue
        const targetAbs = resolve(dirname(abs), pathPart)
        if (!existsSync(targetAbs)) {
          broken.push(`${rel}:${idx + 1}: broken link "${rawTarget}"`)
        }
      }
    })
  }
  return broken
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const broken = checkDocsLinks(root)
  if (broken.length > 0) {
    console.error('Broken relative links in live docs:\n' + broken.map((b) => '  - ' + b).join('\n'))
    process.exit(1)
  }
  console.log('live docs relative links verified')
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
