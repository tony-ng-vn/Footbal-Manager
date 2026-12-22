"""Load the exact predecessor exports in RAM and rerun the same inputs in stock Node."""
import json,subprocess,os
from indexing import frozen,out,edits,digest
with frozen() as (run,names,union):
    originals={name:run('show',':'+name).decode() for name in edits}
    assert 'export function draw' not in originals[edits[1]]
    assert 'inspectionCast' not in originals[edits[0]]
    assert all(n.startswith('research/phase1/') or n=='src/body/controller.ts' for n in names)
    data=subprocess.check_output(['node','--single-threaded',str(out/'original.mjs')],
        input=json.dumps(originals).encode())
    record=json.loads(data)
    record['tree']=union
    record['originalBlobs']={n:digest(b.encode()) for n,b in originals.items()}
    record['otherFilesIdentical']=len(names)-len(edits)
receipt=out/'evidence/stock-union.json'
if receipt.exists(): assert json.loads(receipt.read_text())==record
else: receipt.write_text(json.dumps(record,indent=2)+'\n')
print(json.dumps(record,indent=2))
