---- MODULE FrontMatter ----
EXTENDS Naturals, Sequences
CONSTANTS Guard, Bound
VARIABLES frames, quoted, step, escaped, bad, changed
vars == <<frames,quoted,step,escaped,bad,changed>>
Init ==
    /\ frames = <<>>
    /\ quoted = FALSE
    /\ step = 0
    /\ escaped = FALSE
    /\ bad = FALSE
    /\ changed = FALSE

Tokens == {"map","list","closeMap","closeList","quote","escape","plain"}
Read(t) ==
    /\ step < Bound
    /\ ~bad
    /\ step' = step+1
    /\ LET syntax == ~quoted \/ ~Guard
           push == syntax /\ t \in {"map","list"}
           pop == syntax /\ t \in {"closeMap","closeList"}
           needed == IF t = "closeMap" THEN "map" ELSE "list"
           valid == IF frames = <<>> THEN FALSE ELSE Head(frames) = needed
       IN /\ escaped' = (quoted /\ ~escaped /\ t = "escape")
          /\ quoted' = IF t = "quote" /\ ~escaped THEN ~quoted ELSE quoted
          /\ frames' = CASE push -> <<t>> \o frames
                            [] pop /\ valid -> Tail(frames)
                            [] OTHER -> frames
          /\ bad' = (pop /\ ~valid)
          /\ changed' = (changed \/ (quoted /\ (frames' # frames \/ bad')))
Next == \E t \in Tokens : Read(t)
Spec == Init /\ [][Next]_vars
Literal == ~changed
EscapedInside == escaped => quoted
Bounded == Len(frames) <= step
====
