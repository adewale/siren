---- MODULE FlowFit ----
EXTENDS Naturals

CONSTANTS Guard, Attempts
VARIABLES step, tried, best, initial
vars == <<step, tried, best, initial>>

\* Enter flow_wrap_fit with a valid oversized incumbent. Width classes
\* 1..2 fit, 3..4 overflow. A failed candidate has no SVG and width 0.
Init ==
    /\ step = 0
    /\ best \in 3..4
    /\ tried = {best}
    /\ initial = best

Next ==
    /\ step < Attempts
    /\ UNCHANGED initial
    /\ best > 2
    /\ \E w \in 0..4:
          /\ step' = step + 1
          /\ tried' = tried \cup {w}
          /\ best' = IF Guard /\ (w = 0 \/ w >= best) THEN best ELSE w

Spec == Init /\ [][Next]_vars

Published == IF best <= 2 THEN best ELSE initial

PreserveBest ==
    /\ Published \in tried
    /\ (Published > 2 => Published = initial)
    /\ step \in 0..Attempts
    /\ best \in tried
    /\ best \in 1..4
    /\ \A w \in tried: (w > 0 => best <= w)
====
