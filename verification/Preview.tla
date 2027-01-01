---- MODULE Preview ----
EXTENDS Naturals
CONSTANT Guard
VARIABLES epoch, held, generation, actual, expected
vars == <<epoch,held,generation,actual,expected>>
Init == /\ epoch = 1 /\ held = 0 /\ generation = 0
        /\ actual = 0 /\ expected = 0
\* Identify a document by its source and the epoch of its font metrics.
Draw(s, eligible) ==
  /\ expected' = 3 * epoch + s
  /\ actual' = IF eligible /\ held = s /\ (~Guard \/ generation = epoch)
               THEN 3 * generation + held ELSE 3 * epoch + s
  /\ held' = IF eligible THEN s ELSE 0
  /\ generation' = epoch
  /\ UNCHANGED epoch
Change ==
  /\ epoch < 3 /\ epoch' = epoch + 1
  /\ UNCHANGED <<held,generation,actual,expected>>
Next == Change \/ (\E s \in 1..2, b \in BOOLEAN : Draw(s,b))
Spec == Init /\ [][Next]_vars
Fresh == actual = expected
====
