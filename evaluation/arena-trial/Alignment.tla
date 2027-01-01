---- MODULE Alignment ----
EXTENDS Naturals, Sequences

CONSTANTS Size, AppendAtTail
Nodes == 1..Size
VARIABLES owner, link, tail, count, members
vars == <<owner, link, tail, count, members>>
Init ==
    /\ owner = [i \in Nodes |-> i]
    /\ link = [i \in Nodes |-> 0]
    /\ tail = owner
    /\ count = [i \in Nodes |-> 1]
    /\ members = [i \in Nodes |-> <<i>>]

\* layer_join: merge smaller into larger. Both tie orders are possible.
\* No callbacks or failure points intervene between writes in the function.
Join(keep, drop) ==
    /\ keep # drop /\ count[keep] >= count[drop] /\ count[drop] > 0
    /\ owner' = [i \in Nodes |-> IF owner[i] = drop THEN keep ELSE owner[i]]
    /\ LET at == IF AppendAtTail THEN tail[keep] ELSE keep IN
       link' = [link EXCEPT ![at] = drop]
    /\ tail' = [tail EXCEPT ![keep] = tail[drop]]
    /\ count' = [count EXCEPT ![keep] = count[keep] + count[drop], ![drop] = 0]
    /\ members' = [members EXCEPT ![keep] = members[keep] \o members[drop], ![drop] = <<>>]

Next == \E a,b \in Nodes : Join(a,b)
Spec == Init /\ [][Next]_vars

TypeOK ==
    /\ owner \in [Nodes -> Nodes] /\ tail \in [Nodes -> Nodes]
    /\ link \in [Nodes -> 0..Size] /\ count \in [Nodes -> 0..Size]

\* The new linked representation must enumerate exactly the former lists.
Matches ==
    /\ \A v \in Nodes : count[owner[v]] > 0
    /\ \A i \in Nodes :
          LET row == members[i] IN
          /\ count[i] = Len(row)
          /\ Len(row) > 0 =>
              /\ row[1] = i /\ row[Len(row)] = tail[i]
              /\ \A k \in 1..Len(row) :
                    /\ owner[row[k]] = i
                    /\ link[row[k]] = IF k = Len(row) THEN 0 ELSE row[k+1]
====
