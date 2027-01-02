---- MODULE ResultLru ----
EXTENDS Naturals, Sequences, FiniteSets
CONSTANT Debit
VARIABLES queue, bytes
vars == <<queue,bytes>>
Limit == 3
Keys == 1..4
Weight(k) == IF k = 2 THEN 1 ELSE k
Present(q) == {q[i] : i \in DOMAIN q}
Total(q) == Cardinality(Present(q) \cap {1,2}) +
            (IF 3 \in Present(q) THEN 3 ELSE 0)
Init == /\ queue = <<>> /\ bytes = 0
\* At most two keys can fit. A new key of weight three evicts both.
Fetch(k) ==
  IF k \in Present(queue) THEN
    /\ queue' = IF Head(queue)=k /\ Len(queue)=2 THEN Append(Tail(queue),k) ELSE queue
    /\ UNCHANGED bytes
  ELSE IF Weight(k)>Limit THEN UNCHANGED vars
  ELSE
    LET rest == IF bytes+Weight(k)<=Limit THEN queue
                ELSE IF Total(Tail(queue))+Weight(k)<=Limit THEN Tail(queue)
                ELSE <<>>
    IN /\ queue' = Append(rest,k)
       /\ bytes' = (IF Debit THEN Total(rest) ELSE bytes)+Weight(k)
Reset == /\ queue' = <<>> /\ bytes' = 0
Next == Reset \/ (\E k \in Keys : Fetch(k))
Spec == Init /\ [][Next]_vars
Valid == /\ bytes=Total(queue) /\ bytes<=Limit
         /\ Cardinality(Present(queue))=Len(queue) /\ Len(queue)<=2
====
