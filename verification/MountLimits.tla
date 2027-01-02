---- MODULE MountLimits ----
EXTENDS Naturals
CONSTANT Refit
VARIABLES hidden, shown, model, current, request, budget, width, fitted
vars == <<hidden,shown,model,current,request,budget,width,fitted>>

\* Mount A (one edge) with room for two edges.
Init == /\ hidden = FALSE /\ shown = 1 /\ model = 1 /\ current = TRUE
        /\ request = 1 /\ budget = 2 /\ width = 1 /\ fitted = 1

\* A mount keeps its text. Blood reads it, and can reject it, only on a
\* draw. An update while hidden is therefore pending until Show.
Update(s, limit) ==
    LET ok == hidden \/ s <= limit
    IN /\ request' = s /\ budget' = limit
       /\ current' = ok
       /\ model' = IF ok THEN s ELSE shown
       /\ shown' = IF ok /\ ~hidden THEN s ELSE shown
       /\ fitted' = IF ok /\ ~hidden THEN width ELSE fitted
       /\ UNCHANGED <<hidden,width>>

Hide == /\ ~hidden /\ hidden' = TRUE
        /\ UNCHANGED <<shown,model,current,request,budget,width,fitted>>
\* Show at either width and synchronously refresh. A rejected draft falls
\* back to the last drawing, which still has to be fitted.
Show(w) ==
    LET rejected == current /\ request > budget
    IN /\ hidden /\ hidden' = FALSE /\ width' = w
       /\ shown' = IF rejected THEN shown ELSE model
       /\ model' = IF rejected THEN shown ELSE model
       /\ current' = (current /\ ~rejected)
       /\ fitted' = IF rejected /\ ~Refit THEN fitted ELSE w
       /\ UNCHANGED <<request,budget>>

Next == Hide \/ (\E w \in 1..2 : Show(w)) \/ (\E s \in 1..2, l \in 0..2 : Update(s,l))
Spec == Init /\ [][Next]_vars
Typed == /\ hidden \in BOOLEAN /\ current \in BOOLEAN
         /\ model \in 1..2 /\ shown \in 1..2 /\ request \in 1..2
         /\ budget \in 0..2 /\ width \in 1..2 /\ fitted \in 1..2
Accepted == ~hidden => (current <=> (request <= budget))
Latest == (~hidden /\ current) => shown = request
NoRejectedPending == ~current => model = shown
Fitted == ~hidden => fitted = width
====
