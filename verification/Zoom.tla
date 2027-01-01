---- MODULE Zoom ----
EXTENDS Naturals
CONSTANT CarryFocus
VARIABLES live, level, focus, following, contact
vars == <<live,level,focus,following,contact>>
Controls == {"in","out","reset"}
Enabled(z) == (IF z < 2 THEN {"in"} ELSE {}) \cup
              (IF z > 0 THEN {"out","reset"} ELSE {})
Init ==
  /\ live = TRUE /\ level = 0 /\ focus = "outside"
  /\ following = FALSE /\ contact = "idle"
\* Keyboard activation. offer() moves focus before returning from the event.
Activate ==
  /\ live /\ contact = "idle"
  /\ \E button \in Enabled(level):
       LET next == CASE button = "in" -> level+1
                     [] button = "out" -> level-1
                     [] OTHER -> 0
       IN /\ level' = next
          /\ focus' = IF button \in Enabled(next) \/ ~CarryFocus THEN button
                      ELSE IF next = 2 THEN "out" ELSE "in"
          /\ following' = (next > 0)
  /\ UNCHANGED <<live,contact>>
\* Press an anchor. While zoomed, capture its descendant, keeping its target.
Press ==
  /\ live /\ contact = "idle" /\ contact' = "link"
  /\ focus' = "outside"
  /\ UNCHANGED <<live,level,following>>
\* Cross the drag threshold on an enlarged drawing.
Drag ==
  /\ live /\ level > 0 /\ contact = "link"
  /\ contact' = "drag"
  /\ UNCHANGED <<live,level,focus,following>>
\* A pointerup or pointercancel ends the contact. Chromium checks link dispatch.
Release ==
  /\ live /\ contact # "idle"
  /\ contact' = "idle"
  /\ UNCHANGED <<live,level,focus,following>>
\* A new SVG discards pointers whose targets may have been detached.
Finish(keep) ==
  /\ live /\ level' = 0 /\ contact' = "idle"
  /\ following' = FALSE /\ focus' = "outside"
  /\ live' = keep
\* Tear down the mounted view, including captured scroll listeners.
Destroy == Finish(FALSE)
Refresh == Finish(TRUE)
Next == Activate \/ Press \/ Drag \/ Release \/ Refresh \/ Destroy
Spec == Init /\ [][Next]_vars
Typed ==
  /\ live \in BOOLEAN /\ level \in 0..2 /\ following \in BOOLEAN
  /\ focus \in Controls \cup {"outside"}
  /\ contact \in {"idle","link","drag"}
FocusValid == focus = "outside" \/ focus \in Enabled(level)
FollowingValid == following = (live /\ level > 0)
ContactValid == (contact = "drag" => level > 0) /\ (~live => contact = "idle")
====
