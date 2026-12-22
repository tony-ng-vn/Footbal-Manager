const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict')
const ts=require(path.resolve('node_modules/typescript'))
const cfg=ts.readConfigFile('tsconfig.json',ts.sys.readFile)
assert(!cfg.error)
const conf=ts.parseJsonConfigFileContent(cfg.config,ts.sys,process.cwd())
assert(conf.options.noEmit)
const host=ts.createCompilerHost(conf.options)
const src='src/small-match/rules/contact.ts',test='tests/support-reentry.test.ts'
const overrides=new Map([src,test].map(p=>[path.resolve(p),path.resolve('artifacts/phase1/compression/caller',p)]))
for(const key of ['readFile','fileExists']){
 const next=host[key].bind(host)
 host[key]=(f,...args)=>next(overrides.get(path.resolve(f))??f,...args)
}
const program=ts.createProgram({rootNames:[...conf.fileNames,path.resolve(test)],options:conf.options,host})
for(const [f,s] of overrides)assert.equal(program.getSourceFile(f).text,fs.readFileSync(s,'utf8'))
const diagnostics=[...conf.errors,...ts.getPreEmitDiagnostics(program)]
console.log(ts.formatDiagnostics(diagnostics,host))
console.log('TypeScript',ts.version,'roots',program.getRootFileNames().length,'scratch overrides',overrides.size,'diagnostics',diagnostics.length)
assert.equal(diagnostics.length,0)
