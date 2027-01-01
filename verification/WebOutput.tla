---- MODULE WebOutput ----
EXTENDS Naturals
CONSTANTS Clear, Calls
VARIABLES phase, id, pending, seen, expected
vars == <<phase, id, pending, seen, expected>>

Init ==
  /\ phase = "ready" /\ id = 0 /\ pending = 0
  /\ seen = 0 /\ expected = 0

Begin ==
  /\ phase = "ready" /\ id < Calls
  /\ id' = id + 1 /\ phase' = "drawing"
  /\ UNCHANGED <<pending, seen, expected>>

Deliver ==
  /\ phase = "drawing"
  /\ phase' = "decoding"
  /\ pending' = id
  /\ UNCHANGED <<id, seen, expected>>

Complete ==
  /\ phase \in {"drawing", "decoding"}
  /\ seen' = IF pending = 0 THEN id ELSE pending
  /\ expected' = id /\ phase' = "release"
  /\ UNCHANGED <<pending, id>>

Abort ==
  /\ phase \in {"drawing", "decoding"}
  /\ phase' = "release"
  /\ UNCHANGED <<id, pending, seen, expected>>

Release ==
  /\ phase = "release"
  /\ phase' = "ready"
  /\ pending' = IF Clear THEN 0 ELSE pending
  /\ UNCHANGED <<id, seen, expected>>

Next == Begin \/ Deliver \/ Complete \/ Abort \/ Release
Spec == Init /\ [][Next]_vars
Current == seen = expected
====
