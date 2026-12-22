const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=process.cwd(),base=path.resolve('artifacts/phase1/persistent/stop',process.argv[2]||'work')
const deps=fs.existsSync('node_modules/typescript')?path.resolve('node_modules'):'$REPO/node_modules'
const ts=require(deps+'/typescript')
const cfg=ts.readConfigFile('tsconfig.json',ts.sys.readFile)
assert(!cfg.error)
const conf=ts.parseJsonConfigFileContent(cfg.config,ts.sys,root)
assert(conf.options.noEmit)
const host=ts.createCompilerHost(conf.options),map=new Map()
for(const rel of fs.readdirSync(base,{recursive:true}))if(rel.endsWith('.ts'))map.set(path.resolve(rel),path.join(base,rel))
const redirect=p=>{
 const full=path.resolve(p)
 if(full===root+'/node_modules'||full.startsWith(root+'/node_modules/'))return deps+full.slice((root+'/node_modules').length)
 return map.get(full)??p
}
for(const name of ['readFile','fileExists','directoryExists','getDirectories','realpath','readDirectory']){
 const f=host[name]?.bind(host)
 if(f)host[name]=(p,...args)=>f(redirect(p),...args)
}
const focused=process.argv[3]==='focused'
const options=focused?{...conf.options,skipLibCheck:true}:conf.options
const program=ts.createProgram({rootNames:focused?[...map.keys()]:[...new Set([...conf.fileNames,...map.keys()])],options,host})
for(const [file,src] of map)assert.equal(program.getSourceFile(file).text,fs.readFileSync(src,'utf8'))
const diag=[...conf.errors,...ts.getPreEmitDiagnostics(program)]
console.log('TypeScript',ts.version,'roots',program.getRootFileNames().length,'overrides',map.size,'diagnostics',diag.length)
if(diag.length){console.log(ts.formatDiagnostics(diag.slice(0,20),host));process.exitCode=1}
