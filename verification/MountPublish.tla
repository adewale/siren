---- MODULE MountPublish ----
EXTENDS Naturals
CONSTANT Invalidate
VARIABLES phase, version, owner, visible, widthCache, stale, expected
vars == <<phase,version,owner,visible,widthCache,stale,expected>>

\* 0 is an existing drawing, 1 the outer request, 2 a nested draw.
Init == /\ phase = "start" /\ version = 0 /\ owner = 1
        /\ visible = 0 /\ widthCache = 0 /\ stale = FALSE /\ expected = 0

\* fit has a natural SVG but the host has not returned its sanitized fragment.
Fit == /\ phase = "start" /\ phase' = "callback"
       /\ version' = 1 /\ widthCache' = 1
       /\ UNCHANGED <<owner,visible,stale,expected>>

\* A sanitizer can return normally, update the same handle successfully,
\* reject an update or replace the mount and take ownership.
Return ==
    /\ phase = "callback" /\ phase' = "resume"
    /\ expected' = 1
    /\ UNCHANGED <<version,owner,visible,widthCache,stale>>

Reject ==
    /\ phase = "callback" /\ phase' = "resume"
    /\ version' = 2 /\ stale' = Invalidate
    /\ UNCHANGED <<owner,visible,widthCache,expected>>

Nested(newOwner, newVersion) ==
    /\ phase = "callback" /\ phase' = "resume"
    /\ owner' = newOwner /\ version' = newVersion
    /\ visible' = 2 /\ expected' = 2 /\ widthCache' = 2
    /\ UNCHANGED stale

\* put may publish only if no later request took precedence.
Resume ==
    LET publish == owner = 1 /\ version = 1
    IN /\ phase = "resume" /\ phase' = "resize"
       /\ visible' = IF publish THEN 1 ELSE visible
       /\ UNCHANGED <<owner,version,widthCache,stale,expected>>

\* A resize can reuse the staged natural SVG unless refresh forces a redraw.
Refresh == /\ phase = "resize" /\ phase' = "done"
           /\ visible' = IF stale THEN expected ELSE widthCache
           /\ UNCHANGED <<version,owner,widthCache,stale,expected>>

Next == Fit \/ Return \/ Reject \/ Nested(1,2) \/ Nested(2,1) \/ Resume \/ Refresh
Spec == Init /\ [][Next]_vars
Typed == /\ phase \in {"start","callback","resume","resize","done"}
         /\ version \in 0..2 /\ owner \in 1..2 /\ visible \in 0..2
         /\ widthCache \in 0..2 /\ expected \in 0..2 /\ stale \in BOOLEAN
NoStaleDrawing == phase \in {"resize","done"} => visible = expected
====
