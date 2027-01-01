---- MODULE Sequence ----
\* seq_draw replays one event at a time in a single invocation.
EXTENDS Naturals
CONSTANTS Actors, GuardPending
VARIABLES known, create, destroy, unresolvedCreates, unresolvedDestroys, phase
vars == <<known, create, destroy, unresolvedCreates, unresolvedDestroys, phase>>
Init ==
  /\ known = {}
  /\ create = 0 /\ destroy = 0
  /\ unresolvedCreates = {} /\ unresolvedDestroys = {}
  /\ phase = "drawing"

\* seq_participant allows only fresh create IDs. seq_draw queues the slot.
Create(a) ==
  /\ a \notin known
  /\ ~GuardPending \/ create = 0
  /\ create' = a
  /\ unresolvedCreates' = unresolvedCreates \cup {a}
  /\ known' = known \cup {a}
  /\ UNCHANGED <<destroy, unresolvedDestroys, phase>>

\* seq_statement interns the ID. seq_draw queues the destruction slot.
Destroy(a) ==
  /\ ~GuardPending \/ destroy = 0
  /\ destroy' = a
  /\ unresolvedDestroys' = unresolvedDestroys \cup {a}
  /\ known' = known \cup {a}
  /\ UNCHANGED <<create, unresolvedCreates, phase>>

\* seq_draw accepts a message only if the recipient is the created actor,
\* and the destroyed actor is an endpoint. Rejected events do not emit SVG.
Message(a,b) ==
  /\ create = 0 \/ (create = b /\ a # b)
  /\ destroy = 0 \/ destroy \in {a,b}
  /\ known' = known \cup {a,b}
  /\ unresolvedCreates' = unresolvedCreates \ {b}
  /\ unresolvedDestroys' = unresolvedDestroys \ {a,b}
  /\ create' = 0 /\ destroy' = 0
  /\ UNCHANGED phase

\* seq_draw final guard before serialization.
Finish ==
  /\ create = 0 /\ destroy = 0
  /\ phase' = "rendered"
  /\ UNCHANGED <<known, create, destroy, unresolvedCreates, unresolvedDestroys>>

Next ==
  /\ phase = "drawing"
  /\ (\/ \E a \in Actors : Create(a) \/ Destroy(a)
      \/ \E a,b \in Actors : Message(a,b)
      \/ Finish)

TypeOK ==
  /\ known \subseteq Actors
  /\ create \in known \cup {0} /\ destroy \in known \cup {0}
  /\ unresolvedCreates \subseteq known /\ unresolvedDestroys \subseteq known
  /\ phase \in {"drawing","rendered"}
NoLostDeclaration ==
  /\ unresolvedCreates = ({create} \ {0})
  /\ unresolvedDestroys = ({destroy} \ {0})
Complete == phase = "rendered" => unresolvedCreates = {} /\ unresolvedDestroys = {}
====
