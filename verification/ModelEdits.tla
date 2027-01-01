---- MODULE ModelEdits ----
EXTENDS Naturals
CONSTANT CheckOrder
VARIABLES labels, order, provider, pending, cache, drawnBy, shown, intended
vars == <<labels, order, provider, pending, cache, drawnBy, shown, intended>>

\* Two graph edges may have the same generated ID. The public model
\* was parsed under provider 1, with these distinct expansion ordinals.
original == <<1, 2>>
Init ==
    /\ labels = <<0, 0>>
    /\ order = original
    /\ provider = 1
    /\ pending = 0
    /\ cache = 0
    /\ drawnBy = 1
    /\ shown = labels
    /\ intended = labels

Edit(i) ==
    /\ labels' = [labels EXCEPT ![i] = 1 - @]
    /\ UNCHANGED <<order, provider, pending, cache, drawnBy, shown, intended>>
Reorder ==
    /\ order' = <<order[2], order[1]>>
    /\ UNCHANGED <<labels, provider, pending, cache, drawnBy, shown, intended>>

\* User edits precede the synchronous snapshot. Rejection leaves the
\* prior completed result alone. A valid draw retains the parsed provider.
Draw ==
    /\ CheckOrder => order = original
    /\ shown' = <<labels[order[1]], labels[order[2]]>>
    /\ intended' = labels
    /\ drawnBy' = 1
    /\ UNCHANGED <<labels, order, provider, pending, cache>>

\* One pending, cache-eligible source validation. A user callback can
\* replace the provider before the result and validation are committed.
Begin ==
    /\ pending = 0 /\ cache = 0
    /\ pending' = provider
    /\ UNCHANGED <<labels, order, provider, cache, drawnBy, shown, intended>>
Replace ==
    /\ provider = 1
    /\ provider' = 2
    /\ cache' = 0
    /\ UNCHANGED <<labels, order, pending, drawnBy, shown, intended>>
Finish(ok) ==
    /\ pending # 0
    /\ cache' = IF ok /\ pending = provider THEN pending ELSE cache
    /\ pending' = 0
    /\ UNCHANGED <<labels, order, provider, drawnBy, shown, intended>>

Next == Reorder \/ Draw \/ Begin \/ Replace
     \/ (\E i \in 1..2 : Edit(i))
     \/ (\E ok \in BOOLEAN : Finish(ok))
Spec == Init /\ [][Next]_vars
PreserveIdentity == shown = intended /\ drawnBy = 1
CurrentGeneration == cache = 0 \/ cache = provider
====
