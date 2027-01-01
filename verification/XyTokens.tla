---- MODULE XyTokens ----
EXTENDS Naturals
CONSTANTS Restore, Limit
VARIABLES outer, inside, quoted, mode, tokens
vars == <<outer, inside, quoted, mode, tokens>>

Init ==
    /\ outer = "initial"
    /\ inside = FALSE
    /\ quoted = FALSE
    /\ mode = "initial"
    /\ tokens = 0

Inner(k) == IF k = "axis" THEN "categories" ELSE "points"
Begin(k) ==
    /\ outer = "initial"
    /\ outer' = k
    /\ mode' = k
    /\ UNCHANGED <<inside, quoted>>
Bracket ==
    /\ outer # "initial"
    /\ ~quoted
    /\ inside' = ~inside
    /\ mode' = IF inside THEN outer ELSE Inner(outer)
    /\ UNCHANGED <<outer, quoted>>
Quote ==
    /\ outer # "initial"
    /\ quoted' = ~quoted
    /\ mode' = IF quoted /\ ~Restore THEN outer ELSE mode
    /\ UNCHANGED <<outer, inside>>
Payload ==
    /\ outer # "initial"
    /\ UNCHANGED <<outer, inside, quoted, mode>>
Newline ==
    /\ ~inside
    /\ ~quoted
    /\ outer' = "initial"
    /\ mode' = "initial"
    /\ UNCHANGED <<inside, quoted>>

Next ==
    /\ tokens < Limit
    /\ tokens' = tokens + 1
    /\ (Begin("axis") \/ Begin("series") \/ Bracket \/ Quote \/ Payload \/ Newline)
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ outer \in {"initial","series","axis"}
    /\ mode \in {"initial","series","axis","categories","points"}
    /\ quoted \in BOOLEAN
    /\ inside \in BOOLEAN
    /\ tokens \in 0..Limit
ModeMatchesScope == mode = IF inside THEN Inner(outer) ELSE outer
====
