---- MODULE Pie ----
EXTENDS Naturals
CONSTANTS Labels, Maximum, KeepFirst
VARIABLES phase, sections, first, total, ready
vars == <<phase, sections, first, total, ready>>
missing == Maximum + 1
value(v) == IF v = missing THEN 0 ELSE v

Init ==
  /\ phase = "header"
  /\ sections = [i \in 1..Labels |-> missing]
  /\ first = sections
  /\ total = 0
  /\ ready = FALSE

\* pie_parse reads the header, opens or closes accDescr. Other valid
\* metadata and comment lines do not affect the tracked state.
Advance ==
  /\ phase \in {"header", "body", "description"}
  /\ phase' = IF phase = "body" THEN "description" ELSE "body"
  /\ ready' = ~ready
  /\ UNCHANGED <<sections, first, total>>

\* pie_section validates a value then keeps the first occurrence only.
\* first records the original value independently of the implementation.
Section(i, v) ==
  /\ phase = "body"
  /\ first' = IF first[i] = missing THEN [first EXCEPT ![i] = v] ELSE first
  /\ sections' = IF sections[i] = missing \/ ~KeepFirst
                 THEN [sections EXCEPT ![i] = v] ELSE sections
  /\ total' = IF sections[i] = missing \/ ~KeepFirst THEN total + v ELSE total
  /\ UNCHANGED <<phase, ready>>

\* pie_parse rejects malformed declarations and invalid numeric values.
Invalid ==
  /\ phase \in {"header", "body"}
  /\ phase' = "rejected"
  /\ UNCHANGED <<sections, first, total, ready>>

\* End of input. An unfinished description must never reach pie_draw.
Finish ==
  /\ phase \in {"header", "body", "description"}
  /\ phase' = IF phase = "body" THEN "accepted" ELSE "rejected"
  /\ UNCHANGED <<sections, first, total, ready>>

Next == Advance \/ Invalid \/ Finish \/ (\E i \in 1..Labels, v \in 0..Maximum: Section(i,v))
Spec == Init /\ [][Next]_vars /\ WF_vars(Finish)
TypeOK ==
  /\ phase \in {"header", "body", "description", "accepted", "rejected"}
  /\ sections \in [1..Labels -> 0..missing]
  /\ first \in [1..Labels -> 0..missing]
  /\ total \in 0..(Labels * Maximum + Maximum)
  /\ ready \in BOOLEAN
RECURSIVE Sum(_)
Sum(n) == IF n = 0 THEN 0 ELSE value(sections[n]) + Sum(n - 1)
FirstWins == sections = first /\ total = Sum(Labels)
Complete == (phase = "accepted") => ready
Terminates == <>(phase \in {"accepted", "rejected"})
====
