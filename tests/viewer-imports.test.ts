import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import test from 'node:test'
import { build } from 'vite'
import config from '../vite.config.ts'

test('the multi-page tree shaking rule preserves viewer initialization', async () => {
  const labs = config({ command: 'build', mode: 'production' })
  const rule = labs.build?.rolldownOptions?.treeshake
  const setup = '/src/small-match/register.ts'

  // With no 3v3 entry sharing chunks, the rule should change nothing. Include
  // a new side-effect-only import alongside the real simulation dependencies.
  async function viewer(treeshake?: typeof rule) {
    const result = await build({
      configFile: false, logLevel: 'error', publicDir: false,
      build: { write: false, rolldownOptions: { input: 'eleven.html', external: /^three($|\/)/, treeshake } },
      plugins: [{
        name: 'viewer-initialization',
        resolveId(id) { if (id === setup) return id },
        load(id) { if (id === setup) return 'globalThis.viewerInitialized = true' },
        transform(code, id) {
          if (id.endsWith('/src/eleven-view/view.ts')) return `import '${setup}'\n${code}`
        },
      }],
    })
    assert('output' in result)
    const scripts = result.output.filter(file => file.type === 'chunk')
    assert(scripts.some(file => file.code.includes('viewerInitialized')))
    return scripts.map(file => hash('sha256', file.code)).sort()
  }

  assert.deepEqual(await viewer(rule), await viewer(), 'The viewer lost import-time code')
})
