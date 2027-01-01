"""Replay command counts through three Blood storage policies. No rendering timed.

Requires Blood 0.0.29, matching Clang, Linux x86-64, Node, Python 3.9+
and a prebuilt Siren entry point. Patches only the temporary probe's IR.
"""
import argparse
import hashlib
import json
import os
import re
import runpy
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path


def workloads(renderer):
    pin = json.loads(Path("upstream.lock").read_text())
    groups = runpy.run_path("evaluation/blood-serialization.py")["workloads"](pin)[1:]
    groups.append(("fan", ["flowchart LR\n" + "\n".join(
        f"A --> N{i} --> Z" for i in range(170))], 1))
    render = """
        import {readFileSync} from 'node:fs';
        import {pathToFileURL} from 'node:url';
        const {render} = await import(pathToFileURL(process.argv[1]));
        const sources = JSON.parse(readFileSync(0, 'utf8'));
        process.stdout.write(JSON.stringify(sources.map(s => render(s,{now:1768478400000}).svg)));
    """
    for label, sources, _ in groups:
        svgs = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", render, renderer],
            input=json.dumps(sources).encode()))
        assert len(svgs) == len(sources)
        scenes = []
        for svg in svgs:
            counts = []
            for node in ET.fromstring(svg).iter():
                if "pele-edge" not in node.get("class", "").split():
                    continue
                d = node[0].get("d", "")
                assert d.startswith("M") and re.fullmatch(r"[MLCQHV0-9., +\-]+", d), d
                counts.append(len(re.findall("[MLCQHV]", d)))
            scenes.append(counts)
        yield label, scenes
    # Storage stress, not an assertion that the router will generate these.
    yield "tail", [[2] * 64 + [257] + [2] * 64]
    yield "repeated_tail", [[257] * 8 + [2]]


# Coalesce identical slot helpers only after instrumenting every IR shard.
# On growth, record element size, length and whether the base pointer moved.
# No pointer values leave the process. Linux write() avoids allocating.
def trace_growth(root):
    marker = "  %nc = extractvalue { i64, i64 } %v, 1\n  %gh = inttoptr i64 %d to ptr"
    extra = """  %nc = extractvalue { i64, i64 } %v, 1
  %moved = icmp ne i64 %data, %d
  %changed = zext i1 %moved to i64
  %event = alloca [3 x i64], align 8
  %lenword = getelementptr i64, ptr %event, i64 1
  %moveword = getelementptr i64, ptr %event, i64 2
  store i64 %elem_size, ptr %event
  store i64 %l, ptr %lenword
  store i64 %changed, ptr %moveword
  %sent = call i64 @write(i32 2, ptr %event, i64 24)
  %gh = inttoptr i64 %d to ptr"""
    instrumented = 0
    for file in root.glob("*.ll"):
        s = file.read_text()
        if marker in s:
            instrumented += 1
            if "declare i64 @write(" not in s:
                s += '\ndeclare i64 @write(i32, ptr, i64) nounwind\n'
            file.write_text(s.replace(marker, extra))
    if not instrumented:
        raise ValueError("Blood 0.0.29 buffer growth helper not found")
    subprocess.run(["sh", "bootstrap.sh"], cwd=root, check=True,
                   stdout=subprocess.DEVNULL, env=dict(os.environ, JOBS="1"))


def build(scratch):
    manifest = Path("package.blood").read_text().splitlines()
    (scratch / "package.blood").write_text("\n".join(
        s for s in manifest if not s.strip().startswith("ffi:")) + "\n")
    commands = Path("src/diagrams/flow_commands.blood").read_text()
    header, sep, _ = commands.partition("priv fn flow_write_commands")
    assert sep and "priv enum FlowCommand" in header
    (scratch / "main.blood").write_text(header + MAIN)
    subprocess.run(["blood", "build", "siren.main", "--emit", "ir", "-o", "ir"],
                   cwd=scratch, check=True, stdout=subprocess.DEVNULL)
    trace_growth(scratch / "ir")
    return scratch / "ir" / "blood0"


