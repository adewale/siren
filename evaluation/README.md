# Evaluation

See [measured results](RESULTS.md). For the independent Siren implementation use the [Pele and Mermaid comparisons](../reference/README.md) and the native comparison below. Other experiments here describe earlier ports, JS models and delivery variants. Reproduce them with their historical checkout. The last checkout before the independent API was [8d352de](https://github.com/adewale/siren/tree/8d352de134c65ef95a4d63594e98f416e9b2c3fc/evaluation).

## Native Blood comparison

Use Linux, Python 3.10+, Blood 0.0.30, Clang, a C compiler, Git and GNU strip. Install the pinned [reference checkout](../reference/README.md) first. No npm package runs inside either timed worker.

```sh
git clone --depth 1 --branch v0.0.30 https://github.com/anomalyco/blood.git .cache/blood-30
mkdir -p dist
cc -O2 evaluation/ports/resources/peak.c -o dist/peak
python3 -B evaluation/mermaid.py --out dist/blood-peer --measure dist/peak
```

Omit `--measure dist/peak` for coverage only. The script stages the working tree's library and records its source hash. Use `--revision HEAD` to stage a committed independent-library build. To time an earlier verification in a quiet environment run `python3 -B evaluation/mermaid-speed.py` from the same sources. Both invocations can take `--blood-src /path/to/blood` for a checkout with the exact v0.0.30 tag.

* `results.json` requires the original 522 inputs, exact packaged peer responses and valid SVG output for all 522 Siren examples. Validity means XML with finite positive dimensions and viewBox extents. Inspect layout, labels, semantics and accessibility separately.
* [balanced.json](mermaid/balanced.json) supplies a second locked panel for flowchart, sequence, class, state and pie. Each family has one accepted and one malformed example drawn from the [Blood v0.0.30 package tests](https://github.com/anomalyco/blood/tree/v0.0.30/pkg/mermaid), plus four independently written inputs. A wrong decision aborts timing. See [the Blood notice](../LICENSE.blood.txt).
* `timing.json` retains the fixed 149 input IDs in [the historical record](mermaid/timing.json). The balanced group contains all 25 valid inputs. Each also gets a same-engine noise control. Additional results split the balanced group by family. Never recalculate the intersection to drop a failed case.
* The workers are separate full native applications. They use the same framing, release profile, timer and byte-count consumption. Verify each output against its own renderer first. Each of eight paired rounds starts fresh processes, shuffles input order identically, alternates renderer order within pairs and keeps seven passes after three warmups. The paired ratio divides Siren's per-round median by the peer's, then takes the median of those ratios. A value below one favors Siren. The same-engine samples show how much variability could affect the comparison.
* Linux peak RSS includes process startup. Executable size includes the stripped probe. The separate single-input process measurements include launch, pipes and one full drawing and use warm filesystem caches. These are native workloads, independent of npm download, WebAssembly compilation or browser behavior.
