# Prepared flow graphs

The browser binding can retain a decoded graph while it still owns the
WebAssembly instance that created it. A packet is immutable. Edits,
styles and layout options apply to a particular draw. The binding can fall
back to a single-use packet if preparation declines a graph.

[Blood](../src/diagrams/flow_handles.blood) owns a graph in a typed,
generation-tagged `std.hot` slot. The [host](../js/siren.mjs) supplies a
nonzero owner for each instance and keeps the integer handle private.
Both values matter. In two fresh instances of the same web build, the
first integer handles matched. Presenting the first pair to the second
instance failed both draw and release. A raw host must keep its owners
distinct. These values guard against stale references. A caller with
direct access to linear memory is trusted.

* Prepare validates the packet before publishing an idle slot. Retention
  requires at most 24,576 input bytes, 256 nodes, edges and groups combined,
  1,024 group memberships and the smaller of 8,192 bytes or four times the
  packet size in expanded styles.
* Taking a slot excludes another draw or release during a measurement
  callback. The owner check precedes all rendering. Every normal exit
  restores the slot, including invalid edits and buffer size retries.
* Release checks the owner and drops only an idle slot. A fresh occupant
  receives a new generation. An exception unwinding through WebAssembly
  retires the instance and its cache together.

The [finite model](FlowHandles.tla) explores one slot, two instances,
two generations each and callers retaining every earlier pair. It assumes
the runtime checks live generations, unique instance owners and synchronous
owner checks. It models rejected calls as no-ops, and allows replacement
during a draw. It checks ownership and exclusion across 28 distinct states.
It omits packet parsing, cache eviction order, pointer validity and output
bytes.

The negative configuration ignores the owner. Prepare on instance 1,
replace it, prepare on instance 2 and reuse the first token. `Owned` fails at
depth 5 with exit 12. Run `node tools/models.mjs` to check both configurations.
After building the web module, `node tests/flow-handles.mjs` exercises
actual ownership, reentry, byte equivalence and recovery after all 1,023
usable slots in Blood 0.0.30's freestanding table fill. The ordinary JS
cache uses a smaller limit.
