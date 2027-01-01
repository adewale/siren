---- MODULE Recurring ----
EXTENDS Naturals
CONSTANT CheckEpoch
VARIABLES epoch, validated, entries, hit, expected
vars == <<epoch, validated, entries, hit, expected>>
Sources == 1..2
Absent == [i \in Sources |-> 0]

Init ==
    /\ epoch = 1
    /\ validated = {}
    /\ entries = Absent
    /\ hit = 0
    /\ expected = 0

\* Calls that throw, or provide models, callbacks or live schedules, add nothing.
\* A successful call publishes proof first. Only a later validated draw
\* can associate an immutable result with the proof's identity.
Complete(i) ==
    LET old == entries[i]
        reused == i \in validated /\ old # 0 /\ (~CheckEpoch \/ old = epoch)
    IN /\ validated' = validated \cup {i}
       /\ hit' = IF reused THEN old ELSE epoch
       /\ expected' = epoch
       /\ entries' = IF i \in validated THEN [entries EXCEPT ![i] = epoch] ELSE entries
       /\ UNCHANGED epoch

\* Older entries are unreachable after their validation keys are dropped.
Register ==
    /\ validated' = {}
    /\ entries' = Absent
    /\ UNCHANGED <<epoch,hit,expected>>

Evict(i) ==
    /\ entries' = [entries EXCEPT ![i] = 0]
    /\ UNCHANGED <<epoch,validated,hit,expected>>

FontChange ==
    /\ epoch = 1
    /\ epoch' = 2
    /\ UNCHANGED <<entries,validated,hit,expected>>

Next == Register \/ FontChange \/ (\E i \in Sources : Complete(i) \/ Evict(i))
Spec == Init /\ [][Next]_vars
Authorized == \A i \in Sources : entries[i] # 0 => i \in validated
CurrentFonts == hit = expected
====
