---- MODULE BlockVisibility ----
EXTENDS Naturals
CONSTANTS Reconcile, Limit
VARIABLES phase, root, child, visible, edits
vars == <<phase, root, child, visible, edits>>

\* Parse a nested composite A > B > X. A leaf redeclaration can occur
\* after either composite closes, before grid measurement starts.
Init ==
    /\ phase = "declared"
    /\ root = "group"
    /\ child = "group"
    /\ visible = {1, 2}
    /\ edits = 0

Retype(k, kind) ==
    /\ phase = "declared"
    /\ edits < Limit
    /\ edits' = edits+1
    /\ root' = IF k = 1 THEN kind ELSE root
    /\ child' = IF k = 2 THEN kind ELSE child
    /\ UNCHANGED <<phase, visible>>

Reachable ==
    IF root = "leaf" THEN {}
    ELSE IF child = "leaf" THEN {1}
    ELSE {1, 2}

Measure ==
    /\ phase = "declared"
    /\ phase' = "layout"
    /\ visible' = IF Reconcile THEN Reachable ELSE visible
    /\ UNCHANGED <<root, child, edits>>

Emit ==
    /\ phase = "layout"
    /\ phase' = "drawn"
    /\ UNCHANGED <<root, child, visible, edits>>

Next == Measure \/ Emit \/ (\E k \in {1,2}, kind \in {"group", "leaf"}: Retype(k,kind))
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ phase \in {"declared", "layout", "drawn"}
    /\ root \in {"group","leaf"}
    /\ child \in {"group","leaf"}
    /\ visible \subseteq {1,2}
    /\ edits \in 0..Limit

NoOrphan == phase = "declared" \/ visible = Reachable
====
