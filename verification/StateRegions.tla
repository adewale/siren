---- MODULE StateRegions ----
EXTENDS Naturals, FiniteSets

CONSTANTS Deferred, Scopes
VARIABLES phase, explicit, tails
vars == <<phase, explicit, tails>>
NextId == Cardinality(explicit) + Cardinality(tails) + 1

Init ==
    /\ phase = "parse"
    /\ explicit = {}
    /\ tails = {}

\* state_regions pass 1. One separator per scope in this finite model.
Separator ==
    /\ phase = "parse"
    /\ Cardinality(explicit) < Scopes
    /\ explicit' = explicit \cup {NextId}
    /\ UNCHANGED tails
    /\ phase' = "close"

\* The old transformation allocated one more ID at each closing brace.
\* Pele defers this suffix until all lexical IDs have been reserved.
Close ==
    /\ phase = "close"
    /\ tails' = IF Deferred THEN tails ELSE tails \cup {NextId}
    /\ UNCHANGED explicit
    /\ phase' = IF Cardinality(explicit) = Scopes THEN "expand" ELSE "parse"

\* state_regions pass 2. Suffix IDs belong to owners in declaration order.
Expand ==
    /\ phase = "expand"
    /\ Cardinality(tails) < Scopes
    /\ tails' = tails \cup {NextId}
    /\ UNCHANGED <<phase, explicit>>

Next == Separator \/ Close \/ Expand
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ phase \in {"parse","close","expand"}
    /\ explicit \subseteq 1..(2 * Scopes)
    /\ tails \subseteq 1..(2 * Scopes)
Distinct ==
    /\ explicit \cap tails = {}
    /\ explicit \cup tails = 1..(NextId - 1)
ExplicitFirst == \A i \in explicit: \A j \in tails: i < j
====
