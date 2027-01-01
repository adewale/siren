---- MODULE SequenceFields ----
EXTENDS Naturals
CONSTANTS Limit, Restore
VARIABLES step, child, alias, wanted
vars == <<step,child,alias,wanted>>
Init == /\ step = 0
        /\ child = FALSE
        /\ alias = 0
        /\ wanted = 0
Enter ==
    /\ child' = TRUE
    /\ UNCHANGED <<alias,wanted>>
NestedAlias ==
    /\ child
    /\ UNCHANGED <<child,alias,wanted>>
SiblingAlias ==
    /\ wanted' = step+1
    /\ alias' = IF child /\ ~Restore THEN alias ELSE step+1
    /\ child' = IF Restore THEN FALSE ELSE child
Skip == UNCHANGED <<child,alias,wanted>>
Next ==
    /\ step < Limit
    /\ step' = step+1
    /\ (Enter \/ NestedAlias \/ SiblingAlias \/ Skip)
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ step \in 0..Limit
    /\ child \in BOOLEAN
    /\ alias \in 0..step
    /\ wanted \in 0..step
LastAlias == alias = wanted
====
