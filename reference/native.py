"""Exercise a fresh CLI per case from a small process, independent of Node's heap."""
import json
import subprocess
import sys

for row in json.load(sys.stdin):
    opts = row["options"]
    proc = subprocess.run(
        [sys.argv[1], "render", "--json", "--now", str(opts["now"]), "-"],
        input=row["source"].encode(), capture_output=True, timeout=5,
    )
    ok = proc.returncode == 0
    if proc.returncode not in (0, 1) or (proc.stderr if ok else proc.stdout):
        raise RuntimeError((row["id"], proc.returncode, proc.stderr[:500]))
    result = json.loads(proc.stdout if ok else proc.stderr)
    if result.get("ok") is not ok or (not ok and not result.get("error", {}).get("code")):
        raise ValueError((row["id"], result))
    print(json.dumps(dict(id=row["id"], result=result), ensure_ascii=False))
