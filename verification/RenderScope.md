# Reentrant label callbacks

The browser factory enters a draw with an outer instance and a fresh slot table. A resolver or measurer can synchronously call render again. Siren allocates a different instance for that nested draw. On return the original table still owns each measured slot. A finally block clears the outer callback state on success or failure. An interrupted import also retires the interrupted instance.

The finite model tracks one outer call, one nested call and one representative slot per owner. Both success and a thrown exception can take the system back to idle. It omits sizes, allocator details, additional recursion and asynchronous host code. The six reachable states cover ownership and cleanup inside this bound.

The broken control shares the table, so Start followed by Nested violates Owner. In the [executable checks](../tests/features.mjs), a measurer renders again, a failing nested parser preserves its original error, and a resolver reuses one mutable object for two formulas. The latter caught a real lost update. A shallow snapshot preserves the first string and dimensions before asking about the second formula.
