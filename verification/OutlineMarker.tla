---- MODULE OutlineMarker ----
EXTENDS Naturals
CONSTANTS Limit, Protect
VARIABLES step, quoted, seen, expected
vars == <<step,quoted,seen,expected>>
Init ==
    /\ step = 0
    /\ quoted = FALSE
    /\ seen = 0
    /\ expected = 0
Quote ==
    /\ quoted' = ~quoted
    /\ UNCHANGED <<seen,expected>>
Marker ==
    /\ seen' = IF seen = 0 /\ (~quoted \/ ~Protect) THEN step+1 ELSE seen
    /\ expected' = IF quoted \/ expected # 0 THEN expected ELSE step+1
    /\ UNCHANGED quoted
Next ==
    /\ step < Limit
    /\ step' = step+1
    /\ (Quote \/ Marker \/ UNCHANGED <<quoted,seen,expected>>)
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ step \in 0..Limit
    /\ quoted \in BOOLEAN
    /\ seen \in 0..step
    /\ expected \in 0..step
OutsideLabel == seen = expected
====
