"""Build, test and package the native Siren command for this host."""
import gzip
import hashlib
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
PROGRAM = "siren.exe" if sys.platform == "win32" else "siren"


def build(folder):
    # The consumer sees only the core package. Build the command from the
    # same source snapshot, without an npm tree or a reference checkout.
    (folder / "siren").mkdir()
    shutil.copyfile(ROOT / "package.blood", folder / "siren/package.blood")
    shutil.copytree(ROOT / "src", folder / "siren/src")
    shutil.copytree(ROOT / "consumer", folder / "consumer")
    toolchain = re.search(r'toolchain:\s*"([^"]+)"', (ROOT / "workspace.blood").read_text())[1]
    (folder / "workspace.blood").write_text(
        f'Workspace {{ toolchain: "{toolchain}", members: ["siren", "consumer"] }}\n'
    )
    subprocess.run(["blood", "test", "consumer", "--engine", "native"], cwd=folder, check=True)
    shutil.copytree(ROOT / "cli", folder / "cli")
    (folder / "workspace.blood").write_text(
        f'Workspace {{ toolchain: "{toolchain}", members: ["siren", "consumer", "cli"] }}\n'
    )
    (folder / "bin").mkdir()
    binary = folder / "bin" / PROGRAM
    subprocess.run(["blood", "build", "siren_cli.main", "--release", "-o", binary],
                   cwd=folder, check=True)
    return binary


def package(stage, binary):
    version = subprocess.check_output([binary, "--version"], text=True).strip()
    declared = re.search(r'version:\s*"([^"]+)"', (ROOT / "package.blood").read_text())[1]
    if version != declared:
        raise SystemExit(f"The binary reports {version}, expected {declared}")
    system = platform.system().lower()
    arch = platform.machine().lower()
    arch = {"amd64": "x86_64", "aarch64": "arm64"}.get(arch, arch)
    name = f"siren-{version}-{system}-{arch}"
    archive = stage / (name + ".tar.gz")
    files = [binary, ROOT / "docs/CLI.md", ROOT / "LICENSE", ROOT / "LICENSE.pele",
             ROOT / "LICENSE.blood.txt", ROOT / "UNICODE-LICENSE.txt"]
    # Preserve executable bits, but keep local paths, timestamps and owners
    # out of the distribution.
    with archive.open("wb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb", mtime=0) as out:
        with tarfile.open(mode="w", fileobj=out) as bundle:
            for path in files:
                item = tarfile.TarInfo(f"{name}/{path.name}")
                item.size = path.stat().st_size
                item.mode = 0o755 if path == binary else 0o644
                with path.open("rb") as contents:
                    bundle.addfile(item, contents)

    with tarfile.open(archive) as bundle:
        bundle.extractall(stage, filter="data")
    subprocess.run([sys.executable, "-B", ROOT / "tests/cli.py", stage / name / PROGRAM],
                   cwd=stage, check=True)
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    checksum = stage / (archive.name + ".sha256")
    checksum.write_text(f"{digest}  {archive.name}\n", encoding="ascii")
    for path in (archive, checksum):
        path.replace(DIST / path.name)
    print(f"{digest}  {archive.name}")


if __name__ == "__main__":
    DIST.mkdir(exist_ok=True)
    with TemporaryDirectory() as workspace, TemporaryDirectory(dir=DIST) as stage:
        package(Path(stage), build(Path(workspace)))
