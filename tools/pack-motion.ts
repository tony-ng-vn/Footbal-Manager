import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { motionChecksum, motionLayout, unpackMotion } from '../src/body/motion-data.ts'

export function packMotion(bytes: Uint8Array) {
  const { data, start, width, frames } = motionLayout(bytes)
  if (bytes.length !== start + 2 * width * frames) throw new RangeError('Invalid motion data length')
  const packed = new Uint8Array(start + 3 * width * frames)
  packed.set(bytes.subarray(0, start))
  let cursor = start
  for (let channel = 0; channel < width; channel++) {
    let previous = 0, delta = 0
    for (let f = 0; f < frames; f++) {
      const value = data.getInt16(start + 2 * (f * width + channel), true)
      const next = value - previous
      const change = (next - delta) << 16 >> 16 // signed 16-bit second difference
      if (change >= -127 && change <= 127) packed[cursor++] = change
      else {
        packed[cursor++] = -128
        packed[cursor++] = change
        packed[cursor++] = change >> 8
      }
      previous = value
      delta = next
    }
  }
  return packed.subarray(0, cursor)
}

// Keep the public files intact for dev, direct consumers and older clients.
const suffix = '.v1.bin'
export function packedMotion(names: string[]): Plugin {
  const assets: Record<string, { suffix: string, checksum: number }> = {}
  return {
    name: 'packed-motion',
    apply: 'build',
    async config({ root = '.', publicDir = 'public' }) {
      for (const name of names) {
        const input = resolve(root, publicDir || 'public', 'motion', name + '.bin')
        const checksum = motionChecksum(await readFile(input))
        assets[name] = { suffix: suffix + '?v=' + checksum, checksum }
      }
      return { define: {
        'import.meta.env.MOTION_SUFFIX': JSON.stringify(assets.actions.suffix),
        'import.meta.env.MOTION_ASSETS': JSON.stringify(assets),
      } }
    },
    async buildStart() {
      for (const name of names) {
        const path = `motion/${name}`
        const input = join(this.environment.config.publicDir, path + '.bin')
        this.addWatchFile(input)
        const raw = await readFile(input)
        const source = packMotion(raw)
        const restored = unpackMotion(source, assets[name].checksum)
        if (!raw.equals(new Uint8Array(restored))) throw new Error('Motion packing changed ' + name)
        this.emitFile({ type: 'asset', fileName: path + suffix, source })
      }
    },
    transformIndexHtml(html) {
      return html.replace('/motion/actions.bin', '/motion/actions' + assets.actions.suffix)
    }
  }
}
