---- MODULE StateNote ----
EXTENDS Naturals, Sequences
CONSTANTS Shield, Limit
VARIABLES phase, pending, lines, output
vars == <<phase, pending, lines, output>>

\* One group containing a multiline note. Each element denotes one input
\* line. Three tokens are also syntax when they occur outside notes.
Init ==
  /\ phase = "group"
  /\ pending = FALSE
  /\ lines = <<>>
  /\ output = <<>>

Begin ==
  /\ phase = "group"
  /\ phase' = "note"
  /\ UNCHANGED <<pending, lines, output>>

Read(word) ==
  /\ phase = "note"
  /\ Len(lines) < Limit
  /\ lines' = Append(lines,word)
  /\ pending' = (~Shield /\ word = "arrow")
  /\ output' = IF Shield THEN Append(output,word)
      ELSE IF pending THEN output
      ELSE IF word = "divider" THEN Append(Append(output,"close"),"open")
      ELSE IF word = "comment" THEN Append(output,"prefix")
      ELSE Append(output,word)
  /\ UNCHANGED phase

Finish ==
  /\ phase = "note"
  /\ phase' = IF pending THEN "unfinished" ELSE "done"
  /\ UNCHANGED <<pending, lines, output>>

Next == Begin \/ Finish \/ Read("divider") \/ Read("comment") \/ Read("arrow") \/ Read("text")
Spec == Init /\ [][Next]_vars
TypeOK ==
  /\ phase \in {"group","note","done","unfinished"}
  /\ pending \in BOOLEAN
  /\ Len(lines) <= Limit
  /\ Len(output) <= 2 * Limit
Literal == phase # "unfinished" /\ (phase # "done" \/ output = lines)
====
