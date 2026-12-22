// Typecheck a selected independent patch in place by mapping only its two
// eligible TypeScript sources. Keep just the tests shipped in that patch.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {hash} from 'node:crypto'
import assert from 'node:assert/strict'
const ts=(await import(pathToFileURL('node_modules/typescript/lib/typescript.js').href)).default
const here=s=>new URL(s,import.meta.url)
const model=process.argv[2],manifest=JSON.parse(readFileSync(here('patches.json'))).find(r=>r.model===model)
const map=new Map(['src/small-match/rules/contact.ts','src/small-match/ankle.ts'].map(f=>[resolve(f),readFileSync(here('versions/'+model+'/'+f.split('/').pop()),'utf8')]))
const config=ts.readConfigFile('tsconfig.json',ts.sys.readFile)
assert(!config.error)
const parsed=ts.parseJsonConfigFileContent(config.config,ts.sys,process.cwd())
const host=ts.createCompilerHost(parsed.options)
const read=host.readFile
const seen=new Set()
host.readFile=(f)=>{const path=resolve(f);if(!map.has(path))return read(f);seen.add(path);return map.get(path)}
const optional=['tests/finite-boot.test.ts','tests/passive-catch.test.ts'].filter(f=>!manifest.files[f]).map(f=>resolve(f))
const program=ts.createProgram(parsed.fileNames.filter(f=>!optional.includes(resolve(f))),parsed.options,host)
for(const [file,sha] of Object.entries(manifest.files)){
 const obj=program.getSourceFile(resolve(file))
 assert.equal(hash('sha256',obj.text),sha)
}
for(const [path,source]of map){assert(seen.has(path));assert.equal(program.getSourceFile(path).text,source)}
const errors=ts.getPreEmitDiagnostics(program)
if(errors.length)console.log(ts.formatDiagnostics(errors,host).slice(0,1200))
console.log(model,ts.version,program.getRootFileNames().length,errors.length,'diagnostics')
assert.equal(errors.length,0)
