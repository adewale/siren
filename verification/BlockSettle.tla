---- MODULE BlockSettle ----
EXTENDS Naturals
CONSTANTS Limit, SharedBase
VARIABLES phase, round, gap, base, first, second, before, after
vars == <<phase,round,gap,base,first,second,before,after>>

\* Two stacks compete for the same boundary. Scores abstract the
\* measured label-overlap area at each reflow.
Init ==
    /\ phase = "plan" /\ round = 0 /\ gap = 0 /\ base = 0
    /\ first = 0 /\ second = 0 /\ before \in 0..2 /\ after = before

Plan ==
    /\ phase = "plan" /\ round < Limit
    /\ first' \in 0..2 /\ second' \in 0..2
    /\ base' = gap /\ phase' = "first"
    /\ UNCHANGED <<round,gap,before,after>>

First ==
    /\ phase = "first" /\ phase' = "second"
    /\ gap' = base + first
    /\ UNCHANGED <<round,base,first,second,before,after>>

Second ==
    /\ phase = "second" /\ phase' = "measure"
    /\ LET proposal == (IF SharedBase THEN base ELSE gap)+second
       IN gap' = IF proposal > gap THEN proposal ELSE gap
    /\ UNCHANGED <<round,base,first,second,before,after>>

Measure ==
    /\ phase = "measure"
    /\ round' = round+1 /\ after' \in 0..2
    /\ phase' = IF round+1 = Limit \/ first+second = 0 THEN "judge" ELSE "plan"
    /\ UNCHANGED <<base,gap,first,second,before>>

Judge ==
    /\ phase = "judge" /\ phase' = "done"
    /\ gap' = IF after < before THEN gap ELSE 0
    /\ UNCHANGED <<base,round,first,second,before,after>>

Next == Plan \/ First \/ Second \/ Measure \/ Judge
Spec == Init /\ [][Next]_vars
SharedMaximum == phase # "measure" \/ gap = base + (IF first > second THEN first ELSE second)
NoWorse == phase # "done" \/ gap = 0 \/ after < before
Bounded == round \in 0..Limit /\ gap \in 0..(Limit*2)
====
