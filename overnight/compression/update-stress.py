from pathlib import Path
p=Path(__file__).with_name("stress.mjs")
s=p.with_name("stress-r5.mjs").read_text().replace("source.includes('const tolerance = solve()')","source.includes('  solve()\\n  // A loaded')").replace("source.replace('const tolerance = solve()',`const tolerance = solve()", "source.replace('  solve()\\n  // A loaded',`  solve()").replace('globalThis.stage(v,w,boots,tolerance)`','globalThis.stage(v,w,boots)\n  // A loaded`')
s=s.replace("    const coeff=fixed?0:x.loads.some(h=>!h.strike&&!h.wall&&h.Jn>1e-9)?.31:.65", """    const normal=x.loads.filter(h=>!h.wall).reduce((s,c)=>s+Math.max(0,c.Jn),0)
    const returned=x.loads.filter(h=>!h.wall).reduce((s,c)=>s+Math.max(0,c.Jn)*material(c.strike).e,0)
    const coeff=fixed||normal===0?0:returned/normal""")
s=s.replace('const {coupled}=await direct()', 'const {coupled}=await direct()')
s=s.replace('const extra=recording?', "if(model!=='stock') assert(recording,'Missing compression tap')\nconst extra=recording?")
p.write_text(s)
