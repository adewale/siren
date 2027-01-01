---- MODULE CliOutput ----
EXTENDS Naturals
CONSTANT Exclusive
VARIABLES phase, owner
vars == <<phase, owner>>
Writers == 1..2
Init ==
    /\ phase = [i \in Writers |-> "input"]
    /\ owner \in {0, 3}

Prepare(i) ==
    /\ phase[i] = "input"
    /\ phase' = [phase EXCEPT ![i] = "render"]
    /\ UNCHANGED owner

Reject(i) ==
    /\ phase[i] \in {"input", "render"}
    /\ phase' = [phase EXCEPT ![i] = "rejected"]
    /\ UNCHANGED owner

Rendered(i) ==
    /\ phase[i] = "render"
    /\ phase' = [phase EXCEPT ![i] = IF owner = 0 THEN "ready" ELSE "exists"]
    /\ UNCHANGED owner

Create(i) ==
    /\ phase[i] = "ready"
    /\ IF Exclusive /\ owner # 0
       THEN /\ phase' = [phase EXCEPT ![i] = "exists"]
            /\ UNCHANGED owner
       ELSE /\ phase' = [phase EXCEPT ![i] = "writing"]
            /\ owner' = i

Finish(i) ==
    /\ phase[i] = "writing"
    /\ \E result \in {"complete", "interrupted"} :
           phase' = [phase EXCEPT ![i] = result]
    /\ UNCHANGED owner

Next == \E i \in Writers : Prepare(i) \/ Reject(i) \/ Rendered(i) \/ Create(i) \/ Finish(i)
Spec == Init /\ [][Next]_vars
NoClobber == \A i \in Writers :
    (phase[i] \in {"writing", "complete", "interrupted"}) <=> (owner = i)
====
