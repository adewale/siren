---- MODULE UsecaseSymbols ----
EXTENDS Naturals
CONSTANT Guard
VARIABLES phase, kind, pendingNote, endpoint, implicit, allowed
vars == <<phase,kind,pendingNote,endpoint,implicit,allowed>>
Init ==
    /\ phase = "collect"
    /\ kind = "absent" /\ pendingNote = FALSE /\ endpoint = FALSE
    /\ implicit = FALSE /\ allowed = FALSE
Collect ==
    /\ phase = "collect"
    /\ UNCHANGED <<implicit,allowed>>
    /\ \/ /\ kind = "absent" /\ kind' \in {"actor","case","json","boundary","edge"}
          /\ UNCHANGED <<phase,pendingNote,endpoint>>
       \/ /\ pendingNote' = TRUE /\ UNCHANGED <<phase,kind,endpoint>>
       \/ /\ endpoint' = TRUE /\ UNCHANGED <<phase,kind,pendingNote>>
       \/ /\ phase' = "resolve" /\ UNCHANGED <<kind,endpoint,pendingNote>>
Resolve ==
    /\ phase = "resolve"
    /\ implicit' = (kind = "absent" /\ (endpoint \/ (~Guard /\ pendingNote)))
    /\ allowed' = ((~endpoint \/ kind \in {"actor","case","json"} \/ implicit') /\
                   (~pendingNote \/ kind \in {"actor","case"} \/ implicit'))
    /\ phase' = "finished"
    /\ UNCHANGED <<kind,pendingNote,endpoint>>
Next == Collect \/ Resolve
Spec == Init /\ [][Next]_vars
ValidTargets ==
    /\ implicit => (kind = "absent" /\ endpoint)
    /\ phase = "finished" /\ allowed /\ pendingNote => (kind \in {"actor","case"} \/ implicit)
    /\ phase = "finished" /\ kind \in {"actor","case"} => allowed
====
