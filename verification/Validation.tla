---- MODULE Validation ----
EXTENDS Naturals
CONSTANT Invalidate
VARIABLES provider, cached, actual, expected
vars == <<provider, cached, actual, expected>>

\* One source. 1 is the built-in provider. 2 represents a replacement.
\* Retain only successful default built-in validations. Parsed model identity
\* is a separate property of Registry.
Init == /\ provider = 1 /\ cached = 0 /\ actual = 0 /\ expected = 0
Register ==
    /\ provider' = 2
    /\ cached' = IF Invalidate THEN 0 ELSE cached
    /\ UNCHANGED <<actual,expected>>
DefaultDraw ==
    /\ actual' = IF cached = 0 THEN provider ELSE cached
    /\ expected' = provider
    /\ cached' = IF provider = 1 THEN 1 ELSE cached
    /\ UNCHANGED provider
OverrideDraw ==
    /\ actual' = provider /\ expected' = provider
    /\ UNCHANGED <<provider,cached>>
Evict ==
    /\ cached' = 0
    /\ UNCHANGED <<provider,actual,expected>>
Next == Register \/ DefaultDraw \/ OverrideDraw \/ Evict
Spec == Init /\ [][Next]_vars
Current == actual = expected
====
