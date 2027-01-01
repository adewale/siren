# Shared work across render attempts

[The checked entry point](../src/limits.blood) owns a fresh budget cell.
Each copy of the optional work handle borrows that same cell. A charge
either subtracts its full amount or records the first exhausted resource.
Further charges fail without changing either counter. A renderer may still
hold an earlier successful candidate when a later attempt fails. The entry
point checks the cell before returning any candidate.

Independent reviews traced the transitions from fresh counters through
nested groups, ranking sweeps, routes, retries and failure. They found two
places to charge earlier. Rank spans now count before bend allocation and
the simpler flowchart fallback charges for its own nodes and edges. All
calls in one render are synchronous. There is no shared state between
renders. These are work units, not wall time, bytes or a hard memory bound.

The finite model allows up to three attempts with two units each of layout
and routing work. A charge can cost one to three units, including a single
oversized charge. The cumulative spend is a separate observation. Retry
stands for copying a handle into a new layout attempt or child. Once a
charge fails, more calls have no effect and no candidate can be published.
The model leaves out the parsers, drawing arithmetic and independent
input, output and edge quotas.

Everystate exhausted 108 states. The negative control gives each new
attempt a fresh budget. At depth 3 a one-unit layout charge followed by
a retry leaves two units remaining despite one already spent, violating
`BudgetConserved`. The [ledger properties](../src/limits_tests.blood)
and [entry point tests](../src/limits_api_tests.blood) check real copied
handles, rejected retries and isolation of subsequent renders.
