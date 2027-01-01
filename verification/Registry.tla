---- MODULE Registry ----
EXTENDS Naturals
CONSTANT Capture
VARIABLES current, running, owner, rendered, expected
vars == <<current, running, owner, rendered, expected>>
Init == /\ current = 1 /\ running = 0 /\ owner = 0
        /\ rendered = 0 /\ expected = 0
Register ==
    /\ current' \in 1..3
    /\ UNCHANGED <<running,owner,rendered,expected>>
BeginParse ==
    /\ running = 0 /\ running' = current
    /\ UNCHANGED <<current,owner,rendered,expected>>
Commit ==
    /\ running # 0 /\ owner' = running /\ running' = 0
    /\ UNCHANGED <<current,rendered,expected>>
Reject ==
    /\ running # 0 /\ running' = 0
    /\ UNCHANGED <<current,owner,rendered,expected>>
Draw ==
    /\ owner # 0
    /\ rendered' = IF Capture THEN owner ELSE current
    /\ expected' = owner
    /\ UNCHANGED <<current,owner,running>>
Next == Register \/ BeginParse \/ Commit \/ Reject \/ Draw
Spec == Init /\ [][Next]_vars
Bound == rendered = expected
====
