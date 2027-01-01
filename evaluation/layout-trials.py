"""Paired native trials for layout indices. Requires the Blood and Pele pins.

Usage: python3 evaluation/layout-trials.py BEFORE AFTER [--pairs 6]
Reports whole-render CPU time and deterministic allocation counters only
after every source produces identical SVG in both revisions.
"""

import argparse
import json
import os
import runpy
import subprocess
import tempfile
from pathlib import Path

native = runpy.run_path("evaluation/blood-serialization.py")


def examples():
    for n in (96, 160, 240, 320, 512, 768):
        frames = ["flowchart TB"]
        cards = ["C4Context"]
        arch = ["architecture-beta"]
        for i in range(n):
            frames.extend((f"subgraph G{i}", f"A{i} --> B{i}", "end"))
            cards.append(f'Person(N{i},"Person {i}")')
            arch.append(f"service s{i}(server)[Server {i}]")
        for i in range(1, n):
            frames.append(f"B{i-1} --> A{i}")
            cards.append(f'Rel(N{i-1},N{i},"Relationship {i}")')
            arch.append(f"s{i-1}:R --> L:s{i}" if i % 8 else f"s{i-1}:B --> T:s{i}")
        if n >= 320:
            yield ("large_obstacles", "\n".join(arch))
            continue
        yield ("frames", "\n".join(frames))
        yield ("captions", "\n".join(cards))
        yield ("obstacles", "\n".join(arch))


def compare(binaries, pairs):
    reports = {}
    for name in ("frames", "captions", "obstacles", "large_obstacles"):
        docs = [source for case, source in examples() if case == name]
        reports[name] = native["compare"](binaries, docs, 4 if name == "large_obstacles" else 6, pairs)
    return reports


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before")
    parser.add_argument("after")
    parser.add_argument("--pairs", type=int, default=6)
    args = parser.parse_args()
    if args.pairs < 2 or args.pairs % 2:
        parser.error("--pairs must be positive and even")
    pin = json.loads(Path("upstream.lock").read_text())
    report = {"blood": subprocess.check_output(["blood", "--version"], text=True).strip(),
              "pele": pin["commit"], "pairs": args.pairs}
    with tempfile.TemporaryDirectory(prefix="siren-layout-") as directory:
        root = Path(directory).resolve()
        os.environ.update(TMPDIR=str(root), XDG_CACHE_HOME=str(root / "cache"))
        report["before"], old = native["build"](root, "before", args.before, pin)
        report["after"], new = native["build"](root, "after", args.after, pin)
        report.update(compare([old, new], args.pairs))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
