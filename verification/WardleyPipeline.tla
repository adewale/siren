---- MODULE WardleyPipeline ----
EXTENDS Naturals
CONSTANTS Limit, KeepCount
VARIABLES step, names, members, dashed, multiple
vars == <<step,names,members,dashed,multiple>>
Reset ==
    /\ names' = {}
    /\ members' = 0
    /\ dashed' = FALSE
    /\ multiple' = FALSE
Init == /\ step = 0
        /\ names = {}
        /\ members = 0
        /\ dashed = FALSE
        /\ multiple = FALSE
Component(n) ==
    /\ names' = names \cup {n}
    /\ members' = IF ~KeepCount /\ n \in names THEN members ELSE members+1
    /\ dashed' = (members' > 1)
    /\ multiple' = (names # {})
Next ==
    /\ step < Limit
    /\ step' = step+1
    /\ (Reset \/ Component("A") \/ Component("B"))
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ step \in 0..Limit
    /\ names \subseteq {"A","B"}
    /\ members \in 0..step
    /\ dashed \in BOOLEAN
    /\ multiple \in BOOLEAN
AllDeclarations == dashed = multiple
====
