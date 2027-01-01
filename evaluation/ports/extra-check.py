"""Compare a length-framed Rust reader with pinned Pele hashes from ports.mjs."""
import hashlib
import json
import os
import struct
import subprocess
import sys
from collections import Counter
from pathlib import Path

SIREN = Path(os.environ["SIREN"])
PELE = Path(os.environ["PELE"])
SUITES = ("documents", "drawing", "trident", "mermaid13")
REFERENCE = "3a2f075ee0c3d914f0fad3545fc0f193693975ac"
REFERENCE_ROWS = "d094cae12ccc84301d3695a87df83bb98fe90656cf2d04c08c59d6bf135c6b63"
ERRORS = {"syntax", "semantic", "limit", "unsupported-diagram", "not-yet-ported"}
FRAME = struct.Struct("<I")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def inputs(suite):
    if suite == "documents":
        for file in sorted((PELE / "tests/corpus").glob("*-docs.json")):
            for i, source in enumerate(json.loads(file.read_bytes())):
                stem = file.name.removesuffix("-docs.json")
                yield f"{stem}-{i}-{sha(source.encode())[:12]}", source
    else:
        corpora = SIREN / "tests/corpora"
        payload = (corpora / f"{suite}.jsonl").read_bytes()
        assert sha(payload) == json.loads((corpora / "lock.json").read_bytes())[suite]["sha256"]
        for line in payload.rstrip().split(b"\n"):
            row = json.loads(line)
            yield row["id"], row["source"]


def run(program, flags, suite, refs):
    request = bytearray()
    for (key, source), expected in zip(inputs(suite), refs, strict=True):
        text = source.encode()
        assert [key, sha(text)] == expected[:2], key
        request += FRAME.pack(len(text)) + text
    data = subprocess.check_output(
        ["./" + program, *flags], input=request, timeout=90, env={**os.environ, "TZ": "UTC"}
    )
    rows = []
    counts = Counter()
    offset = 0
    for key, source, ref in refs:
        n, = FRAME.unpack_from(data, offset)
        offset += FRAME.size
        result = data[offset:offset + n]
        offset += n
        accepted = len(ref) == 64
        counts["total"] += 1
        counts["accepted"] += accepted
        if result.startswith(b"<svg"):
            observed = sha(result)
            counts["drawn"] += 1
            counts["exactSvg"] += ref == observed
            counts["onlyCandidate"] += not accepted
        else:
            observed = result.decode()
            if observed == "panic":
                counts["faults"] += 1
            else:
                assert observed in ERRORS, (key, observed[:80])
                counts["onlyPele"] += accepted
                counts["bothRejected"] += not accepted
                counts["sameErrorCode"] += ref == observed
        rows.append([key, source, ref, observed])
    assert offset == len(data)
    return rows, counts


def main():
    if not __debug__:
        raise RuntimeError("Run Python without -O so all provenance assertions are enabled.")
    program, *flags = sys.argv[1:]
    assert program in {"pele", "pelago", "pelers"}
    assert not flags or (program == "pelago" and flags == ["raw"])
    name = program + "".join(flags)
    reports = SIREN / "dist/ports"
    basis = json.loads((reports / "summary.json").read_bytes())
    assert basis["reference"] == REFERENCE and basis["now"] == 1768478400000
    # Use only ID, source digest and Pele observation. Never read the candidate column.
    suites = {}
    for suite in SUITES:
        raw = (reports / f"{suite}-Siren.json").read_bytes()
        suites[suite] = [row[:3] for row in json.loads(raw)]
    refs = [r for records in suites.values() for r in records]
    canonical = json.dumps(refs, ensure_ascii=False, separators=(",", ":")) + "\n"
    assert sha(canonical.encode()) == REFERENCE_ROWS
    rows, stats = [], Counter()
    summary = {"reference": REFERENCE, "referenceRowsSha256": REFERENCE_ROWS,
               "now": basis["now"], "suites": {}}
    for suite, expected in suites.items():
        observations, counts = run(program, flags, suite, expected)
        rows.extend(observations)
        stats.update(counts)
        summary["suites"][suite] = counts
        print(name, suite, dict(counts), flush=True)
    assert stats["total"] == 5790 and stats["accepted"] == 5634
    print(name, "total", dict(stats))
    encoded = (json.dumps(rows, separators=(",", ":")) + "\n").encode()
    Path(name + ".json").write_bytes(encoded)
    summary.update(total=stats, rowsSha256=sha(encoded), readerSha256=sha(Path(program).read_bytes()))
    Path(name + "-summary.json").write_text(json.dumps(summary, indent=2) + "\n")


if __name__ == "__main__":
    main()
