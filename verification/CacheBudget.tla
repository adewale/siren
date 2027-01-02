---- MODULE CacheBudget ----
EXTENDS Naturals
CONSTANT Guard
VARIABLES generation, budget, pending, saved, bytes
vars == <<generation,budget,pending,saved,bytes>>
\* Zero denotes absent. One entry of cost two can be pending in an
\* outer draw and published by a nested call before projection finishes.
Init == /\ generation = 1 /\ budget = 2 /\ pending = 0 /\ saved = 0 /\ bytes = 0
Stage == /\ pending = 0 /\ saved = 0 /\ budget >= 2
         /\ pending' = generation
         /\ UNCHANGED <<generation,budget,saved,bytes>>
Nested == /\ saved = 0 /\ budget >= 2
          /\ saved' = generation /\ bytes' = bytes + 2
          /\ UNCHANGED <<generation,budget,pending>>
Clear(n) == /\ generation < 3 /\ generation' = generation + 1
            /\ saved' = 0 /\ bytes' = 0 /\ budget' = n
            /\ UNCHANGED pending
Finish == /\ pending # 0 /\ pending' = 0
          /\ IF (~Guard \/ pending = generation) /\ saved = 0 /\ budget >= 2
             THEN saved' = pending /\ bytes' = bytes + 2
             ELSE UNCHANGED <<saved,bytes>>
          /\ UNCHANGED <<generation,budget>>
Next == Stage \/ Finish \/ Nested \/ (\E n \in 0..2: Clear(n))
Spec == Init /\ [][Next]_vars
Accounting == /\ bytes <= budget /\ bytes = (IF saved = 0 THEN 0 ELSE 2)
Fresh == saved = 0 \/ saved = generation
====
