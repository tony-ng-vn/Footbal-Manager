// Browser-only: find presets by name in the page URL. Each preset is its own
// lazily loaded file, so a page without `home` or `away` loads none of them.
import { check, type Descriptor, type Format, type Teams } from './types.ts'

const files: Record<Format, Record<string, () => Promise<unknown>>> = {
  '11v11': import.meta.glob('./presets/11v11/*.json', { import: 'default' }),
  '3v3': import.meta.glob('./presets/3v3/*.json', { import: 'default' }),
}
export const plain = 'hand-written'
const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1, -'.json'.length)

export function presetNames(format: Format) {
  return [plain, ...Object.keys(files[format]).map(nameOf).sort()]
}

export async function preset(format: Format, name: string): Promise<Descriptor | undefined> {
  if (name === plain) return
  const path = Object.keys(files[format]).find(p => nameOf(p) === name)
  if (!path) throw new RangeError(`No ${format} preset "${name}". Choose one of: ${presetNames(format).join(', ')}.`)
  const d = check(await files[format][path](), format)
  if (d.name !== name) throw new RangeError(`Preset file ${name}.json names itself ${d.name}`)
  return d
}

// `home` and `away` from the URL. Undefined when both play the game's own team.
export async function choose(format: Format, query: URLSearchParams) {
  const names = [query.get('home') || plain, query.get('away') || plain] as [string, string]
  const teams = await Promise.all(names.map(name => preset(format, name))) as Teams
  if (!teams[0] && !teams[1]) return
  return { names, teams, labels: teams.map(d => d?.label ?? 'Hand-written') as [string, string] }
}
