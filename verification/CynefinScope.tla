---- MODULE CynefinScope ----
EXTENDS Naturals
CONSTANTS Limit, Close
VARIABLES step, active, last, valid
vars == <<step,active,last,valid>>
Init == /\ step = 0
        /\ active = ""
        /\ last = ""
        /\ valid = TRUE
Start(domain) ==
    /\ active' = domain
    /\ last' = domain
    /\ UNCHANGED valid
Title ==
    /\ active' = IF Close THEN "" ELSE active
    /\ last' = ""
    /\ UNCHANGED valid
Transition ==
    /\ active' = ""
    /\ last' = ""
    /\ UNCHANGED valid
Item ==
    /\ valid' = (active = last)
    /\ UNCHANGED <<active,last>>
Next ==
    /\ step < Limit
    /\ step' = step+1
    /\ (Start("clear") \/ Start("complex") \/ Title \/ Transition \/ Item)
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ step \in 0..Limit
    /\ active \in {"","clear","complex"}
    /\ last \in {"","clear","complex"}
    /\ valid \in BOOLEAN
DomainOwnership == valid
====
