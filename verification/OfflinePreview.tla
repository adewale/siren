---- MODULE OfflinePreview ----
EXTENDS Naturals
CONSTANT Guard
VARIABLES draft, pending, expected, current, ready, urls, issued, snapshot
vars == <<draft,pending,expected,current,ready,urls,issued,snapshot>>

\* Each edit or example selection has a fresh identity, even for equal input.
\* Preview URLs use 1..3, download URLs use 4..5. Zero means absent.
Init ==
    /\ draft = 1 /\ pending = {} /\ expected = "waiting"
    /\ current = 0 /\ ready = 0 /\ urls = [u \in 0..5 |-> 0]
    /\ issued = 0 /\ snapshot = [i \in 1..2 |-> 0]

\* Synchronous invalidation happens before the next debounced render.
Edit ==
    /\ draft < 3 /\ draft' = draft+1 /\ expected' = "waiting"
    /\ current' = 0 /\ ready' = 0 /\ urls' = [urls EXCEPT ![current] = 0]
    /\ UNCHANGED <<pending,issued,snapshot>>

\* A blank source or a synchronous error has no candidate to decode.
Show(valid) ==
    /\ expected = "waiting"
    /\ expected' = IF valid THEN "decoding" ELSE "empty"
    /\ current' = IF valid THEN draft ELSE 0
    /\ urls' = IF valid THEN [urls EXCEPT ![draft] = draft] ELSE urls
    /\ pending' = IF valid THEN pending \cup {draft} ELSE pending
    /\ UNCHANGED <<draft,ready,issued,snapshot>>

\* The oracle tracks the latest draft, independently of the Blob guard.
Decode(candidate,ok) ==
    /\ candidate \in pending
    /\ pending' = pending \ {candidate}
    /\ expected' = IF candidate # draft THEN expected
                   ELSE IF ok THEN "ready" ELSE "empty"
    /\ IF Guard /\ current # candidate
       THEN UNCHANGED <<current,ready,urls>>
       ELSE IF ok
            THEN /\ ready' = candidate /\ UNCHANGED <<current,urls>>
            ELSE /\ current' = 0 /\ ready' = 0
                 /\ urls' = [urls EXCEPT ![current] = 0]
    /\ UNCHANGED <<draft,issued,snapshot>>

\* An SVG is the decoded Blob. Source snapshots use values 4..6.
Save(svg) ==
    /\ issued < 2 /\ (~svg \/ ready # 0)
    /\ issued' = issued+1
    /\ snapshot' = [snapshot EXCEPT ![issued+1] = IF svg THEN draft ELSE 3+draft]
    /\ urls' = [urls EXCEPT ![4+issued] = IF svg THEN ready ELSE 3+draft]
    /\ UNCHANGED <<draft,pending,expected,current,ready>>

Retire(i) ==
    /\ snapshot[i] # 0
    /\ snapshot' = [snapshot EXCEPT ![i] = 0]
    /\ urls' = [urls EXCEPT ![3+i] = 0]
    /\ UNCHANGED <<draft,pending,expected,current,ready,issued>>

Next == Edit \/ (\E b \in BOOLEAN : Show(b) \/ Save(b))
             \/ (\E i \in 1..3, b \in BOOLEAN : Decode(i,b))
             \/ (\E i \in 1..2 : Retire(i))
Spec == Init /\ [][Next]_vars
FreshPreview ==
    /\ current = (IF expected \in {"decoding","ready"} THEN draft ELSE 0)
    /\ ready = (IF expected = "ready" THEN draft ELSE 0)
    /\ (draft \in pending) = (expected = "decoding")
    /\ \A i \in 1..3 : urls[i] = (IF i = current THEN i ELSE 0)
SavedSnapshot == \A i \in 1..2 : urls[3+i] = snapshot[i]
====
