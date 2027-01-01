---- MODULE LabelStrike ----
\* Three synonymous deletion tags share one visual decoration.
EXTENDS Naturals, Sequences
CONSTANT Nested
VARIABLES tags, strike, underline, last, expected
vars == <<tags,strike,underline,last,expected>>

Init ==
  /\ tags = <<>> /\ strike = FALSE /\ underline = FALSE
  /\ last = <<FALSE,FALSE>> /\ expected = last

Open(tag) ==
  /\ Len(tags) < 3
  /\ tags' = Append(tags,tag)
  /\ strike' = TRUE
  /\ UNCHANGED <<underline,last,expected>>

Close ==
  /\ Len(tags) > 0
  /\ tags' = Tail(tags)
  /\ strike' = (Nested /\ Len(tags) > 1)
  /\ UNCHANGED <<underline,last,expected>>

Underline ==
  /\ underline' = ~underline
  /\ UNCHANGED <<tags,strike,last,expected>>

\* Emission after a line break must use the retained tag state.
Emit ==
  /\ last' = <<strike,underline>>
  /\ expected' = <<Len(tags)>0,underline>>
  /\ UNCHANGED <<tags,strike,underline>>

Next == (\E tag \in {"s","del","strike"} : Open(tag)) \/ Close \/ Underline \/ Emit
TypeOK ==
  /\ Len(tags) <= 3 /\ strike \in BOOLEAN /\ underline \in BOOLEAN
  /\ last \in (BOOLEAN \X BOOLEAN)
  /\ expected \in (BOOLEAN \X BOOLEAN)
NoLostStrike == last = expected
====
