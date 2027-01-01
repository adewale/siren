---- MODULE Sequence ----
\* One group of declarations and its first following line message.
\* db.ts validates the last IDs. render.ts places each actor independently.
EXTENDS Naturals
CONSTANTS Actors, GuardPending
VARIABLES created, top, create, declared, pending, destroy, ends, born, crosses, resolved
vars == <<created, top, create, declared, pending, destroy, ends, born, crosses, resolved>>

Init ==
  /\ created = {} /\ top = {} /\ create = 0
  /\ declared = {} /\ pending = {} /\ destroy = 0
  /\ ends = {} /\ born = {} /\ crosses = {} /\ resolved = FALSE

\* Superseded creations become ordinary participants at the top.
Create(a) ==
  /\ a \notin created
  /\ created' = created \cup {a}
  /\ top' = top \cup ({create} \ {0})
  /\ create' = a
  /\ UNCHANGED <<declared, pending, destroy, ends, born, crosses, resolved>>

\* The negative control remembers only the most recent destroy.
Destroy(a) ==
  /\ declared' = declared \cup {a}
  /\ pending' = IF GuardPending THEN pending \cup {a} ELSE {a}
  /\ destroy' = a
  /\ UNCHANGED <<created, top, create, ends, born, crosses, resolved>>

Message(a,b) ==
  /\ IF create # 0 THEN create = b ELSE destroy \in {0,a,b}
  /\ ends' = {a,b}
  /\ born' = IF create = b THEN {b} ELSE {}
  /\ crosses' = (IF a \in pending THEN {a} ELSE {}) \cup
                (IF b \in pending THEN {b} ELSE {})
  /\ resolved' = TRUE
  /\ UNCHANGED <<created, top, create, declared, pending, destroy>>

\* With no following line, every participant starts at the top.
Finish ==
  /\ top' = top \cup ({create} \ {0})
  /\ resolved' = TRUE
  /\ UNCHANGED <<created, create, declared, pending, destroy, ends, born, crosses>>

Next ==
  /\ ~resolved
  /\ (\/ \E a \in Actors : Create(a) \/ Destroy(a)
      \/ \E a,b \in Actors : Message(a,b)
      \/ Finish)

TypeOK ==
  /\ created \subseteq Actors /\ top \subseteq created /\ create \in created \cup {0}
  /\ declared \subseteq Actors /\ pending \subseteq declared /\ destroy \in declared \cup {0}
  /\ ends \subseteq Actors /\ born \subseteq created /\ crosses \subseteq ends
  /\ resolved \in BOOLEAN

NoLostDeclaration == resolved => crosses = (declared \cap ends)
Complete ==
  /\ resolved => (top \cup born = created /\ top \cap born = {})
  /\ resolved /\ ends # {} => born = ({create} \ {0})
====
