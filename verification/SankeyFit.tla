---- MODULE SankeyFit ----
EXTENDS Naturals
CONSTANTS Clear, Limit
VARIABLES phase, natural, plot, available, trial, width, measured, columns
vars == <<phase,natural,plot,available,trial,width,measured,columns>>
Floor == IF natural < 2 THEN natural ELSE 2
Init ==
    /\ phase = "measure" /\ natural \in 1..6 /\ plot = natural
    /\ available \in 0..8 /\ trial = 0 /\ width = 0 /\ measured = 0 /\ columns = 0
Measure ==
    /\ phase = "measure"
    /\ phase' = "check" /\ measured' = plot
    /\ columns' = columns + 1 /\ width' \in plot..(plot+4)
    /\ UNCHANGED <<trial,natural,plot,available>>
Stop == available = 0 \/ width <= available \/ trial = Limit \/ plot = Floor
Publish ==
    /\ phase = "check" /\ Stop /\ phase' = "done"
    /\ UNCHANGED <<natural,plot,available,trial,width,measured,columns>>
Retry ==
    /\ phase = "check" /\ ~Stop /\ phase' = "measure"
    /\ trial' = trial+1
    /\ columns' = IF Clear THEN 0 ELSE columns
    /\ plot' = IF width-available > plot-Floor THEN Floor ELSE plot-(width-available)
    /\ UNCHANGED <<natural,available,width,measured>>
Next == Measure \/ Publish \/ Retry
Spec == Init /\ [][Next]_vars
Bounded == Floor <= plot /\ plot <= natural /\ trial <= Limit
NoStale == phase = "measure" \/ (columns = 1 /\ measured = plot)
Progress == phase # "measure" \/ trial = 0 \/ plot < measured
====
