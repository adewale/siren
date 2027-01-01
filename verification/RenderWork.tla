---- MODULE RenderWork ----
EXTENDS Naturals
CONSTANT Shared
VARIABLES trial, left, spent, failure, first, published
vars == <<trial, left, spent, failure, first, published>>
Kinds == {"layout", "routing"}
Fresh == [k \in Kinds |-> 2]

Init ==
    /\ trial = 1
    /\ left = Fresh
    /\ spent = [k \in Kinds |-> 0]
    /\ failure = "none"
    /\ first = "none"
    /\ published = FALSE

Charge(k, amount) ==
    /\ ~published
    /\ failure = "none"
    /\ UNCHANGED <<trial, published>>
    /\ IF left[k] >= amount
       THEN /\ left' = [left EXCEPT ![k] = @ - amount]
            /\ spent' = [spent EXCEPT ![k] = @ + amount]
            /\ UNCHANGED <<failure, first>>
       ELSE /\ failure' = k
            /\ first' = IF first = "none" THEN k ELSE first
            /\ UNCHANGED <<left, spent>>

Retry ==
    /\ ~published
    /\ trial < 3
    /\ trial' = trial + 1
    /\ left' = IF Shared THEN left ELSE Fresh
    /\ failure' = IF Shared THEN failure ELSE "none"
    /\ UNCHANGED <<spent, first, published>>

Publish ==
    /\ ~published
    /\ failure = "none"
    /\ published' = TRUE
    /\ UNCHANGED <<trial, left, spent, failure, first>>

Next == Retry \/ Publish \/ (\E k \in Kinds, n \in 1..3 : Charge(k,n))
Spec == Init /\ [][Next]_vars
BudgetConserved == \A k \in Kinds : spent[k] + left[k] = 2
FirstFailure == (first = failure) /\ (published => first = "none")
====
