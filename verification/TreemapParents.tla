---- MODULE TreemapParents ----
EXTENDS Naturals
CONSTANTS Limit, SectionsOnly
VARIABLES count, open, expected, parent, wanted
vars == <<count, open, expected, parent, wanted>>
Depths == 1..3
Init ==
    /\ count = 0
    /\ open = [i \in Depths |-> 0]
    /\ expected = [i \in Depths |-> 0]
    /\ parent = 0
    /\ wanted = 0
Closest(depth) ==
    IF depth > 2 /\ open[2] > 0 THEN open[2]
    ELSE IF depth > 1 THEN open[1] ELSE 0
Row(depth,leaf) ==
    /\ parent' = Closest(depth)
    /\ wanted' = expected[depth]
    /\ open' = [i \in Depths |->
          IF i < depth THEN open[i]
          ELSE IF i = depth /\ (~leaf \/ ~SectionsOnly) THEN count+1 ELSE 0]
    /\ expected' = [i \in Depths |->
          IF i <= depth THEN expected[i]
          ELSE IF leaf THEN expected[depth] ELSE count+1]
    /\ count' = count+1
Next == count < Limit /\ \E d \in Depths, leaf \in BOOLEAN : Row(d,leaf)
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ count \in 0..Limit
    /\ open \in [Depths -> 0..count]
    /\ expected \in [Depths -> 0..count]
    /\ parent \in 0..count /\ wanted \in 0..count
NearestSection == parent = wanted
====
