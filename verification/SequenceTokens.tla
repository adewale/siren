---- MODULE SequenceTokens ----
EXTENDS Naturals, Sequences
CONSTANTS Guard, Bound
VARIABLES mode, step, staged, sent, captured, leaked
vars == <<mode, step, staged, sent, captured, leaked>>

\* Start immediately after the sequence header. Tokens abstract complete
\* identifiers and messages. A hash here is a comment, not an ID hash or
\* a protected entity. Those arrive as part of "id" or as "entity".
Tokens == {"id", "alias", "message", "@{", "}", "hash", "entity", ";", "lf"}
Init ==
    /\ mode = "initial"
    /\ step = 0
    /\ staged = 0
    /\ sent = <<>>
    /\ captured = FALSE
    /\ leaked = FALSE

Read(t) ==
    /\ step < Bound
    /\ step' = step+1
    /\ LET opens == t = "@{" /\ (mode = "id" \/
                                (~Guard /\ mode \in {"alias", "idComment"}))
           ends == (t = "lf" /\ mode # "config") \/
                   (t = ";" /\ mode \notin {"config", "comment", "idComment"})
           keep == mode \in {"config", "comment", "idComment"}
       IN  /\ mode' = CASE opens -> "config"
                         [] ends -> "initial"
                         [] mode = "config" /\ t = "}" -> "closed"
                         [] keep -> mode
                         [] t = "hash" -> IF mode = "id" THEN "idComment" ELSE "comment"
                         [] mode = "initial" /\ t = "id" -> "id"
                         [] mode = "initial" /\ t = "message" -> "message"
                         [] mode \in {"id","closed"} /\ t = "alias" -> "alias"
                         [] OTHER -> mode
           /\ staged' = IF ends THEN 0 ELSE
                        IF t = "message" /\ mode = "initial" THEN step+1 ELSE staged
           /\ sent' = IF ends /\ staged > 0 THEN Append(sent,staged) ELSE sent
           /\ captured' = (captured \/ (opens /\ mode # "id"))
           /\ leaked' = (leaked \/ (keep /\ ~ends /\ (sent' # sent \/ staged' # staged)))

Next == \E t \in Tokens : Read(t)
Spec == Init /\ [][Next]_vars

ConfigOrigin == ~captured
PayloadIsInert == ~leaked
Order ==
    /\ \A j \in 1..Len(sent) : sent[j] \in 1..step
    /\ \A j,k \in 1..Len(sent) : j < k => sent[j] < sent[k]
    /\ (staged > 0 => \A j \in 1..Len(sent) : sent[j] < staged)
====
