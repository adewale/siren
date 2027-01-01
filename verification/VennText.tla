---- MODULE VennText ----
EXTENDS Naturals
CONSTANTS Reset, Limit
VARIABLES count, prior, current, written, target
vars == <<count,prior,current,written,target>>
Regions == {"A","B","A|B"}
Init ==
    /\ count = 0
    /\ prior = ""
    /\ current = ""
    /\ written = ""
    /\ target = ""
Set(r) ==
    /\ prior' = r
    /\ current' = r
    /\ UNCHANGED <<written,target>>
Style ==
    /\ prior' = ""
    /\ current' = IF Reset THEN "" ELSE current
    /\ UNCHANGED <<written,target>>
Indented(r) ==
    /\ written' = IF current = "" THEN r ELSE current
    /\ target' = IF prior = "" THEN r ELSE prior
    /\ UNCHANGED <<current,prior>>
Explicit(r) ==
    /\ written' = r
    /\ target' = r
    /\ prior' = ""
    /\ current' = ""
Skip == UNCHANGED <<current,prior,written,target>>
Next ==
    /\ count < Limit
    /\ count' = count+1
    /\ Style \/ Skip \/ \E r \in Regions : Set(r) \/ Indented(r) \/ Explicit(r)
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ count \in 0..Limit
    /\ prior \in Regions \cup {""}
    /\ current \in Regions \cup {""}
    /\ written \in Regions \cup {""}
    /\ target \in Regions \cup {""}
CorrectOwner == written = target
====
