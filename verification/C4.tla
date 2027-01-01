---- MODULE C4 ----
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS FrameLimit, CardLimit, ChildrenFirst
Frames == 1..FrameLimit
Cards == 1..CardLimit
\* The synthetic root at Blood index 0 is represented by frame 1.
VARIABLES phase, parent, stack, current, owner, measured, cover, drawn, placed
vars == <<phase, parent, stack, current, owner, measured, cover, drawn, placed>>

Init ==
  /\ phase = "parse"
  /\ parent = <<1>>
  /\ stack = <<1>>
  /\ current = 1
  /\ owner = <<>>
  /\ measured = {}
  /\ cover = [f \in Frames |-> {}]
  /\ drawn = {}
  /\ placed = <<>>

\* render_c4 handles one parsed structural statement at a time. The stack
\* independently records the lexical scope against which current is checked.
Open ==
  /\ phase = "parse" /\ Len(parent) < FrameLimit
  /\ parent' = Append(parent, current)
  /\ current' = Len(parent) + 1
  /\ stack' = Append(stack, Len(parent) + 1)
  /\ UNCHANGED <<phase, owner, measured, cover, drawn, placed>>

Close ==
  /\ phase = "parse"
  /\ IF current = 1
     THEN /\ phase' = "reject"
          /\ UNCHANGED <<stack, current>>
     ELSE /\ current' = parent[current]
          /\ stack' = SubSeq(stack, 1, Len(stack) - 1)
          /\ UNCHANGED phase
  /\ UNCHANGED <<parent, owner, measured, cover, drawn, placed>>

Card ==
  /\ phase = "parse" /\ Len(owner) < CardLimit
  /\ owner' = Append(owner, current)
  /\ UNCHANGED <<phase, parent, stack, current, measured, cover, drawn, placed>>

EndInput ==
  /\ phase = "parse"
  /\ phase' = IF current = 1 /\ Len(owner) > 0 THEN "measure" ELSE "reject"
  /\ UNCHANGED <<parent, stack, current, owner, measured, cover, drawn, placed>>

Children(f) == {c \in DOMAIN parent : c # 1 /\ parent[c] = f}
Direct(f) == {k \in DOMAIN owner : owner[k] = f}

\* c4_rows reads each child's completed dimensions. Carry the set of
\* contributing cards instead of numeric widths and heights.
Measure ==
  LET f == IF ChildrenFirst THEN Len(parent) - Cardinality(measured)
           ELSE Cardinality(measured) + 1
  IN
  /\ phase = "measure"
  /\ measured' = measured \cup {f}
  /\ cover' = [cover EXCEPT ![f] = Direct(f) \cup UNION {cover[c] : c \in Children(f)}]
  /\ phase' = IF measured' = DOMAIN parent THEN "draw" ELSE "measure"
  /\ UNCHANGED <<parent, stack, current, owner, drawn, placed>>

\* c4_draw visits parents before children and translates each card once.
\* placed records the direct ownership sets in translation order.
Draw ==
  LET f == Len(placed) + 1
  IN
  /\ phase = "draw"
  /\ drawn' = drawn \cup {f}
  /\ placed' = Append(placed, Direct(f))
  /\ phase' = IF drawn' = DOMAIN parent THEN "done" ELSE "draw"
  /\ UNCHANGED <<parent, stack, current, owner, measured, cover>>

Next == Open \/ Close \/ Card \/ EndInput \/ Measure \/ Draw
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Finishes == <>(phase \in {"done", "reject"})

TypeOK ==
  /\ phase \in {"parse", "measure", "draw", "done", "reject"}
  /\ Len(parent) \in Frames /\ Len(stack) \in Frames
  /\ current \in DOMAIN parent /\ Len(owner) <= CardLimit
  /\ \A i \in DOMAIN parent : parent[i] \in DOMAIN parent
  /\ \A i \in DOMAIN stack : stack[i] \in DOMAIN parent
  /\ \A i \in DOMAIN owner : owner[i] \in DOMAIN parent
  /\ measured \subseteq DOMAIN parent /\ drawn \subseteq measured
  /\ cover \in [Frames -> SUBSET Cards]
  /\ DOMAIN placed = drawn /\ \A i \in drawn : placed[i] \subseteq DOMAIN owner

ScopeOK ==
  /\ current = stack[Len(stack)] /\ stack[1] = 1
  /\ \A i \in 2..Len(stack) : parent[stack[i]] = stack[i-1]
  /\ \A i \in 2..Len(parent) : parent[i] < i
  /\ phase \in {"measure", "draw", "done"} => Len(stack) = 1 /\ owner # <<>>

ChildrenReady == \A i \in measured : Children(i) \subseteq measured
ParentReady == \A i \in drawn : parent[i] \in drawn
AllMeasured == 1 \in measured => cover[1] = DOMAIN owner
ExactlyOnce ==
  phase = "done" =>
    /\ drawn = DOMAIN parent
    /\ \A i \in DOMAIN owner : {f \in drawn : i \in placed[f]} = {owner[i]}
====
