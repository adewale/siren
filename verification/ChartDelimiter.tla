---- MODULE ChartDelimiter ----
EXTENDS Naturals
CONSTANTS Limit, Shield
VARIABLES scope, count, split, outside
vars == <<scope,count,split,outside>>
Init ==
    /\ scope = "plain"
    /\ count = 0
    /\ split = 0
    /\ outside = 0
Quote ==
    /\ scope' = IF scope="plain" THEN "quoted" ELSE "plain"
    /\ UNCHANGED <<split,outside>>
Delimiter ==
    /\ split' = IF split=0 /\ (~Shield \/ scope="plain") THEN count+1 ELSE split
    /\ outside' = IF scope="plain" /\ outside=0 THEN count+1 ELSE outside
    /\ UNCHANGED scope
Next ==
    /\ count < Limit
    /\ count' = count+1
    /\ (Quote \/ Delimiter \/ UNCHANGED <<scope,split,outside>>)
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ count \in 0..Limit
    /\ scope \in {"plain","quoted"}
    /\ split \in 0..count /\ outside \in 0..count
QuoteAware == split=outside
====
