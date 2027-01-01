# Vijay native Rust worker

Uses the `pele-rs` 0.3.0 library from [vijayksingh/pele-rs](https://github.com/vijayksingh/pele-rs/tree/37e044be98ea91431ac4f3f4de78bd1f55e9f4c8) with upstream's declared Pele 1.6.0 baseline. The included build script checks the source archive SHA-256 and uses the worker's locked dependencies. Tested with x86-64 Linux, rustc and Cargo 1.99.1, GCC 14.2 and GNU ld. Rebuild from an empty scratch directory.

```sh
export SIREN=/absolute/path/to/siren PROBE=/absolute/path/to/this/kit TZ=UTC
FETCH_ONLY=1 bash "$PROBE/build.sh" vijay
bash "$PROBE/build.sh" vijay
```

Each fresh process creates one built-in engine. Each input calls `Engine::render_source` with built-in metrics, default SVG theme and `now` set to 1768478400000 ms. The link-time clock shim fixes wall time while leaving the monotonic timer alone.

Feed stdin UTF-8 sources, each preceded by its byte length as a little-endian u32. With `--corpus`, stdout returns a frame per input containing the original SVG or an empty frame for a render error. Panics abort the process. With `--verify` any rejected input fails the run. With no arguments the worker reads the complete workload first, renders three warmup and seven measured passes, checks every total UTF-8 byte length for stability and prints JSON with `times` in milliseconds and `bytes` per pass.
