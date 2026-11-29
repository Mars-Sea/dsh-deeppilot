import type { Plugin } from 'esbuild'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 用固定版本发布包中的组件源码和 CSS 构建独立验收夹具。
 * DSH 的浏览器 bundle 依赖宿主模块表，生产构建仍由 DSH 加载。
 */
export const settingsHostUi: Plugin = {
  name: 'settings-official-host-ui',
  setup(build) {
    build.onResolve({ filter: /^@deepseek-ai\/dsh-client-ui-primitives$/ }, () => ({
      path: 'official-controls', namespace: 'settings-host-ui',
    }))
    build.onLoad({ filter: /^official-controls$/, namespace: 'settings-host-ui' }, () => {
      const root = dirname(fileURLToPath(import.meta.resolve('@deepseek-ai/dsh-client-ui-primitives/package.json')))
      // DSH 0.2.3-alpha.3+ 改为动态插件包后源码迁入 src/client/；旧版本仍在 src/。
      const clientSrc = join(root, 'src', 'client')
      const resolveDir = existsSync(join(clientSrc, 'Button.tsx')) ? clientSrc : join(root, 'src')
      return {
        contents: ['Switch', 'Button'].map(name => `export { ${name} } from './${name}.tsx'`).join('\n'),
        loader: 'js',
        resolveDir,
      }
    })
  },
}
