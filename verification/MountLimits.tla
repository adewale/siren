---- MODULE MountLimits ----
EXTENDS Naturals
CONSTANT Restore
VARIABLES hidden, shown, model, current, parsed, request, budget
vars == <<hidden,shown,model,current,parsed,request,budget>>

\* Mount A (one edge) with room for two edges.
Init == /\ hidden = FALSE /\ shown = 1 /\ model = 1 /\ current = TRUE
        /\ parsed = 2 /\ request = 1 /\ budget = 2

\* handle.update receives the same settings object with a new edge limit.
\* A successful parse while hidden queues a model for a later draw.
Update(s, limit) ==
    LET reuse == current /\ s = request /\ limit = parsed
        ok == reuse \/ s <= limit
    IN /\ request' = s /\ budget' = limit
       /\ current' = ok
       /\ parsed' = IF ok THEN limit ELSE parsed
       /\ model' = IF ok THEN s ELSE IF Restore THEN shown ELSE model
       /\ shown' = IF ok /\ ~hidden THEN s ELSE shown
       /\ UNCHANGED hidden

Hide == /\ ~hidden /\ hidden' = TRUE
        /\ UNCHANGED <<shown,model,current,parsed,request,budget>>
\* Show and synchronously refresh whatever update left pending.
Show == /\ hidden /\ hidden' = FALSE /\ shown' = model
        /\ UNCHANGED <<model,current,parsed,request,budget>>

Next == Hide \/ Show \/ (\E s \in 1..2, l \in 0..2 : Update(s,l))
Spec == Init /\ [][Next]_vars
Typed == /\ hidden \in BOOLEAN /\ current \in BOOLEAN
         /\ model \in 1..2 /\ shown \in 1..2 /\ request \in 1..2
         /\ budget \in 0..2 /\ parsed \in 1..2
Accepted == current <=> (request <= budget)
Latest == current => (model = request /\ parsed = budget)
NoRejectedPending == ~current => model = shown
====
