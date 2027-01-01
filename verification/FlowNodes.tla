---- MODULE FlowNodes ----
EXTENDS Naturals, Sequences

CONSTANTS NodeCount, PreserveMissing
Ids == 1..NodeCount
Fields == 0..2
\* 0 means absent in an input, or the default ID label / rectangle in storage.
VARIABLES slot, nodes, lastLabel, lastShape
vars == <<slot, nodes, lastLabel, lastShape>>

Init ==
  /\ slot = [v \in Ids |-> 0]
  /\ nodes = <<>>
  /\ lastLabel = [v \in Ids |-> 0]
  /\ lastShape = [v \in Ids |-> 0]

\* flow_node handles one occurrence after reading its complete metadata.
\* A bare reference (l = s = 0) must never overwrite an existing node.
Occurrence(v, l, s) ==
  LET i == slot[v]
      overwrite == ~PreserveMissing /\ (l # 0 \/ s # 0)
  IN
  /\ IF i = 0
     THEN /\ slot' = [slot EXCEPT ![v] = Len(nodes) + 1]
          /\ nodes' = Append(nodes, [id |-> v, label |-> l, shape |-> s])
     ELSE /\ UNCHANGED slot
          /\ nodes' = [nodes EXCEPT
                ![i].label = IF l # 0 \/ overwrite THEN l ELSE @,
                ![i].shape = IF s # 0 \/ overwrite THEN s ELSE @]
  \* Independent spec: per ID, remember just the last explicit write of each field.
  /\ lastLabel' = IF l = 0 THEN lastLabel ELSE [lastLabel EXCEPT ![v] = l]
  /\ lastShape' = IF s = 0 THEN lastShape ELSE [lastShape EXCEPT ![v] = s]

Next == \E v \in Ids, l \in Fields, s \in Fields : Occurrence(v, l, s)
Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ slot \in [Ids -> 0..NodeCount]
  /\ Len(nodes) <= NodeCount
  /\ \A i \in DOMAIN nodes : nodes[i] \in [id : Ids, label : Fields, shape : Fields]
  /\ lastLabel \in [Ids -> Fields] /\ lastShape \in [Ids -> Fields]

StableIdentity ==
  /\ \A v \in Ids : slot[v] = 0 \/ slot[v] \in DOMAIN nodes
  /\ \A i \in DOMAIN nodes : slot[nodes[i].id] = i

NoLostUpdate ==
  \A i \in DOMAIN nodes :
    /\ nodes[i].label = lastLabel[nodes[i].id]
    /\ nodes[i].shape = lastShape[nodes[i].id]
====
