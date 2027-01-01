---- MODULE SpatialRows ----
EXTENDS Naturals, Sequences

CONSTANTS PreserveFallback, Limit
VARIABLES claims, rows, active
vars == <<claims, rows, active>>

Keys == 0..2
Ranges == {q \in [lo: Keys, hi: Keys] : q.lo <= q.hi}
Touches(q, y) == q.lo <= y /\ y <= q.hi

Init ==
    /\ claims = <<>>
    /\ rows = [y \in Keys |-> <<>>]
    /\ active = TRUE

Claim(q) ==
    /\ Len(claims) < Limit
    /\ claims' = Append(claims, q)
    /\ active' = active /\ (PreserveFallback => q.hi - q.lo <= 1)
    /\ rows' = [y \in Keys |->
          IF active' /\ q.hi - q.lo <= 1 /\ Touches(q,y)
          THEN Append(rows[y],Len(claims)+1) ELSE rows[y]]

Next == \E q \in Ranges : Claim(q)
Spec == Init /\ [][Next]_vars

\* A query either enumerates the row or scans all claims directly.
Complete ==
    active => \A y \in Keys :
       /\ \A i \in 1..Len(claims) :
             Touches(claims[i],y) <=> (\E k \in 1..Len(rows[y]) : rows[y][k] = i)
       /\ \A k \in 2..Len(rows[y]) : rows[y][k-1] < rows[y][k]
====
