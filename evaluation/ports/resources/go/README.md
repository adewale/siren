# Three more Go workers

All three projects follow Pele 1.13.0. Each worker passes noon UTC on 15 January 2026. Run with TZ=UTC. Every call parses and draws the source through the public API. No postprocessing or prefix rewriting is applied.

* [Limu v0.6.0](https://github.com/firede/limu/tree/29b75c0437623a97c59b88e839e18ecd214dd1e6) returns a layout scene. The worker calls `limu.Layout` followed by the included `svg.Render(scene, nil)` backend. Its default SVG uses the project's own `limu-` prefix and CSS variables.
* [elvis972602/pele-go v0.3.0](https://github.com/elvis972602/pele-go/tree/e7dbd6e60672bf634677912f32ab7df7d349f450) registers every family via `all`. The worker calls `pele.Render` with the default themeable output. The optional enhanced and orthogonal flowchart settings remain off.
* [imuxin/pele-go](https://github.com/imuxin/pele-go/tree/9265974e0c16940d596befd7d8d68c60a0e65ec3) calls `pele.Render` with the default light theme. Only the core SVG package is required.

Use Go 1.27.3 on Linux x86-64. From an empty scratch directory, set `PROBE` to the absolute directory containing this README.

```sh
export TZ=UTC
curl -fsSL https://codeload.github.com/firede/limu/tar.gz/29b75c0437623a97c59b88e839e18ecd214dd1e6 -o limu.tgz
curl -fsSL https://codeload.github.com/elvis972602/pele-go/tar.gz/e7dbd6e60672bf634677912f32ab7df7d349f450 -o pele-go.tgz
curl -fsSL https://codeload.github.com/imuxin/pele-go/tar.gz/9265974e0c16940d596befd7d8d68c60a0e65ec3 -o imuxin.tgz
bash "$PROBE/build.sh" limu
bash "$PROBE/build.sh" elvis
bash "$PROBE/build.sh" imuxin
sha256sum bin/limu bin/elvis bin/imuxin
```

The script checks each archive SHA-256, extracts a fresh tree and compiles the stripped worker with module downloads disabled. The selected packages use only the standard library.

Input is a sequence of UTF-8 sources, each preceded by a little-endian unsigned 32-bit byte count. Close stdin after the last source. Each output frame uses the same encoding.

* `--corpus` emits one SVG frame per source. A documented `*diagram.Error` or `*pele.Error` emits an empty frame. Other errors, unexpected output or recovered panics emit an empty frame and a JSON line on stderr with a zero-based `index` and `fault`. Count those as faults. Reject truncated runs and unexpected stderr.
* `--verify` emits framed SVGs. Any rejection is fatal. Compare each hash to the recorded observation before timing.
* With no arguments, each worker reads the batch once, warms up three times and times seven passes with Go's monotonic clock. It checks total UTF-8 byte length on every pass, then writes one JSON object containing `times` in milliseconds and `bytes` per pass. The timed loop includes parsing, layout and SVG generation and excludes I/O.
