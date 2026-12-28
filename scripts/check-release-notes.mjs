/**
 * Validate `docs/RELEASE_NOTES-<version>.md` format before drafting or publishing
 * a GitHub Release.
 *
 * Rules enforced mechanically:
 * - Line 1 is `DeepPilot <version>` (exact title, no `#` heading or tagline).
 * - Contains `## 中文` before `## English` (no extra top-level headings).
 * - Each section has 1..7 single-line bullets starting with `- **` (no hard wraps).
 * - Both sections have the same bullet count.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const MAX_BULLETS = 7

/**
 * Return a list of format errors for one release notes document (empty = valid).
 * Exported so unit tests can verify both positive and negative cases directly.
 */
export function validateReleaseNotes(version, markdown) {
  const errors = []
  const normalized = markdown.replace(/\r\n/g, '\n')
  const lines = normalized.split('\n')
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()

  const expectedTitle = `DeepPilot ${version}`
  if (lines.length === 0 || lines[0] !== expectedTitle) {
    errors.push(`line 1 must be exact title ${JSON.stringify(expectedTitle)} (no "#" prefix or tagline), got ${JSON.stringify(lines[0] ?? '')}`)
  }

  const zhIndex = lines.indexOf('## 中文')
  const enIndex = lines.indexOf('## English')
  if (zhIndex === -1) errors.push('missing "## 中文" section heading')
  if (enIndex === -1) errors.push('missing "## English" section heading')
  if (zhIndex !== -1 && enIndex !== -1 && zhIndex >= enIndex) {
    errors.push('"## 中文" must appear before "## English"')
  }

  if (zhIndex !== -1 && enIndex !== -1 && zhIndex < enIndex) {
    const parseSection = (label, sectionLines) => {
      const bullets = []
      for (let i = 0; i < sectionLines.length; i += 1) {
        const line = sectionLines[i]
        if (line === '') continue
        if (line.startsWith('## ')) {
          errors.push(`${label}: unexpected nested heading ${JSON.stringify(line)}`)
          continue
        }
        if (line.startsWith('- ')) {
          if (!line.startsWith('- **')) {
            errors.push(`${label}: bullet must begin with bold lead-in "- **": ${JSON.stringify(line.slice(0, 48))}`)
          }
          bullets.push(line)
          continue
        }
        errors.push(`${label}: hard-wrapped or non-bullet line found (each bullet must be a single line): ${JSON.stringify(line.slice(0, 48))}`)
      }
      if (bullets.length === 0) {
        errors.push(`${label}: must contain at least 1 bullet`)
      } else if (bullets.length > MAX_BULLETS) {
        errors.push(`${label}: has ${bullets.length} bullets; keep at most ${MAX_BULLETS}`)
      }
      return bullets
    }

    const preamble = lines.slice(1, zhIndex).filter((line) => line !== '')
    if (preamble.length > 0) {
      errors.push(`unexpected content between title and "## 中文": ${JSON.stringify(preamble[0])}`)
    }

    const zhBullets = parseSection('## 中文', lines.slice(zhIndex + 1, enIndex))
    const enBullets = parseSection('## English', lines.slice(enIndex + 1))
    if (zhBullets.length !== enBullets.length) {
      errors.push(`bullet count mismatch: "## 中文" has ${zhBullets.length}, "## English" has ${enBullets.length}`)
    }
  }

  return errors
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const version = process.argv[2] ?? pkg.version
  const filePath = process.argv[3]
    ? resolve(process.argv[3])
    : join(root, 'docs', `RELEASE_NOTES-${version}.md`)

  if (!existsSync(filePath)) {
    console.error(`release notes file missing: ${filePath}`)
    process.exit(1)
  }

  const content = readFileSync(filePath, 'utf8')
  const errors = validateReleaseNotes(version, content)
  if (errors.length > 0) {
    console.error(`release notes check failed for ${filePath}:`)
    for (const err of errors) console.error(`  - ${err}`)
    process.exit(1)
  }
  console.log(`release notes verified: docs/RELEASE_NOTES-${version}.md`)
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
