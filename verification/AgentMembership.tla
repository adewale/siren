---- MODULE AgentMembership ----
EXTENDS Naturals
CONSTANT Guard
VARIABLES claim, globalTask, folded, parent, nextFrame, owner, fold
vars == <<claim,globalTask,folded,parent,nextFrame,owner,fold>>
Groups == 1..3
Nodes == 1..4
Root == [n \in 0..4 |-> 0]
Init ==
    /\ claim \in [Nodes -> 0..3]
    /\ \A n \in Nodes : claim[n] # n
    /\ globalTask \in BOOLEAN
    /\ folded \in SUBSET Groups
    /\ parent = Root
    /\ owner = Root
    /\ fold = 1
    /\ nextFrame = 3

\* A global declaration releases the task before collapsed flows claim
\* descendants. Three groups bound every simple path by three links.
Up(n) == IF n = 0 \/ (n = 4 /\ globalTask) THEN 0 ELSE claim[n]
Contains(g,n) == g = Up(n) \/ g = Up(Up(n)) \/ g = Up(Up(Up(n)))
Top(n) == IF owner[n] = 0 THEN n
          ELSE IF owner[owner[n]] = 0 THEN owner[n]
          ELSE IF owner[owner[owner[n]]] = 0 THEN owner[owner[n]]
          ELSE owner[owner[owner[n]]]

Collapse ==
    /\ fold \in Groups
    /\ owner' = [n \in 0..4 |->
          IF fold \in folded /\ owner[fold] = 0 /\ n # fold /\
             owner[n] = 0 /\ Contains(fold,n)
          THEN fold ELSE owner[n]]
    /\ fold' = fold + 1
    /\ UNCHANGED <<claim,globalTask,folded,parent,nextFrame>>

Ancestor(g,n) == n = parent[g] \/ n = parent[parent[g]] \/ n = parent[parent[parent[g]]]
Install ==
    /\ fold = 4 /\ nextFrame > 0
    /\ parent' = [n \in 0..4 |->
          IF owner[nextFrame] = 0 /\ Up(n) = nextFrame /\ ~(Guard /\ Ancestor(nextFrame,n))
          THEN nextFrame ELSE parent[n]]
    /\ nextFrame' = nextFrame - 1
    /\ UNCHANGED <<claim,globalTask,folded,owner,fold>>

Next == Collapse \/ Install
Spec == Init /\ [][Next]_vars
NoCycle == \A g \in Groups : ~Ancestor(g,g)
NoLostClaim ==
    /\ globalTask => (parent[4] = 0 /\ owner[4] = 0)
    /\ nextFrame = 0 => \A n \in Nodes :
        (Up(n) > 0 /\ owner[Up(n)] = 0) =>
            (parent[n] = Up(n) \/ Ancestor(Up(n),n))
Visible ==
    /\ \A n \in Nodes : owner[Top(n)] = 0
    /\ \A n \in Nodes : Top(n) # n => (Top(n) \in folded /\ Contains(Top(n),n))
    /\ fold = 4 => \A f \in folded : \A n \in Nodes : Contains(f,n) => Top(n) = Top(f)
====
