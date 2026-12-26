import { build } from 'vite'

// Send just the response bodies. The compiler and its module graph can exit
// before Chromium starts, without writing to another checkout's dist folder.
const output = await build({ logLevel: 'error', build: { write: false } })
const files = (output[0] ?? output).output
process.send(new Map(files.map(file => [file.fileName, file.type === 'chunk' ? file.code : file.source])))
