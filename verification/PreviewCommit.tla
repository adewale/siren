---- MODULE PreviewCommit ----
EXTENDS Naturals
CONSTANT Late
VARIABLES phase, slot, completed, nested
vars == <<phase,slot,completed,nested>>

Init == /\ phase = "idle" /\ slot = 0 /\ completed = FALSE /\ nested = FALSE
\* JS receives the outer ABI buffer. Link policy and output limits can fail.
Receive ==
    /\ phase = "idle" /\ phase' = "project"
    /\ slot' = IF Late THEN 0 ELSE 1
    /\ UNCHANGED <<completed,nested>>
\* A property getter can finish a nested draw before the outer one.
Nested ==
    /\ phase = "project" /\ ~nested /\ nested' = TRUE
    /\ slot' = 2 /\ UNCHANGED <<phase,completed>>
Finish(success) ==
    /\ phase = "project" /\ phase' = "done"
    /\ completed' = success
    /\ slot' = IF Late /\ success /\ slot = 0 THEN 1 ELSE slot
    /\ UNCHANGED nested
Next == Receive \/ Nested \/ Finish(TRUE) \/ Finish(FALSE)
Spec == Init /\ [][Next]_vars
TypeOK == /\ phase \in {"idle","project","done"} /\ slot \in 0..2
          /\ completed \in BOOLEAN /\ nested \in BOOLEAN
CompleteOnly == /\ (slot = 1 => completed) /\ (nested => slot = 2)
====
