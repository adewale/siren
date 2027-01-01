# Oversized browser output

Three synchronous calls share one factory. Each has a unique document identifier. The header and ordinary output use a caller-owned buffer. When the SVG would overflow that buffer, Blood lends its completed string to the host callback, which decodes the bytes immediately. A call can fail on either side of the callback. The JS finally block discards any pending string before returning the instance to service, even if deallocation then traps.

The invariant requires that every completed call sees its own document. Disabling cleanup models a stale large result leaking into the next small diagram. The model allows either success or abort before cleanup. It abstracts strings to identifiers and assumes that callbacks which render recursively use another factory. It covers the negotiated path. Legacy binaries retain their resize loop.

The regression in [web.mjs](../tests/web.mjs) compares measurement calls on either side of 32 KiB, renders through a nested callback and checks the next successful render after an output limit error.
