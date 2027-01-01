---- MODULE SchemaRows ----
EXTENDS Naturals
CONSTANTS PreserveQuotes, Limit
VARIABLES source, block, quote, steps, complete, closed
vars == <<source,block,quote,steps,complete,closed>>

\* Input grammar, independent of the reader. Inside a quoted comment
\* or name both a physical newline and a closing brace can be payload.
Quotes == {"comment","name"}
Inputs == {"open","stop","line","comment","name","text"}
Allows(c) ==
    CASE source = "outside" -> c \in {"open","line"}
      [] source = "fields" -> c # "open"
      [] OTHER -> TRUE
After(c) ==
    CASE source = "outside" -> IF c = "open" THEN "fields" ELSE source
      [] source \in Quotes -> IF c = source THEN "fields" ELSE source
      [] c = "stop" -> "outside"
      [] c \in Quotes -> c
      [] OTHER -> source

\* schema_rows. An unquoted closing brace ends the active record. The
\* negative control forgets the active delimiter at a physical newline.
Read(c) ==
    IF quote # "plain"
    THEN /\ quote' = IF c = quote \/ (c = "line" /\ ~PreserveQuotes)
                      THEN "plain" ELSE quote
         /\ UNCHANGED <<block,closed>>
    ELSE /\ quote' = IF c \in Quotes THEN c ELSE "plain"
         /\ block' = (c = "open" \/ (block /\ c # "stop"))
         /\ closed' = IF block /\ c = "stop" THEN closed + 1 ELSE closed

Init ==
    /\ source = "outside" /\ block = FALSE /\ quote = "plain"
    /\ steps = 0 /\ complete = 0 /\ closed = 0
Next ==
    /\ steps < Limit /\ steps' = steps + 1
    /\ \E c \in Inputs :
       /\ Allows(c)
       /\ source' = After(c)
       /\ complete' = IF source = "fields" /\ c = "stop" THEN complete + 1 ELSE complete
       /\ Read(c)
InTable == quote = "plain" \/ block
SafeSplit == closed = complete
Spec == Init /\ [][Next]_vars
====
