---- MODULE LayerOrientation ----
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS Size, ReverseBack
Vertices == 1..Size
Candidates == {e \in Vertices \X Vertices : e[1] # e[2]}
VARIABLES pending, active, done, oriented
vars == <<pending, active, done, oriented>>
Range(s) == {s[i] : i \in DOMAIN s}
Fresh == Vertices \ (Range(active) \cup Range(done))

Init ==
  /\ pending \in SUBSET Candidates
  /\ active = <<>>
  /\ done = <<>>
  /\ oriented = {}
Start ==
  /\ active = <<>>
  /\ \E v \in Fresh : active' = <<v>>
  /\ UNCHANGED <<pending, done, oriented>>
Targets(v) == {w \in Vertices : <<v,w>> \in pending}
Visit(v) ==
  /\ \E w \in Targets(v) :
      /\ pending' = pending \ {<<v,w>>}
      /\ active' = IF w \in Fresh THEN Append(active, w) ELSE active
      /\ oriented' = oriented \cup {IF ReverseBack /\ w \in Range(active) THEN <<w,v>> ELSE <<v,w>>}
  /\ UNCHANGED done
Finish(v) ==
  /\ Targets(v) = {}
  /\ active' = SubSeq(active, 1, Len(active)-1)
  /\ done' = Append(done, v)
  /\ UNCHANGED <<pending, oriented>>
Next ==
  \/ Start
  \/ /\ Len(active)>0
     /\ LET v == active[Len(active)] IN Visit(v) \/ Finish(v)

Disjoint ==
  /\ Range(active) \cap Range(done) = {}
  /\ Cardinality(Range(active)) = Len(active)
  /\ Cardinality(Range(done)) = Len(done)
NoLostEdges == \A v \in Range(done) : Targets(v) = {}
\* A completed source has all its destinations strictly earlier in postorder.
Acyclic == \A i \in DOMAIN done : \A v \in Vertices :
    <<done[i],v>> \in oriented => \E j \in 1..(i-1) : done[j] = v
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Finishes == <>(Len(done)=Size)
====
