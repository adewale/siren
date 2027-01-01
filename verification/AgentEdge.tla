---- MODULE AgentEdge ----
EXTENDS Naturals
CONSTANT Protect
VARIABLES mode, bracket, split, n
vars == <<mode,bracket,split,n>>

\* Begin after a source and opening -- token, before the edge label.
Init == mode = "lead" /\ bracket = FALSE /\ split = FALSE /\ n = 0
Alphabet == {"text","break","open","quote","pair","arrow"}
Lex(t) ==
    CASE mode = "emptyQuote" -> IF t = "quote" THEN "emptyTail" ELSE "quoted"
      [] mode = "quoted" -> IF t = "quote" THEN "after" ELSE "quoted"
      [] t = "arrow" -> IF mode \in {"lead","emptyTail"} THEN "invalid" ELSE "closed"
      [] t = "pair" -> "invalid"
      [] t = "break" -> mode
      [] t = "quote" -> IF mode = "lead" THEN "emptyQuote" ELSE "invalid"
      [] OTHER -> "bare"

Scan(t) ==
    /\ mode \notin {"invalid","closed"} /\ n < 6
    /\ mode' = Lex(t) /\ n' = n+1
    \* Without protection an unmatched [ starts a node field or a break
    \* after text cuts a statement. A break after -- can still be joined.
    /\ bracket' = (bracket \/ (~Protect /\ t = "open"))
    /\ split' = (split \/ (~Protect /\ ~bracket /\ mode = "bare" /\ t = "break"))

Next == \E t \in Alphabet : Scan(t)
Spec == Init /\ [][Next]_vars
WholeEdge == mode = "closed" => ~split /\ ~bracket
====
