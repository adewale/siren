---- MODULE AgentMembership ----
EXTENDS Naturals
CONSTANT Guard
VARIABLES claim, globalTask, folded, parent, nextFrame, target
vars == <<claim, globalTask, folded, parent, nextFrame, target>>
Groups == 1..3
Nodes == 1..4
\* Index zero denotes the root. Task 4 cannot contain other nodes.
\* A claim is the winning (first closed) frame for a node.
Init ==
    /\ claim \in [Nodes -> 0..3]
    /\ \A n \in Nodes : claim[n] # n
    /\ globalTask \in BOOLEAN
    /\ folded \in SUBSET Groups
    /\ parent = [n \in 0..4 |-> 0]
    /\ nextFrame = 3
    /\ target = 0

Ancestor(g, n) ==
    n = parent[g] \/ n = parent[parent[g]] \/ n = parent[parent[parent[g]]]

Install ==
    /\ nextFrame > 0
    /\ parent' = [n \in 0..4 |->
        IF n = 0 THEN 0
        ELSE IF claim[n] = nextFrame /\ ~(n = 4 /\ globalTask) /\
                ~(Guard /\ Ancestor(nextFrame,n))
             THEN nextFrame ELSE parent[n]]
    /\ nextFrame' = nextFrame - 1
    /\ UNCHANGED <<claim, globalTask, folded, target>>

Resolve ==
    /\ nextFrame = 0
    /\ target = 0
    /\ target' = LET p == parent[4]
                     q == parent[p]
                     r == parent[q]
                 IN IF r \in folded THEN r ELSE IF q \in folded THEN q
                    ELSE IF p \in folded THEN p ELSE 4
    /\ UNCHANGED <<claim, globalTask, folded, parent, nextFrame>>

Next == Install \/ Resolve
Spec == Init /\ [][Next]_vars
NoCycle == \A g \in Groups : ~Ancestor(g,g)
NoLostClaim ==
    /\ globalTask => parent[4] = 0
    /\ nextFrame = 0 => \A n \in Nodes :
        (claim[n] > 0 /\ ~(n = 4 /\ globalTask)) =>
            (parent[n] = claim[n] \/ Ancestor(claim[n],n))
Visible ==
    target = 0 \/
    (   /\ (target = 4 \/ (target \in folded /\ Ancestor(4,target)))
        /\ \A f \in folded : ~Ancestor(target,f))
====
