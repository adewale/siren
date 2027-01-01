---- MODULE RenderScope ----
EXTENDS Naturals
CONSTANT Isolate
VARIABLES phase, owner, slot, result
vars == <<phase, owner, slot, result>>

Init ==
  /\ phase = "idle" /\ owner = 0 /\ slot = 0 /\ result = "none"
Start ==
  /\ phase = "idle" /\ phase' = "outer" /\ owner' = 1 /\ slot' = 1
  /\ result' = "none"
Nested ==
  /\ phase = "outer" /\ phase' = "nested"
  /\ owner' = IF Isolate THEN owner ELSE 2
  /\ slot' = IF Isolate THEN slot ELSE 2
  /\ UNCHANGED result
Resume ==
  /\ phase = "nested" /\ phase' = "return"
  /\ UNCHANGED <<owner,slot,result>>
Finish ==
  /\ phase \in {"outer","return","nested"}
  /\ phase' = "idle" /\ owner' = 0 /\ slot' = 0
  /\ result' \in {"success","throw"}
Next == Start \/ Nested \/ Resume \/ Finish
Spec == Init /\ [][Next]_vars
Owner == IF phase = "idle" THEN owner = 0 /\ slot = 0 ELSE owner = 1 /\ slot = 1
====
