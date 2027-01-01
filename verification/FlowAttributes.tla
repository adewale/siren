---- MODULE FlowAttributes ----
EXTENDS Naturals

CONSTANTS SingleQuotes, Limit
VARIABLES opening, mode, consumed, fields, closed
vars == <<opening, mode, consumed, fields, closed>>

\* Start immediately after a colon, scanning one quoted property.
Init ==
    /\ opening \in {"double", "single"}
    /\ mode = "awaiting"
    /\ consumed = 0
    /\ fields = 0
    /\ closed = FALSE

\* flow_attribute_end accepts the opening quote of the value.
Open ==
    /\ mode = "awaiting"
    /\ mode' = IF opening = "double" \/ SingleQuotes THEN opening ELSE "plain"
    /\ UNCHANGED <<opening, consumed, fields, closed>>

\* flow_properties and the enclosing node scanner see the same data.
\* A quote escape consumes a complete backslash pair or doubled apostrophe.
Read(ch) ==
    /\ mode \in {"single", "double", "plain"}
    /\ consumed < Limit
    /\ (ch # "brace" \/ opening = "double")
    /\ consumed' = consumed + 1
    /\ fields' = IF mode = "plain" /\ ch \in {"comma","newline"} THEN fields+1 ELSE fields
    /\ closed' = closed \/ (mode = "plain" /\ ch = "brace")
    /\ UNCHANGED <<mode, opening>>

\* Finish the string, then let the outer mapping close.
Finish ==
    /\ mode \in {"single", "double", "plain"}
    /\ mode' = "done"
    /\ fields' = fields + 1
    /\ closed' = TRUE
    /\ UNCHANGED <<opening, consumed>>

Next == Open \/ Finish \/ (\E ch \in {"comma","newline","brace","other","escape"}: Read(ch))
Spec == Init /\ [][Next]_vars
TypeOK ==
    /\ mode \in {"single","double","awaiting","plain","done"}
    /\ opening \in {"double","single"}
    /\ consumed \in 0..Limit
    /\ fields \in 0..(Limit+1)
    /\ closed \in BOOLEAN
Intact == IF mode = "done" THEN closed /\ fields = 1 ELSE ~closed /\ fields = 0
====
