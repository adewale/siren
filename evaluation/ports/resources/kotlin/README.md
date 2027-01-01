## Kotlin/JVM workers

Use OpenJDK 21, Bash, curl, GNU tar, sha256sum and unzip. From the root of the Siren checkout, start in a fresh scratch directory. The build checks the SHA-256 of each download and places both Kotlin compilers there. It needs no global Gradle or Kotlin installation.

```sh
export TZ=UTC
work=$(mktemp -d)
mkdir -p "$work/probes"
cp evaluation/ports/resources/kotlin/{Worker.kt,Tnorbye.kt,Reaziii.kt,kotlin.sh} "$work/probes/"
cd "$work"
bash probes/kotlin.sh
```

* [tnorbye/pele](https://github.com/tnorbye/pele/tree/298f9f93f9e8e167fd22d3db05433a3febf57ce2/pele-kotlin) ships its [1.13.0.1 renderer JAR](https://github.com/tnorbye/pele/releases/tag/kotlin-v1.13.0.1). Use Kotlin 2.4.21 and JVM target 17 for the driver. The library includes [three backports](https://github.com/tnorbye/pele/blob/298f9f93f9e8e167fd22d3db05433a3febf57ce2/pele-kotlin/BACKPORTS.md). The driver calls `pele.render` with `RenderOptions(now = 1768478400000.0)`.
* [Reaziii/pele_kotlin](https://github.com/Reaziii/pele_kotlin/tree/ed0b6d25e0293c62c9195b73e404e2e25682c7e7) is compiled without modifications from `src/main/kotlin` using the project's Kotlin 2.2.10 and JVM target 11. Its `Pele.render` receives `nowEpochMs = 1768478400000L` and [`SvgOutputMode.CSS_VARIABLES`](https://github.com/Reaziii/pele_kotlin/blob/ed0b6d25e0293c62c9195b73e404e2e25682c7e7/README.md#L13-L15) to compare with Pele's themeable SVG. The default flattens the palette.

Run `bin/tnorbye` or `bin/reaziii` with the same input framing as the native workers. In `--corpus` mode only the engine's typed `PeleError` becomes a zero-length result. Other failures abort. In `--verify` any rejection aborts. Without flags the worker loads all text first, performs three warm-up passes and measures seven passes on the same JVM. Each pass includes UTF-8 encoding of the SVG to count bytes. Startup time is outside the measured batches. Process peak memory includes the JVM and its compiler.

Each `lib/<name>` directory contains `renderer.jar`, `kotlin-stdlib.jar` and `probe.jar`. The first two are the renderer and runtime library payload. The last contains only the test driver. A JVM must also be installed. The files under `bin/` are launch scripts, so their size alone cannot represent either port.
