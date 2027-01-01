---- MODULE RequirementStyle ----
EXTENDS Naturals, Sequences

CONSTANTS SeparateKinds, Limit
Kinds == {"req", "elem"}
Tones == {"red", "blue"}
VARIABLES known, assigned, definition, log, expected, step
vars == <<known, assigned, definition, log, expected, step>>

Init ==
  /\ known = {}
  /\ assigned = {}
  /\ definition = "none"
  /\ log = [k \in Kinds |-> <<>>]
  /\ expected = [k \in Kinds |-> "none"]
  /\ step = 0

Target == IF "req" \in known THEN {"req"} ELSE known

\* The renderer resolves the last copied value of the property.
AppendTo(targets, tone) ==
  LET keys == IF SeparateKinds \/ targets = {} THEN targets ELSE Kinds
  IN /\ log' = [k \in Kinds |-> IF k \in keys /\ tone # "none"
                              THEN Append(log[k], tone) ELSE log[k]]
     /\ expected' = [k \in Kinds |-> IF k \in targets /\ tone # "none"
                                   THEN tone ELSE expected[k]]

Declare(k) ==
  /\ known' = known \cup {k}
  /\ UNCHANGED <<assigned, definition, log, expected>>
Style(tone) ==
  /\ AppendTo(Target, tone)
  /\ UNCHANGED <<known, assigned, definition>>
Assign ==
  /\ assigned' = assigned \cup Target
  /\ AppendTo(Target, definition)
  /\ UNCHANGED <<known, definition>>
Define(tone) ==
  /\ definition' = tone
  /\ AppendTo(assigned, tone)
  /\ UNCHANGED <<known, assigned>>
Next ==
  /\ step < Limit
  /\ step' = step + 1
  /\ (\/ \E k \in Kinds : Declare(k)
      \/ \E t \in Tones : Style(t)
      \/ Assign
      \/ \E t \in Tones : Define(t))

ClassOwner == assigned \subseteq known
Last(s) == IF s = <<>> THEN "none" ELSE s[Len(s)]
Resolved == \A k \in known : Last(log[k]) = expected[k]
Spec == Init /\ [][Next]_vars
====
