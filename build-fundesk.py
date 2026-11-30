from pathlib import Path
import json, subprocess
r=Path(__file__).resolve().parent
s=r/'fd-source'
parts=json.loads((s/'manifest.json').read_text(encoding='utf-8'))
data=b''.join((s/p).read_bytes() for p in parts)
target=r/'fd-modules'/'core.js'
tmp=target.with_name('core.check.js')
tmp.write_bytes(data)
try:
    subprocess.run(['node','--check',str(tmp)],check=True)
    tmp.replace(target)
finally:
    if tmp.exists(): tmp.unlink()
print('FunDesk core.js built successfully')
