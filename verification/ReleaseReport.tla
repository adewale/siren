---- MODULE ReleaseReport ----
EXTENDS Naturals
CONSTANT Guard
VARIABLES phase, current
workers == 1..2
vars == <<phase,current>>
Init == /\ phase = [w \in workers |-> "staging"]
        /\ current = 0

\* Isolated candidate checkout, diff, native draw and release comparison.
Stage(w) ==
    /\ phase[w] = "staging"
    /\ phase' = [phase EXCEPT ![w] = "compared"]
    /\ UNCHANGED current

\* The final checkout verification and pin hash comparison succeeded.
Verify(w) ==
    /\ phase[w] = "compared"
    /\ phase' = [phase EXCEPT ![w] = "verified"]
    /\ UNCHANGED current

\* An error (including a changed pin) must not publish a partial run.
Fail(w) ==
    /\ phase[w] \in {"staging","compared","verified"}
    /\ phase' = [phase EXCEPT ![w] = "failed"]
    /\ UNCHANGED current

\* mv publishes the report with its immutable run directory.
Publish(w) ==
    /\ IF Guard THEN phase[w] = "verified" ELSE phase[w] = "compared"
    /\ phase' = [phase EXCEPT ![w] = IF @ = "verified" THEN "complete" ELSE "partial"]
    /\ current' = w

Next == \E w \in workers : Stage(w) \/ Verify(w) \/ Fail(w) \/ Publish(w)
Spec == Init /\ [][Next]_vars
TypeOK == /\ current \in 0..2
          /\ phase \in [workers -> {"staging","compared","verified","failed","complete","partial"}]
CompleteOnly == current = 0 \/ phase[current] = "complete"
====
