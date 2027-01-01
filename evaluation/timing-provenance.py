"""Fingerprint the tools *outside* a finished timing campaign on Linux.

Run at the Siren root with the original PATH and Blood + Clang available.
  python3 evaluation/timing-provenance.py --capture "$RUN" --kit "$R" > timing-provenance.json
RUN is the measured checkout with its dist reports, R the worker root with bin
and lib. If a later browser driver ran there under a temporary name, supply
--browser-driver evaluation/NAME.mjs, matching this checkout's first-visit.mjs.
Optional --control PATH arguments fingerprint local orchestration scripts.
No command here starts a worker, runs a benchmark or rebuilds an artifact.

After review, place the report alongside the raw JSON in docs/data/performance.
  python3 evaluation/timing-provenance.py
This offline check needs full Git history including the measured revision.
Use --data DIR to check another collection of reports. Binary fingerprints
are read-back observations. To recheck them, capture again in the same setup.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
TREES = ("src", "js", "tools", "package.blood", "package.json", "package-lock.json",
         "upstream.lock", "evaluation/ports/probes", "evaluation/ports/resources")
DRIVERS = ("evaluation/isolated.mjs", "evaluation/addon-assets.mjs",
           "evaluation/inputs.mjs", "evaluation/ports/releases.mjs",
           "evaluation/ports/resources/measure.py", "evaluation/ports/resources/worker.mjs",
           "evaluation/ports/resources/extend.py", "evaluation/ports/resources/peak.c",
           "evaluation/ports/resources/siren.blood.in", "tests/differential.mjs",
           "tests/contract.mjs", "tests/runner.mjs", "tests/bands.mjs", "tools/checkout.mjs")
BROWSER = "evaluation/first-visit.mjs"
JVM = ("tnorbye", "reaziii")
PANELS = ("resources", "resources-wide", "resources-all")
REPORTS = ("node-ports", "first-visit", *PANELS)
WORKERS = ("bin/peak", *("bin/" + k for k in JVM), *("lib/" + k + "/probe.jar" for k in JVM))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def output(*cmd):
    return subprocess.check_output(cmd, text=True).strip()


def git(base, *args):
    return output("git", "-C", base, *args)


def source(base, revision):
    require(re.fullmatch("[0-9a-f]{40}", revision), "Invalid Git revision")
    objects = git(base, "rev-parse", *(revision + ":" + name for name in TREES))
    hashes = {name: hashlib.sha256(subprocess.check_output(
        ["git", "-C", base, "show", revision + ":" + name])).hexdigest() for name in DRIVERS}
    return dict(revision=revision, gitObjects=dict(zip(TREES, objects.splitlines())),
                driverSha256=hashes)


def binary(command):
    path = shutil.which(command)
    require(path, f"Missing {command} on PATH")
    return Path(path).resolve()


def tools():
    java = binary("java")
    jdk = java.parents[1]
    chromium = Path(os.getenv("CHROMIUM", "/usr/bin/chromium")).resolve()
    # Debian launches the engine via a shell wrapper.
    chrome = Path("/usr/lib/chromium/chromium") if chromium == Path("/usr/bin/chromium") else chromium
    release = dict(line.split("=", 1) for line in (jdk / "release").read_text().splitlines() if "=" in line)
    versions = dict(node=output("node", "--version"), python=platform.python_version(),
                    java=release["JAVA_VERSION"].strip('"'),
                    chromium=output(chromium, "--version").split()[1],
                    blood=output("blood", "--version").splitlines()[0],
                    clang=output("clang", "--version").splitlines()[0],
                    cc=output("cc", "-dumpfullversion", "-dumpversion"))
    files = dict(node=binary("node"), python=Path(sys.executable), java=java,
                 libjvm=jdk / "lib/server/libjvm.so", javaModules=jdk / "lib/modules",
                 chromiumLauncher=chromium, chromium=chrome, blood=binary("blood"),
                 clang=binary("clang"), cc=binary("cc"))
    return dict(versions=versions, fileSha256={k: sha(v) for k, v in files.items()})


def reports(folder):
    return {name: sha(folder / (name + ".json")) for name in REPORTS}


def capture(args):
    work = args.capture.resolve()
    kit = args.kit.resolve()
    dist = work / "dist"
    observations = reports(dist)
    node = read(dist / "node-ports.json")
    revision = git(work, "rev-parse", "HEAD")
    require(revision == node["revision"], "Measured checkout changed revision")
    require(not git(work, "status", "--porcelain", "--", *TREES, *DRIVERS),
            "Uncommitted build or driver sources")
    browser = work / args.browser_driver
    require(sha(browser) == sha(ROOT / BROWSER), "Browser driver differs from the published source")
    native = node["modules"]["native"]
    builds = ["dist/index.js", "dist/native.js", "dist/browser.js", "dist/siren-web.wasm",
              native["library"]["file"], native["fallback"]["file"]]
    artifacts = {name: sha(work / name) for name in builds}
    artifacts["bin/siren"] = sha(kit / "bin/siren")
    controls = {p.name: sha(p) for p in args.control}
    require(len(controls) == len(args.control), "Duplicate control script basename")
    toolchain = tools()
    toolchain["versions"]["playwrightCore"] = read(work / "node_modules/playwright-core/package.json")["version"]
    return dict(
        scope="Node isolation, Chromium first visits and headless resource panels. Excludes Trident.",
        evidence="Post-run file fingerprints and installed tools. No process trace or clean-room build attestation.",
        build=source(work, revision), browserDriver=dict(path=BROWSER, sha256=sha(browser)),
        observationsSha256=observations,
        workerDriverSha256={name: sha(kit / name) for name in WORKERS},
        localControlSha256=controls, toolchain=toolchain, sirenBuildSha256=artifacts)


def check(report, data):
    require(report["observationsSha256"] == reports(data), "Raw timing report changed")
    require(set(report["workerDriverSha256"]) == set(WORKERS), "Incomplete worker manifest")
    node = read(data / "node-ports.json")
    page = read(data / "first-visit.json")
    versions = report["toolchain"]["versions"]
    require(versions["node"] == node["node"], "Node version mismatch")
    require(versions["chromium"] == page["browser"], "Chromium version mismatch")
    require(source(ROOT, node["revision"]) == report["build"], "Build or driver mismatch")
    require(report["browserDriver"] == dict(path=BROWSER, sha256=sha(ROOT / BROWSER)),
            "Browser driver changed")
    builds = report["sirenBuildSha256"]
    for name, key in [("siren", "dist/index.js"), ("stream", "dist/browser.js"),
                      ("siren-web.wasm", "dist/siren-web.wasm")]:
        require(page["sizes"][name]["sha256"] == builds[key], "Browser artifact mismatch " + key)
    native = node["modules"]["native"]
    for asset in [node["modules"]["siren"], native, native["library"], native["fallback"]]:
        require(asset["digest"] == builds[asset["file"]], "Node artifact mismatch " + asset["file"])
    for name in PANELS:
        panel = read(data / (name + ".json"))
        require(versions["node"] == panel["node"], "Wrong Node runtime " + name)
        for key, module in [("Pele", "pele"), ("Ondine", "ondine")]:
            files = panel["engines"][key]["files"]
            require(files[0]["sha256"] == node["modules"][module]["digest"], "Node entry mismatch " + key)
        ondine = panel["engines"]["Ondine"]["files"]
        require(ondine[-1]["sha256"] == node["modules"]["ondine"]["library"]["digest"], "WASM mismatch")
        for key in ["Siren", "Addon", "Blood"]:
            prefix = "bin/" if key == "Blood" else "dist/"
            for row in panel["engines"][key]["files"]:
                require(row["sha256"] == builds[prefix + row["file"]], "Panel mismatch " + key)


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("--capture", type=Path)
    cli.add_argument("--kit", type=Path)
    cli.add_argument("--browser-driver", default=BROWSER)
    cli.add_argument("--control", type=Path, action="append", default=[])
    cli.add_argument("--data", type=Path, default=ROOT / "docs/data/performance")
    args = cli.parse_args()
    if args.capture:
        if not args.kit:
            cli.error("--capture needs --kit")
        report = capture(args)
        check(report, args.capture / "dist")
        print(json.dumps(report, indent=2))
    else:
        check(read(args.data / "timing-provenance.json"), args.data)
        print("Checked Git sources and Siren artifact links against the five benchmark reports.")


if __name__ == "__main__":
    main()
