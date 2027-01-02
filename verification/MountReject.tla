---- MODULE MountReject ----
EXTENDS Naturals
CONSTANT Restore
VARIABLES nested, visible, sizing, stale, fits, rejected, reports
vars == <<nested,visible,sizing,stale,fits,rejected,reports>>

\* 0 is the last good drawing and 1 an outer request still being drawn.
Init == /\ nested = FALSE /\ visible = 0 /\ sizing = 0 /\ stale = FALSE
        /\ fits = TRUE /\ rejected = 0 /\ reports = 0

\* fit replaces the sizing cache before a sanitizer can call back.
Stage == /\ ~nested /\ rejected = 0
         /\ nested' = TRUE /\ sizing' = 1
         /\ UNCHANGED <<visible,stale,fits,rejected,reports>>

\* An update is refused by its parser or its budget. Its options stand, and
\* they may not fit the last good drawing either (~ok). The control marks
\* the mount stale instead of restoring the committed sizing.
Reject(ok) ==
    /\ rejected < 2
    /\ rejected' = rejected + 1 /\ reports' = reports + 1 /\ fits' = ok
    /\ sizing' = IF Restore THEN 0 ELSE sizing
    /\ stale' = (stale \/ ~Restore)
    /\ UNCHANGED <<nested,visible>>

\* A stale mount draws the last good model again, which can fail and be
\* reported. Otherwise a wider element shows the cached sizing.
Resize ==
    /\ rejected > 0 /\ nested' = FALSE /\ stale' = FALSE
    /\ IF stale
       THEN IF fits
            THEN visible' = 0 /\ sizing' = 0 /\ UNCHANGED reports
            ELSE reports' = reports + 1 /\ UNCHANGED <<visible,sizing>>
       ELSE visible' = sizing /\ UNCHANGED <<sizing,reports>>
    /\ UNCHANGED <<fits,rejected>>

Next == Stage \/ Reject(TRUE) \/ Reject(FALSE) \/ Resize
Spec == Init /\ [][Next]_vars
Typed == /\ visible \in 0..1 /\ sizing \in 0..1 /\ rejected \in 0..2
         /\ reports \in Nat /\ nested \in BOOLEAN
         /\ stale \in BOOLEAN /\ fits \in BOOLEAN
LastGood == visible = 0
ReportOnce == reports = rejected
====
