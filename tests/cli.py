"""Black-box tests for the standalone Blood command, with no runtime tools on PATH."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import xml.etree.ElementTree as ET


binary = Path(sys.argv[1] if len(sys.argv) > 1 else "dist/siren").resolve(strict=True)
env = {**os.environ, "PATH": "", "TZ": "Asia/Tokyo"}
flow = b"flowchart LR\nA --> B\n"
negative = '%% comment\r\npie\r\n"🍉": -1'.encode()


def run(*args, source=b"", status=0):
    result = subprocess.run([binary, *args], input=source, capture_output=True, env=env, timeout=10)
    assert result.returncode == status, (args, result)
    assert not (result.stdout if status else result.stderr), result
    return result.stderr if status else result.stdout


def report(*args, source=b"", status=0):
    data = json.loads(run(*args, "--json", source=source, status=status))
    assert data["ok"] == (status == 0), data
    if status:
        assert data["error"]["message"], data
        return data["error"]
    return data


def before_stdin(*args, status):
    # Keep the write end open. A command that waits for input will time out.
    with subprocess.Popen([binary, *args], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, env=env) as child:
        try:
            assert child.wait(timeout=5) == status, args
        finally:
            if child.poll() is None:
                child.kill()
        return child.stderr.read() if status else child.stdout.read()


def test_cli():
    assert b"Usage" in before_stdin("--help", status=0)
    assert b"unknown" in before_stdin("render", "--unknown", status=2).lower()
    assert before_stdin("check", "-o", "wrong", status=2)
    assert before_stdin("render", "--max-input", "50001", status=2)
    assert before_stdin("render", "--format", "text", "--columns", "0", status=2)
    listing = json.loads(before_stdin("capabilities", "--json", status=0))
    assert listing["version"] == run("--version").decode().strip()
    families = {item["type"]: item["formats"] for item in listing["families"]}
    assert len(families) == 33 and all("svg" in formats for formats in families.values())
    examples = {
        "state": b"stateDiagram-v2\nAlpha --> Beta",
        "class": b"classDiagram\nAlpha --> Beta",
        "sequence": b"sequenceDiagram\nAlpha->>Beta: Hi",
        "pie": b'pie\n"Alpha":4\n"Beta":6',
    }
    projected = set(examples) | {"flowchart"}
    for kind, formats in families.items():
        expected = {"svg", "scene", "text", "ascii", "static"} if kind in projected else {"svg"}
        assert set(formats) == expected, (kind, formats)
    for kind, sample in examples.items():
        if kind != "pie":
            limit = report("check", "--max-edges", "0", source=sample, status=1)
            assert limit["resource"] == "edges" and limit["limit"] == 0, limit
            assert report("check", "--max-edges", "1", source=sample)["type"] == kind
        for fmt in ("text", "ascii", "static", "scene"):
            meta = report("render", "--format", fmt, source=sample)
            assert meta["type"] == kind and meta["width"] > 0 and meta["height"] > 0
            if fmt == "scene":
                assert meta["scene"]["kind"] == kind and meta["scene"]["nodes"], meta
            elif fmt == "static":
                assert ET.fromstring(meta["svg"]).tag.endswith("svg"), meta
            else:
                assert "Alpha" in meta["text"] and "Beta" in meta["text"], meta
                if kind == "pie":
                    assert ("#" if fmt == "ascii" else "█") in meta["text"], meta
                if kind == "sequence":
                    assert "Hi" in meta["text"] and (">" if fmt == "ascii" else "→") in meta["text"], meta
    assert report("render", "--format", "text", source=b"info", status=1)["code"] == "unsupported-diagram"
    for args in [("render", "--bad"), ("render", "a", "b"), ("check", "--format", "text"),
                 ("check", "--now", "1.2"), ("render", "--max-width", "nan")]:
        assert report(*args, status=2)["code"] == "usage"

    svg = run(source=flow)
    assert ET.fromstring(svg).tag.endswith("svg")
    assert run("render", "-", source=flow) == svg
    result = report("render", source=flow)
    assert result.pop("svg").encode() == svg
    assert result["type"] == "flowchart" and result["width"] > 0 and result["height"] > 0
    assert report("check", source=flow) == result
    assert run("check", source=flow) == b""
    assert report("check", status=1)["code"] == "unsupported-diagram"
    assert report("check", source=b"\xff", status=2)["code"] == "input"
    assert report("check", source=b"x" * 150001, status=1)["resource"] == "input"
    pie_error = report("render", source=negative, status=1)
    assert pie_error["code"] == "semantic" and (pie_error["line"], pie_error["column"]) == (3, 7), pie_error
    assert report("check", source=negative, status=1) == pie_error
    assert report("check", source=b'pie\n"a": ?\n', status=1)["code"] == "syntax"
    reserved = b"%% comment\r\nsequenceDiagram\r\na->>pAr: Ping"
    err = report("check", source=reserved, status=1)
    assert err["code"] == "syntax" and (err["line"], err["column"]) == (3, 5), err
    assert report("check", source=reserved.replace(b"pAr", b"pAr2"))["type"] == "sequence"

    for key in ["input", "output", "layout", "routing", "edges"]:
        for action in ["check", "render"]:
            error = report(action, "--max-" + key, "0", source=flow, status=1)
            assert error["code"] == "limit" and error["resource"] == key, error
    # Byte, Unicode scalar and UTF-16 unit counts all differ here.
    multilingual = "flowchart LR\nA[🧜] --> B[東京]\n".encode()
    for fmt in ("svg", "text"):
        args = ("render", "--format", fmt)
        body = run(*args, source=multilingual)
        for raw, flag in [(multilingual, "--max-input"), (body, "--max-output")]:
            units = len(raw.decode().encode("utf-16-le")) // 2
            assert run(*args, flag, str(units), source=multilingual) == body
            assert report(*args, flag, str(units - 1), source=multilingual, status=1)["code"] == "limit"

    linked = b'flowchart LR\nA@{ img: "https://example.org/a.png", w: 60, h: 60 } --> B\nclick B "https://example.org"'
    assert b"https://example.org" in run(source=linked)
    assert b"https://example.org" not in run("render", "--no-images", "--no-links", source=linked)
    assert b"max-width:100%" not in run("render", "--no-responsive", source=flow)
    gantt = b"gantt\ndateFormat YYYY-MM-DD\nTask: 2026-01-01, 30d"
    today = run("render", "--now", "1768478400000", source=gantt)
    utc = subprocess.run([binary, "render", "--now", "1768478400000"], input=gantt,
                         capture_output=True, env={**env, "TZ": "UTC"}, check=True, timeout=10)
    assert today == utc.stdout and today != run("render", "--now", "1768564800000", source=gantt)
    assert run("render", "--now", "0", source=gantt) == run(source=gantt)
    for fmt in ["static", "text", "ascii", "scene"]:
        args = ("render", "--format", fmt)
        raw = run(*args, source=flow)
        meta = report(*args, source=flow)
        if fmt == "scene":
            assert json.loads(raw) == meta["scene"] and len(meta["scene"]["edges"]) == 1
        elif fmt == "static":
            assert ET.fromstring(raw).tag.endswith("svg") and raw.decode() == meta["svg"]
        else:
            assert "A" in meta["text"] and "B" in meta["text"] and raw.decode() == meta["text"]
            if fmt == "ascii":
                assert raw.isascii()
        assert report(*args, "--max-output", "0", source=flow, status=1)["resource"] == "output"
        assert report(*args, "--max-edges", "0", source=flow, status=1)["resource"] == "edges"
    unicode_grid = run("render", "--format", "text", "--columns", "80", source=flow).decode()
    assert "┌" in unicode_grid and "→" in unicode_grid, unicode_grid
    for fmt in ("text", "ascii"):
        preview = run("render", "--format", fmt, "--columns", "8", "--rows", "1", source=flow)
        assert len(preview.decode().splitlines()) == 1 and len(preview.decode().strip()) <= 8

    original = Path.cwd()
    with TemporaryDirectory() as scratch:
        os.chdir(scratch)
        source = Path("input file.mmd")
        output = Path("🖋.svg")
        source.write_bytes(flow)
        assert run("render", source) == svg
        assert report("render", "missing", status=2)["code"] == "io"
        assert report("render", "-o", output, source=negative, status=1) == pie_error
        assert not output.exists()
        assert report("render", source, "-o", output)["output"] == str(output)
        assert output.read_bytes() == svg
        assert report("render", "-o", output, source=b"info", status=2)["code"] == "io"
        assert output.read_bytes() == svg
        assert report("render", source, "-o", source, status=2)["code"] == "io"
        assert source.read_bytes() == flow
        Path("--json").write_bytes(flow)
        assert run("render", "--", "--json") == svg
        source.write_bytes(b"x" * 150001)
        assert report("check", source, status=1)["resource"] == "input"
        source.write_bytes(b"\xff")
        assert report("render", source, status=2)["code"] == "input"
        if os.name == "posix":
            Path("link.svg").symlink_to(output)
            assert report("render", "-o", "link.svg", source=b"info", status=2)["code"] == "io"
            assert output.read_bytes() == svg
            # A lossy decoder could open a different, valid path by accident.
            Path("bad-�").write_bytes(flow)
            assert report("render", b"bad-\xff", status=2)["code"] == "usage"

        def compete(doc):
            return subprocess.run([binary, "render", "-o", "shared.svg", "--json"],
                                  input=doc, capture_output=True, env=env, timeout=10)

        with ThreadPoolExecutor(max_workers=2) as pool:
            attempts = list(pool.map(compete, (flow, b"info")))
        assert sorted(p.returncode for p in attempts) == [0, 2], attempts
        winner = next(i for i, p in enumerate(attempts) if p.returncode == 0)
        assert Path("shared.svg").read_bytes() == (svg if winner == 0 else run(source=b"info"))
        assert json.loads(attempts[1 - winner].stderr)["error"]["code"] == "io"
        os.chdir(original)


if __name__ == "__main__":
    test_cli()
    print("Standalone Siren CLI passed with an empty PATH.")
