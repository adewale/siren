---- MODULE FlowFit ----
EXTENDS Naturals

CONSTANTS Guard, Attempts
VARIABLES step, tried, best
vars == <<step, tried, best>>

\* Enter flow_wrap_fit with a valid oversized incumbent. Width classes
\* 1..2 fit, 3..4 overflow. A failed candidate has no SVG and width 0.
Init ==
    /\ step = 0
    /\ best \in 3..4
    /\ tried = {best}

Next ==
    /\ step < Attempts
    /\ best > 2
    /\ \E w \in 0..4:
          /\ step' = step + 1
          /\ tried' = tried \cup {w}
          /\ best' = IF Guard /\ (w = 0 \/ w >= best) THEN best ELSE w

Spec == Init /\ [][Next]_vars

PreserveBest ==
    /\ step \in 0..Attempts
    /\ best \in tried
    /\ best \in 1..4
    /\ \A w \in tried: (w > 0 => best <= w)
====
