---- MODULE FlowHandles ----
EXTENDS Naturals
CONSTANT CheckOwner
VARIABLES instance, slot, generation, issued, lease, lost
vars == <<instance, slot, generation, issued, lease, lost>>

Owners == 1..2
Generations == 1..2
Tokens == Owners \X Generations
None == <<0,0>>
Current == <<instance,generation>>
Init ==
    /\ instance = 1 /\ generation = 0 /\ slot = "empty"
    /\ issued = {} /\ lease = None /\ lost = FALSE

\* One generation-tagged slot. Stale callers remember every prior token.
Prepare ==
    /\ slot = "empty" /\ generation < 2
    /\ generation' = generation + 1 /\ slot' = "ready"
    /\ issued' = issued \cup {<<instance,generation+1>>}
    /\ UNCHANGED <<instance,lease,lost>>

\* Reentrant calls fail if the outer draw holds this slot. A mismatched
\* owner is checked while taken and put back before any callback.
Use(t,drop) ==
    /\ t \in issued
    /\ LET accepted == slot = "ready" /\ t[2] = generation /\ (CheckOwner => t[1] = instance)
       IN /\ slot' = IF accepted THEN (IF drop THEN "empty" ELSE "drawing") ELSE slot
          /\ lease' = IF accepted /\ ~drop THEN t ELSE lease
          /\ lost' = lost \/ (accepted /\ t # Current)
    /\ UNCHANGED <<instance,generation,issued>>

\* Both successful and failed draws return the lease on a normal exit.
Return ==
    /\ slot = "drawing" /\ slot' = "ready" /\ lease' = None
    /\ UNCHANGED <<instance,generation,issued,lost>>

\* A trap or an exception unwinding through Canvas retires the entire
\* instance. A new instance may reuse the first slot's generation.
Replace ==
    /\ instance = 1 /\ instance' = 2
    /\ slot' = "empty" /\ generation' = 0 /\ lease' = None
    /\ UNCHANGED <<issued,lost>>

Next == Prepare \/ Return \/ Replace \/ (\E t \in issued, d \in BOOLEAN : Use(t,d))
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ instance \in Owners /\ generation \in 0..2
    /\ slot \in {"empty","ready","drawing"} /\ issued \subseteq Tokens
    /\ lease \in Tokens \cup {None} /\ lost \in BOOLEAN
Owned ==
    /\ ~lost
    /\ slot # "empty" => Current \in issued
    /\ lease = IF slot = "drawing" THEN Current ELSE None
====
