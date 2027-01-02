"""Create the capability-free source package using only Python's standard library."""
import gzip
import hashlib
from pathlib import Path
import re
import tarfile

root = Path(__file__).resolve().parents[1]
version = re.search(r'version:\s*"([^"]+)"', (root / "package.blood").read_text())[1]
name = f"siren-{version}-blood"
archive = root / "dist" / (name + ".tar.gz")
archive.parent.mkdir(exist_ok=True)
inputs = [root / file for file in ("package.blood", "SPEC.md", "LICENSE", "LICENSE.pele",
                                   "LICENSE.blood.txt", "UNICODE-LICENSE.txt")]
inputs.extend(sorted((root / "src").rglob("*.blood")))
with archive.open("wb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb", mtime=0) as compressed:
    with tarfile.open(mode="w", fileobj=compressed) as bundle:
        for path in inputs:
            item = tarfile.TarInfo(f"siren/{path.relative_to(root).as_posix()}")
            item.size = path.stat().st_size
            item.mode = 0o644
            with path.open("rb") as content:
                bundle.addfile(item, content)
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
archive.with_suffix(".gz.sha256").write_text(f"{digest}  {archive.name}\n")
print(archive, digest)
