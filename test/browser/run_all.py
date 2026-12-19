import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')
here = Path(__file__).parent
env = {'SHOTS': tempfile.mkdtemp(), **os.environ, 'PYTHONUTF8': '1'}


def run(f):
    r = subprocess.run([sys.executable, f], env=env, capture_output=True, text=True, encoding='utf-8', timeout=180)
    bad = [x for x in r.stdout.splitlines() if x.startswith('FAIL')]
    return f.name, r.returncode or len(bad), '\n'.join(bad) or (r.stderr[-800:] if r.returncode else r.stdout.strip().splitlines()[-1])


files = [f for f in sorted(here.glob('*.py')) if f.name not in ('_server.py', 'run_all.py')]
with ThreadPoolExecutor(4) as pool:
    res = list(pool.map(run, files))
for name, bad, text in res:
    print('FAIL' if bad else 'ok  ', name, text)
sys.exit(any(bad for _, bad, _ in res))
