"""Compare native Blood render cost without changing dist or the working tree.

From the Siren root, set up the pinned toolchain and Pele checkout as for
npm test. Run e.g. python3 evaluation/blood-serialization.py --after df73a07
(or prefix with taskset -c 2 on a host where CPU 2 is available).
Requires Python 3.9+, Git, tar and POSIX resource counters. JSON goes
to stdout. Each sample measures a fresh native process with no JS caches.
This measures whole rendering including layout, not just serialization.
"""

import argparse
import hashlib
import json
import os
import resource
import statistics
import subprocess
import sys
import tempfile
from pathlib import Path

SEPARATOR = b"\n!SIREN_DOC!\n"
# Output mode writes every SVG once. Measurement mode consumes their sizes,
# accounting for allocations only between the split and the final write.
MAIN = r'''namespace siren
pub fn main() needs { std.sys.Stdio, std.sys.Env } fails { std.sys.IoError, std.Malformed, RenderError } {
    let rounds=std.num.parse_u64(std.os.args()[0]) ?? 1
    let input=std.sys.Stdio.read_all_bytes(18000000)?.to_str()?
    let docs=input.split("\n!SIREN_DOC!\n")
    let total=0u64
    let a=std.perf.heap_allocs()
    let b=std.perf.heap_bytes()
    let c=std.perf.buffer_copies()
    for r in 0..rounds {
        for doc in docs {
            let svg=render_at(doc,1768478400.0)?
            total+=svg.len()
            if rounds==1 {
                std.sys.Stdio.write_out(svg)?
                std.sys.Stdio.write_out("\n!SIREN_DOC!\n")?
            }
        }
    }
    let allocs=std.perf.heap_allocs()-a
    let bytes=std.perf.heap_bytes()-b
    let copies=std.perf.buffer_copies()-c
    if rounds!=1 { std.sys.Stdio.write_out("$total $allocs $bytes $copies\n")? }
}
'''


def git(*args):
    return subprocess.check_output(["git", *args])


def build(root, name, rev, pin):
    commit = git("rev-parse", "--verify", "--end-of-options", rev + "^{commit}").decode().strip()
    if json.loads(git("show", commit + ":upstream.lock")) != pin:
        raise ValueError(f"Different Pele pin at {commit}")
    path = root / name
    path.mkdir()
    archive = git("archive", commit, "package.blood", "src")
    subprocess.run(["tar", "-xf", "-"], cwd=path, input=archive, check=True)
    (path / "main.blood").write_text(MAIN, encoding="utf-8")
    subprocess.run(["blood", "build", "siren.main", "--release", "-o", "measure"],
                   cwd=path, check=True, stdout=sys.stderr)
    return commit, path / "measure"


def workloads(pin):
    # Read tracked bytes directly from the pinned commit. Local corpus edits
    # and extra files must not enter one side of a timing comparison.
    commit = pin["commit"]
    checkout = os.environ.get("PELE") or ".cache/pele-" + commit
    manifest = json.loads(git("-C", checkout, "show", commit + ":package.json"))
    if manifest["name"] != "pele" or manifest["version"] != pin["tag"]:
        raise ValueError("Pele checkout and pin disagree")
    corpus = commit + ":tests/corpus"
    names = git("-C", checkout, "ls-tree", "--name-only", corpus).decode().splitlines()
    suites = {file: json.loads(git("-C", checkout, "show", corpus + "/" + file))
              for file in sorted(names) if file.endswith("-docs.json")}
    docs = [doc for suite in suites.values() for doc in suite]
    flow = suites["flowchart-docs.json"]
    chains = [f"flowchart {direction}\n" + "\n".join(
        f"N{i} -->|edge {i}| N{i+1}" for i in range(size))
        for direction in ("LR", "TB", "BT", "RL") for size in (10, 25, 50, 100)]
    return [("docs", docs, 8), ("flowcharts", flow, 50), ("labelled_chains", chains, 36)]


def cpu_time():
    usage = resource.getrusage(resource.RUSAGE_CHILDREN)
    return usage.ru_utime + usage.ru_stime


def compare(binaries, docs, rounds, pairs):
    data = SEPARATOR.join(s.encode() for s in docs)
    if not docs or len(data.split(SEPARATOR)) != len(docs):
        raise ValueError("Missing inputs or delimiter in source")
    outputs = [subprocess.check_output([exe, "1"], input=data) for exe in binaries]
    if outputs[0] != outputs[1]:
        raise ValueError("SVG bytes differ, refusing to benchmark")
    blocks = outputs[0].split(SEPARATOR)
    if len(blocks) != len(docs) + 1 or blocks[-1] or not all(blocks[:-1]):
        raise ValueError("Missing or malformed rendering")
    expected = sum(map(len, blocks))
    results = [{}, {}]
    times = [[], []]
    for pair in range(-1, pairs):  # First pair warms the filesystem and executable pages.
        for index in ((0, 1) if pair % 2 == 0 else (1, 0)):
            start = cpu_time()
            raw = subprocess.check_output([binaries[index], str(rounds)], input=data)
            elapsed = cpu_time() - start
            length, allocations, size, copies = map(int, raw.split())
            if length != expected * rounds:
                raise ValueError("Measured output length changed")
            counters = {"heap_allocs": allocations/rounds, "heap_bytes": size/rounds,
                        "buffer_copies": copies/rounds}
            if results[index] and counters != results[index]:
                raise ValueError("Counters changed between runs")
            results[index] = counters
            if pair >= 0:
                times[index].append(elapsed * 1e6 / (rounds * len(docs)))
    for i in (0, 1):
        results[i].update(cpu_us_per_doc=times[i], median_us=statistics.median(times[i]))
    savings = [100 * (1 - new/old) for old, new in zip(*times)]
    return {"documents": len(docs), "rounds_per_sample": rounds,
            "input_sha256": hashlib.sha256(data).hexdigest(),
            "equal_svg_sha256": hashlib.sha256(outputs[0]).hexdigest(),
            "before": results[0], "after": results[1],
            "median_paired_cpu_reduction_percent": statistics.median(savings)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--before", default="26cbe31")
    parser.add_argument("--after", default="HEAD")
    parser.add_argument("--pairs", type=int, default=10)
    args = parser.parse_args()
    if args.pairs < 2 or args.pairs % 2:
        parser.error("--pairs must be a positive even integer to balance order")
    pin = json.loads(Path("upstream.lock").read_text(encoding="utf-8"))
    # Resolve both names before the first compiler invocation. A concurrent
    # commit during a long build must not silently move the second revision.
    args.before, args.after = [git("rev-parse", "--verify", "--end-of-options", rev + "^{commit}").decode().strip()
                               for rev in [args.before, args.after]]
    suites = workloads(pin)
    report = {"blood": subprocess.check_output(["blood", "--version"], text=True).strip(),
              "pele": pin["commit"], "pairs": args.pairs}
    with tempfile.TemporaryDirectory(prefix="siren-serialization-") as directory:
        root = Path(directory).resolve()
        os.environ.update(TMPDIR=str(root), XDG_CACHE_HOME=str(root / "cache"))
        report["before"], old = build(root, "before", args.before, pin)
        report["after"], new = build(root, "after", args.after, pin)
        for name, docs, rounds in suites:
            report[name] = compare([old, new], docs, rounds, args.pairs)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
