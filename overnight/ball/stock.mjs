// Use only in a short-lived Node research process on the pinned checkout.
import { execFileSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const base = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
const cwd = process.env.REPO || process.cwd()
const pinned = new Map(['src/small-match/rules/contact.ts','src/small-match/ankle.ts'].map(file =>
  [pathToFileURL(resolve(cwd,file)).href, execFileSync('git',['show',base+':'+file],{cwd,encoding:'utf8'})]))
registerHooks({ load(url,ctx,next) {
  return pinned.has(url) ? {shortCircuit:true, format:'module-typescript', source:pinned.get(url)} : next(url,ctx)
} })
