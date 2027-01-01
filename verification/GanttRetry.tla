---- MODULE GanttRetry ----
EXTENDS Naturals
CONSTANTS Refresh, Days, Limit
VARIABLES stage, pass, late, after, b, c, d
vars == <<stage, pass, late, after, b, c, d>>

\* A has a known boundary at day 3. B uses A and D. C waits for D.
\* D occurs last in source order. Zero is an unresolved date.
Init ==
    /\ stage = "B"
    /\ pass = 1
    /\ late \in 1..Days
    /\ after \in BOOLEAN
    /\ b = 0
    /\ c = 0
    /\ d = 0

Choose(day) ==
    IF day = 0 THEN 3
    ELSE IF after THEN (IF day > 3 THEN day ELSE 3)
    ELSE IF day < 3 THEN day ELSE 3

VisitB ==
    /\ stage = "B"
    /\ b' = IF Refresh \/ b = 0 THEN Choose(d) ELSE b
    /\ stage' = "C"
    /\ UNCHANGED <<pass, late, after, c, d>>

VisitC ==
    /\ stage = "C"
    /\ c' = d
    /\ stage' = "D"
    /\ UNCHANGED <<pass, late, after, b, d>>

VisitD ==
    /\ stage = "D"
    /\ d' = late
    /\ stage' = "check"
    /\ UNCHANGED <<pass, late, after, b, c>>

Check ==
    /\ stage = "check"
    /\ LET retry == c = 0 /\ pass < Limit IN
        /\ stage' = IF retry THEN "B" ELSE "draw"
        /\ pass' = IF retry THEN pass + 1 ELSE pass
    /\ UNCHANGED <<late, after, b, c, d>>

Next == VisitB \/ VisitC \/ VisitD \/ Check
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ stage \in {"B","C","D","check","draw"}
    /\ pass \in 1..Limit
    /\ late \in 1..Days
    /\ after \in BOOLEAN
    /\ b \in 0..Days /\ c \in 0..Days /\ d \in 0..Days
Fresh == stage # "draw" \/ (c = late /\ b = Choose(late))
====
