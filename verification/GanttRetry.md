# Gantt dependency retries

An independent review used the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

Each scheduling call has a fixed clock. A task starts unresolved, acquires a start date, and gets an end date once all required information is available. A reference list can already yield a date when its first known task is ready, even if later entries have no date yet. If another task is still waiting, Pele starts a new pass over the whole list. The process is synchronous. Skipping previously scheduled tasks during that retry can leave their provisional dates in the drawing.

The independent native reproducer used this input.

```
gantt
todayMarker off
A:a, 2024-01-01, 1d
B:b, after a d, 1d
C:c, after d, 1d
D:d, 2024-01-09, 1d
```

B initially used A while C waited for D. A stale B started at x = 110.95. With full retries the native build and pinned Pele both start B and C at x = 689.05 and give identical SVGs. A property test varies the date of D.

The Everystate model uses the same declaration order. It varies D's boundary from day 1 through day 8, keeps A's boundary on day 3 and checks both latest-end and earliest-start selection. The limit is eleven passes, though this dependency graph finishes in two. The model excludes cycles, duplicate identifiers, exclusions and date arithmetic. It checks only whether a retry refreshes the provisional choice.

Running `node_modules/.bin/everystate -json verification/GanttRetry.tla` checked 144 distinct states at depth 9. Adding `-config verification/GanttRetryBroken.cfg` skipped B during a retry. The `Fresh` invariant failed at depth 9 with exit 12. An earlier day 1 should have displaced day 3.
