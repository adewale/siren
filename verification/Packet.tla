---- MODULE Packet ----
EXTENDS Naturals, Sequences
CONSTANTS Capacity, Contiguous
VARIABLES cursor, fields
vars == <<cursor, fields>>
Init == cursor = 0 /\ fields = <<>>
\* packet_fields rejects malformed input by returning None. Only commits
\* are transitions. +n is the special case lo = cursor, hi = cursor+n-1.
AddField(lo,hi) ==
  /\ IF Contiguous THEN lo = cursor ELSE lo >= cursor
  /\ lo <= hi /\ hi < Capacity
  /\ cursor' = hi + 1
  /\ fields' = Append(fields, <<lo,hi>>)
Next == \E lo, hi \in 0..Capacity: AddField(lo,hi)
TypeOK == cursor \in 0..Capacity /\ Len(fields) <= Capacity
NoGaps == /\ IF fields = <<>> THEN cursor = 0 ELSE fields[Len(fields)][2] + 1 = cursor
          /\ \A i \in 1..Len(fields):
             fields[i][1] = (IF i = 1 THEN 0 ELSE fields[i-1][2]+1)
====
