---- MODULE EditorPreview ----
EXTENDS Naturals
CONSTANT Guard
VARIABLES draft, phase, expected, pending, candidate, visible, ready, error,
          urls, issued, snapshot
vars == <<draft,phase,expected,pending,candidate,visible,ready,error,urls,issued,snapshot>>

\* Drafts also identify preview URLs. Downloads have independent URLs 4 and 5.
\* A URL maps to its content (zero means absent). Index zero is a no-op slot.
Init ==
    /\ draft = 1 /\ phase = "waiting" /\ expected = 0 /\ pending = {}
    /\ candidate = 0 /\ visible = 0 /\ ready = 0 /\ error = FALSE
    /\ urls = [u \in 0..5 |-> 0] /\ issued = 0 /\ snapshot = [i \in 1..2 |-> 0]

\* Editing and retrying preserve a visibly stale image. Selecting or resetting
\* a sample also revokes the visible URL. Already-started decodes may settle.
Queue(reset) ==
    /\ draft < 3 /\ draft' = draft+1 /\ phase' = "waiting"
    /\ expected' = IF reset THEN 0 ELSE expected
    /\ visible' = IF reset THEN 0 ELSE visible
    /\ candidate' = 0 /\ ready' = 0 /\ error' = FALSE
    /\ LET kept == [urls EXCEPT ![candidate] = 0]
       IN urls' = IF reset THEN [kept EXCEPT ![visible] = 0] ELSE kept
    /\ UNCHANGED <<pending,issued,snapshot>>

\* Only the current worker reply can start a decode. Rejection includes
\* blank/oversize input, worker failure or deadline, and SVG validation.
Render(valid) ==
    /\ phase = "waiting"
    /\ phase' = IF valid THEN "decoding" ELSE "error"
    /\ error' = ~valid
    /\ candidate' = IF valid THEN draft ELSE 0
    /\ urls' = IF valid THEN [urls EXCEPT ![draft] = draft] ELSE urls
    /\ pending' = IF valid THEN pending \cup {draft} ELSE pending
    /\ UNCHANGED <<draft,expected,visible,ready,issued,snapshot>>

\* Decode timeout retires the URL, but cannot unschedule the promise.
Timeout ==
    /\ candidate # 0 /\ phase' = "error" /\ error' = TRUE
    /\ urls' = [urls EXCEPT ![candidate] = 0] /\ candidate' = 0
    /\ UNCHANGED <<draft,expected,pending,visible,ready,issued,snapshot>>

\* The oracle uses generation and phase, independent of candidate identity.
Decode(i,ok) ==
    /\ i \in pending /\ pending' = pending \ {i}
    /\ LET live == i = draft /\ phase = "decoding"
       IN /\ phase' = IF ~live THEN phase ELSE IF ok THEN "ready" ELSE "error"
          /\ expected' = IF live /\ ok THEN draft ELSE expected
    /\ IF Guard /\ candidate # i
       THEN UNCHANGED <<candidate,visible,ready,error,urls>>
       ELSE /\ candidate' = 0 /\ error' = ~ok
            /\ IF ok
               THEN /\ visible' = i /\ ready' = i
                    /\ urls' = [urls EXCEPT ![visible] = 0]
               ELSE /\ urls' = [urls EXCEPT ![candidate] = 0]
                    /\ UNCHANGED <<visible,ready>>
    /\ UNCHANGED <<draft,issued,snapshot>>

\* Source can always be saved. Its snapshot values 4..6 distinguish it
\* from the corresponding SVG. The oracle records the draft at click time.
Save(svg) ==
    /\ issued < 2 /\ (~svg \/ ready # 0)
    /\ issued' = issued+1
    /\ snapshot' = [snapshot EXCEPT ![issued+1] = IF svg THEN draft ELSE 3+draft]
    /\ urls' = [urls EXCEPT ![4+issued] = IF svg THEN ready ELSE 3+draft]
    /\ UNCHANGED <<draft,phase,expected,pending,candidate,visible,ready,error>>

Retire(i) ==
    /\ snapshot[i] # 0
    /\ snapshot' = [snapshot EXCEPT ![i] = 0]
    /\ urls' = [urls EXCEPT ![3+i] = 0]
    /\ UNCHANGED <<draft,phase,expected,pending,candidate,visible,ready,error,issued>>

Next == Timeout \/ (\E b \in BOOLEAN : Queue(b) \/ Render(b) \/ Save(b))
                \/ (\E i \in 1..3, b \in BOOLEAN : Decode(i,b))
                \/ (\E i \in 1..2 : Retire(i))
Spec == Init /\ [][Next]_vars
FreshPreview ==
    /\ visible = expected
    /\ candidate = (IF phase = "decoding" THEN draft ELSE 0)
    /\ ready = (IF phase = "ready" THEN draft ELSE 0)
    /\ error = (phase = "error")
    /\ (candidate # 0 => candidate \in pending)
    /\ \A i \in 1..3 : urls[i] = (IF i = candidate \/ i = visible THEN i ELSE 0)
SavedSnapshot == \A i \in 1..2 : urls[3+i] = snapshot[i]
====
