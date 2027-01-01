---- MODULE SequenceBox ----
EXTENDS Naturals
CONSTANT Guard
VARIABLES current, opened, owner, seen, rejected
vars == <<current,opened,owner,seen,rejected>>
Init ==
    /\ current = 0 /\ opened = 0 /\ owner = 0
    /\ seen = {} /\ rejected = FALSE
Open ==
    /\ current = 0 /\ opened < 3
    /\ opened' = opened + 1 /\ current' = opened'
    /\ UNCHANGED <<owner,seen,rejected>>
Close ==
    /\ current # 0 /\ current' = 0
    /\ UNCHANGED <<opened,owner,seen,rejected>>
Declare ==
    /\ LET conflict == current # 0 /\ owner # 0 /\ owner # current
       IN  /\ rejected' = (Guard /\ conflict)
           /\ seen' = IF rejected' \/ current = 0 THEN seen ELSE seen \cup {current}
           /\ owner' = IF rejected' \/ owner # 0 THEN owner ELSE current
    /\ UNCHANGED <<opened,current>>
Next == ~rejected /\ (Open \/ Close \/ Declare)
Spec == Init /\ [][Next]_vars
Exclusive ==
    /\ seen = (IF owner = 0 THEN {} ELSE {owner})
    /\ owner \in 0..opened
====
