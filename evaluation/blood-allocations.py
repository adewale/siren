"""Count native Blood allocations for whole renders with no timing or JS cache.

From the repository root, point PELE at the checkout from upstream.lock and
put the matching Clang on PATH. Use a full Siren Git history, Python 3.9+
and tar. To isolate compiler changes run both commands on the same machine.

    python3 evaluation/blood-allocations.py --blood /opt/blood-0.0.29/blood > /tmp/alloc29.json
    python3 evaluation/blood-allocations.py --blood /opt/blood-0.0.30/blood > /tmp/alloc30.json

The default reproduces the four optimization patches in isolation. To test
the integrated renderer instead, add --after 16bd565 (or another revision).
Only temporary manifests are adjusted to select the requested compiler.
Counters are per entire batch. Heap bytes are cumulative, not peak RSS.
Compare the recorded counter totals in blood-allocations.json. Binary hashes
are provenance and can depend on the machine, compiler or build directory.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import shutil
import subprocess
import sys
import tempfile
from xml.etree import ElementTree

# These public commits reproduce the private optimization worktree without
# including concurrent integration work. Its final test was added after build.
BASE = "ca30294933a975807904ed932522fff333b78ac8"
PATCHES = [
    "27a0d8c2d3a60a6fa3129a20f7bcdcb828f8321e",
    "c954be4ab2b5dc3fbe70df108607a90d9bfee8b4",
    "02d875d5a24e61097b581d8cb5a113a121d81b8a",
    "bd857696cce82c0fbec624f395123de642fd18e2",
]
probe = runpy.run_path(str(Path(__file__).with_name("blood-serialization.py")))
git, separator = probe["git"], probe["SEPARATOR"]
# File input was used in the native profiler. Measurement starts after splitting.
driver = probe["MAIN"].replace("std.sys.Env", "std.sys.Env, std.sys.Fs").replace(
    "std.sys.Stdio.read_all_bytes(18000000)?.to_str()?", "std.sys.Fs.read_text(std.os.args()[1])?")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def prepare(root, commit, patches, version):
    root.mkdir()
    archive = git("archive", commit, "package.blood", "src")
    subprocess.run(["tar", "-xf", "-"], cwd=root, input=archive, check=True)
    for patch in patches:
        for path in git("diff", "--name-only", patch + "^", patch, "--", "src").decode().splitlines():
            if patch == PATCHES[-1] and path == "src/layout/layer_tests.blood":
                continue
            (root / path).write_bytes(git("show", patch + ":" + path))
    manifest = root / "package.blood"
    text, count = re.subn(r'toolchain: "[0-9.]+"', f'toolchain: "{version}"', manifest.read_text())
    if count != 1:
        raise ValueError("Unexpected Blood manifest")
    manifest.write_text(text)
    (root / "main.blood").write_text(driver)
    files = sorted(root.rglob("*.blood"))
    hashes = {str(p.relative_to(root)): digest(p.read_bytes()) for p in files}
    return {"base": commit, "patches": patches, "sources_sha256": digest(json.dumps(hashes).encode())}


def validate(data, count):
    blocks = data.split(separator)
    if len(blocks) != count + 1 or blocks[-1]:
        raise ValueError("Output count or framing changed")
    for svg in blocks[:-1]:
        if ElementTree.fromstring(svg).tag != "{http://www.w3.org/2000/svg}svg":
            raise ValueError("Expected SVG document")
    return sum(map(len, blocks))


def measure(root, binaries, name, docs):
    source = separator.join(s.encode() for s in docs)
    if len(source.split(separator)) != len(docs):
        raise ValueError("Ambiguous input framing")
    path = root / name
    path.write_bytes(source)
    old, new = [subprocess.check_output([exe, "1", path]) for exe in binaries]
    if old != new:
        raise ValueError(f"Different SVG bytes for {name}")
    size = validate(old, len(docs))
    result = {"documents": len(docs), "input_sha256": digest(source),
              "framed_svg_sha256": digest(old), "svg_bytes": size}
    for label, exe in zip(("before", "after"), binaries):
        length, allocs, heap, copies = map(int, subprocess.check_output([exe, "2", path]).split())
        if length != 2 * size or any(n % 2 for n in [allocs, heap, copies]):
            raise ValueError(f"Inconsistent counters for {label}/{name}")
        result[label] = {"heap_allocs": allocs // 2, "heap_bytes": heap // 2, "buffer_copies": copies // 2}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--blood", default="blood")
    parser.add_argument("--after", help="Compare a complete revision instead of the isolated patches")
    args = parser.parse_args()
    blood = Path(shutil.which(args.blood) or args.blood).resolve(strict=True)
    compiler = subprocess.check_output([blood, "--version"], text=True).strip()
    version = re.match(r"blood (0\.0\.(?:29|30))\b", compiler)
    if not version:
        parser.error(f"Expected Blood 0.0.29 or 0.0.30, found {compiler}")
    after = BASE
    if args.after:
        after = git("rev-parse", "--verify", "--end-of-options", args.after + "^{commit}").decode().strip()
    pin = json.loads(git("show", BASE + ":upstream.lock"))
    if json.loads(git("show", after + ":upstream.lock")) != pin:
        parser.error("Pele pins differ")
    suites = probe["workloads"](pin)
    report = {"blood": compiler, "pele": pin["commit"], "driver_sha256": digest(driver.encode())}
    with tempfile.TemporaryDirectory(prefix="siren-alloc-") as folder:
        root = Path(folder).resolve()
        os.environ.update(TZ="UTC", TMPDIR=str(root), XDG_CACHE_HOME=str(root / "cache"))
        binaries = []
        for label, rev, patches in [("before", BASE, []), ("after", after, [] if args.after else PATCHES)]:
            build = root / label
            report[label] = prepare(build, rev, patches, version[1])
            exe = build / "measure"
            subprocess.run([blood, "build", "siren.main", "--release", "-o", exe],
                           cwd=build, stdout=sys.stderr, check=True)
            report[label]["binary_sha256"] = digest(exe.read_bytes())
            binaries.append(exe)
        for name, docs, _ in suites:
            report[name] = measure(root, binaries, name, docs)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