MAIN = r'''
pub fn main() needs { std.sys.Stdio, std.sys.Env } fails { std.sys.IoError } {
    let args=std.os.args()
    let sizes=Vec.new<u64>()
    let total=0u64
    for i in 2..args.len() {
        let n=std.num.parse_u64(args[i]) ?? 0u64
        sizes.push(n); total+=n
    }
    let bounded=args[0]=="scratch"
    let exact=args[0]=="exact"
    let interleaved=args[1]=="interleaved"
    let gaps=Vec.with_capacity<Vec<u8>>(sizes.len())
    let excluded_bytes=0u64
    let excluded_allocs=0u64
    let excluded_copies=0u64
    let max=0u64
    let live=0u64
    let retained=0u64
    let growth=0u64
    let n=std.mem.size_of<FlowCommand>()
    let allocs=std.perf.heap_allocs()
    let bytes=std.perf.heap_bytes()
    let buffers=std.perf.buffer_copies()
    let data=Vec.new<FlowCommand>()
    if exact { data.reserve(total) }
    live=std.perf.heap_bytes()-bytes
    let check=0.0
    for size in sizes {
        let first=data.len()
        for j in 0..size {
            let before=std.perf.heap_bytes()
            let i=data.len()
            data.push(.Line(j.to_f64(),(j%2).to_f64()))
            let diff=std.perf.heap_bytes()-before
            if diff>0 {
                live=diff
                growth+=i
            }
        }
        for k in first..data.len() {
            if data[k] is .Line(x,y) { check+=x+y }
        }
        if live>max { max=live }
        if bounded {
            if size>128 { data=Vec.new<FlowCommand>(); live=0 }
            else { data.clear() }
        }
        retained=live
        // Optional allocator sensitivity control. Exclude unrelated payloads.
        if interleaved {
            let a=std.perf.heap_allocs()
            let b=std.perf.heap_bytes()
            let c=std.perf.buffer_copies()
            gaps.push(Vec.filled<u8>(192,0))
            excluded_allocs+=std.perf.heap_allocs()-a
            excluded_bytes+=std.perf.heap_bytes()-b
            excluded_copies+=std.perf.buffer_copies()-c
        }
    }
    let a=std.perf.heap_allocs()-allocs-excluded_allocs
    let b=std.perf.heap_bytes()-bytes-excluded_bytes
    let c=std.perf.buffer_copies()-buffers-excluded_copies
    std.sys.Stdio.write_out("$n $a $b $c $max $retained $growth $check\n")?
}
'''


def replay(exe, mode, pressure, counts):
    run = subprocess.run([exe, mode, pressure, *map(str, counts)],
                         capture_output=True, check=True)
    *stats, checksum = run.stdout.split()
    size, allocs, total, buffers, peak, retained, growth = map(int, stats)
    assert size == 56
    assert float(checksum) == sum(n * (n - 1) // 2 + n // 2 for n in counts)
    # argv, input lengths and control buffers use other element sizes.
    events = [(n, moved) for size_seen, n, moved in struct.iter_unpack("<QQQ", run.stderr)
              if size_seen == size]
    assert sum(n for n, _ in events) == growth
    assert len(events) + int(mode == "exact" and sum(counts) > 0) == allocs
    moves = [n for n, moved in events if n and moved]
    return dict(heap_requests=allocs, heap_bytes=total, buffer_copies=buffers,
                peak_bytes=peak, retained_bytes=retained,
                relocation_count=len(moves), relocated_bytes=size * sum(moves),
                all_growth_payload_bytes=size * growth)


def compare(exe, scenes):
    sizes = [n for scene in scenes for n in scene]
    if not sizes or min(sizes) <= 0:
        raise ValueError("Expected at least one path and a positive command count per path")
    result = dict(scenes=len(scenes), active_scenes=sum(map(bool, scenes)), edges=len(sizes), commands=sum(sizes),
                  max_edge=max(sizes), trace_sha256=hashlib.sha256(
                      json.dumps(scenes, separators=(",", ":")).encode()).hexdigest())
    for pressure in ("bare", "interleaved"):
        result[pressure] = {}
        for mode in ("scratch", "arena", "exact"):
            rows = [replay(exe, mode, pressure, scene) for scene in scenes if scene]
            result[pressure][mode] = {
                k: (max if k in ("peak_bytes", "retained_bytes") else sum)(
                    row[k] for row in rows) for k in rows[0]}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--renderer", type=Path, default=Path("dist/index.js"))
    args = parser.parse_args()
    if not __debug__:
        raise RuntimeError("Run without -O to retain the replay consistency checks")
    with tempfile.TemporaryDirectory() as tmp:
        exe = build(Path(tmp))
        print(json.dumps({label: compare(exe, scenes)
                          for label, scenes in workloads(args.renderer.resolve())}, indent=2))


if __name__ == "__main__":
    main()
