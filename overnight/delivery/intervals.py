"""Write a static interval chart with the frozen estimates. No browser or network."""
from pathlib import Path
import json
p=Path(__file__).resolve().parent
panels=json.loads((p/'confirmation-result.json').read_text())['panels']
sections=[
 ('loss','Immediate turnovers','Percentage points, lower is better',-26,20,[-25,-15,-5,5,15],5,'Upper limit must stay at or below +5.'),
 ('metres','Completed pass progress','Metres per minute, higher is better',-15,15,[-12,-6,0,6,12],0,'Lower limit must be above zero.')
]
lines=['''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Change from adding the forecast</title>
<style>
*{box-sizing:border-box}body{margin:0;color:var(--foreground,CanvasText);font:13px/1.42 var(--font-sans,system-ui);font-variant-numeric:tabular-nums}
section+section{border-top:1px solid var(--border,#aaa);padding-top:14px;margin-top:14px}
h2{font:inherit;font-weight:640;font-size:15px;margin:0 0 2px}
p{margin:0;color:var(--muted-foreground,GrayText);font-size:12px}
.grid{display:grid;grid-template-columns:130px 1fr 148px;gap:10px;align-items:center}
.scale{height:22px;margin-top:4px;color:var(--muted-foreground,GrayText);font-size:11px}
.axis,.rail{position:relative;height:100%}
.tick{position:absolute;transform:translateX(-50%);bottom:2px}
.case{height:31px}
.hint{text-align:right}
.range,.limit,.zero,.dot{display:block;position:absolute}
.limit{border-left:1.5px dashed var(--foreground,CanvasText);height:100%;opacity:.72}
.zero{border-left:1px solid var(--border,#aaa);height:100%}
.rail{color:var(--chart-1,#2766be)}
.shared .rail{color:var(--chart-2,#057e68)}
.range{height:3px;top:calc(50% - 1.5px);background:currentColor;border-radius:4px}
.range:before,.range:after{content:'';height:9px;width:1.5px;position:absolute;background:currentColor;top:-3px}
.range:after{right:0}
.dot{width:9px;height:9px;border-radius:50%;background:currentColor;top:50%;transform:translate(-50%,-50%);box-shadow:0 0 0 1.5px var(--background,Canvas)}
.value{text-align:right;white-space:nowrap;font-size:12px}
.value b{font-weight:640}
.value span,.name span{color:var(--muted-foreground,GrayText)}
.note{margin-top:10px;font-size:12px}
@media(max-width:520px){.grid{grid-template-columns:64px 1fr 91px;gap:7px}.case{height:40px}.name span,.value span{display:block}.name,.value,.name span{font-size:11px}.scale{font-size:10px}.value span{font-size:10px}}
</style>
</head>
<body>
<main>
''']
for metric,title,unit,lo,hi,ticks,gate,label in sections:
    def pct(n):
        return f"{100*(n-lo)/(hi-lo):.4f}%"
    lines.append(f'<section><h2>{title}</h2>\n<p>{unit}</p>\n<p>{label}</p>')
    marks=''.join(f'<span class="tick" style="left:{pct(i)}">{i}</span>' for i in ticks)
    lines.append(f'<div class="grid scale"><div>Opponent</div><div class="axis">{marks}</div><div class="hint">Change [95% CI]</div></div>')
    for opponent,plan in [('low','Low press'),('equal','Equal plan')]:
        for contrast,ground in [('forecast-reference','Original'),('both-turf','Shared')]:
            v=panels[opponent]['0']['primary']['contrasts'][contrast][metric]
            a,b=v['ci']
            point=v['delta']
            assert lo<=a<=point<=b<=hi
            zero=f'<i class="zero" style="left:{pct(0)}"></i>' if gate else ''
            lines.append(f'''<div class="grid case {ground.lower()}">
<div class="name">{plan} <span>{ground.lower()}</span></div>
<div class="rail" aria-hidden="true">{zero}
<i class="limit" style="left:{pct(gate)}"></i>
<i class="range" style="left:{pct(a)};right:{100*(hi-b)/(hi-lo):.4f}%"></i>
<i class="dot" style="left:{pct(point)}"></i>
</div>
<div class="value"><b>{point:+.1f}</b> <span>[{a:+.1f}, {b:+.1f}]</span></div>
</div>''')
    lines.append('</section>')
lines.append('''<p class="note">The change is for the home team when adding the forecast on original or shared turf.
The bars show approximate 95% paired intervals over 16 starts.
Dashed lines mark the decision limits.</p>
</main>
</body>
</html>''')
(p/'intervals.html').write_text('\n'.join(lines)+'\n',encoding='ascii')
