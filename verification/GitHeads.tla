---- MODULE GitHeads ----
EXTENDS Naturals
CONSTANTS CheckOwner, MaxCommits
VARIABLES active, current, count, author, ids, heads, valid
vars == <<active, current, count, author, ids, heads, valid>>
Branches == 1..3
Empty == <<0, 0>>

\* ids and author are the reference DB. heads contains only object
\* identities paired with owners, with Empty representing a null head.
Init ==
    /\ active = {1} /\ current = 1 /\ count = 0
    /\ author = [i \in 0..MaxCommits |-> 0]
    /\ ids = [b \in Branches |-> 0]
    /\ heads = [b \in Branches |-> Empty]
    /\ valid = TRUE

Branch(b) ==
    /\ b \notin active
    /\ active' = active \cup {b} /\ current' = b
    /\ ids' = [ids EXCEPT ![b] = ids[current]]
    /\ heads' = [heads EXCEPT ![b] = heads[current]]
    /\ UNCHANGED <<count, author, valid>>

Checkout(b) ==
    /\ b \in active /\ current' = b
    /\ UNCHANGED <<active, count, author, ids, heads, valid>>

\* Commit and successful merge both write a fresh head on only one branch.
Add ==
    /\ count < MaxCommits /\ count' = count + 1
    /\ author' = [author EXCEPT ![count + 1] = current]
    /\ ids' = [ids EXCEPT ![current] = count + 1]
    /\ heads' = [heads EXCEPT ![current] = <<count + 1, current>>]
    /\ UNCHANGED <<active, current>>

\* Pele resolves both IDs before checking the current commit's branch.
Allowed(b) ==
    /\ b \in active /\ b # current
    /\ ids[current] # 0 /\ ids[b] # 0
    /\ ids[current] # ids[b]
    /\ author[ids[current]] # b

Merge(b) ==
    /\ b \in active
    /\ heads[current] # Empty /\ heads[b] # Empty
    /\ heads[current] # heads[b]
    /\ (~CheckOwner \/ heads[current][2] # b)
    /\ valid' = Allowed(b)
    /\ Add

Next ==
    /\ valid
    /\ ( (Add /\ UNCHANGED valid)
         \/ (\E b \in Branches : Branch(b) \/ Checkout(b) \/ Merge(b)) )
Spec == Init /\ [][Next]_vars
SameHeads ==
    /\ current \in active
    /\ \A b \in Branches : heads[b] = <<ids[b], author[ids[b]]>>
MergeSafe == valid
====
