from pathlib import Path
d=Path(__file__).parent
s=(d/'ceiling.mjs').read_text()
s=s[:s.index('for(const style')] + """for(const style of ['two','third'])for(const ratio of [1.5,2,2.5])for(const speed of [2,4,6,8])for(const gapMM of [12,22,30,45,60]){
  const b=ball(v(-ratio*speed))
  b.position.z=.005
""" + s[s.index('  const feet='):]
s=s.replace('{style,speed,gapMM','{style,speed,gapMM,ratio').replace("['centred','moving','third']","['two','third']")
(d/'pressure.mjs').write_text(s)
(d/'pressure').write_text((d/'ceiling').read_text().replace('ceiling','pressure'))
