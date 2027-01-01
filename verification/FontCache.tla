---- MODULE FontCache ----
EXTENDS Naturals, FiniteSets
CONSTANTS FamilyLimit, TextLimit, LastGeneration, LastFaceCount, CheckGeneration
VARIABLES fontGeneration, faces, seenGeneration, seenFaces, families, widths,
          observed, expected, storedFallback
vars == <<fontGeneration, faces, seenGeneration, seenFaces, families, widths,
          observed, expected, storedFallback>>

\* One more key than each limit exercises both whole-map eviction paths.
\* A font key includes family, size and style. A width records the generation
\* and the observed face count of the measurement, not its numeric advance.
Fonts == 1..(FamilyLimit + 1)
Texts == 1..(TextLimit + 1)
Epoch == 1 + fontGeneration * (LastFaceCount + 1) + faces
Stamps == 0..((LastGeneration + 1) * (LastFaceCount + 1))
Empty == [t \in Texts |-> 0]
Clear == [f \in Fonts |-> Empty]
Keys(m) == {t \in Texts : m[t] # 0}

Init ==
  /\ fontGeneration = 0 /\ faces = 0
  /\ seenGeneration = 0 /\ seenFaces = 0
  /\ families = {} /\ widths = Clear
  /\ observed = 0 /\ expected = 0 /\ storedFallback = FALSE

\* forgetTextWidths signals a reset. Existing hosts invalidate lazily.
Forget ==
  /\ fontGeneration < LastGeneration
  /\ fontGeneration' = fontGeneration + 1
  /\ UNCHANGED <<faces, seenGeneration, seenFaces, families, widths, observed, expected, storedFallback>>

\* A FontFaceSet size change between synchronous render calls.
ChangeFaces ==
  /\ faces' \in 0..LastFaceCount
  /\ faces' # faces
  /\ UNCHANGED <<fontGeneration, seenGeneration, seenFaces, families, widths, observed, expected, storedFallback>>

\* canvasHost.select followed by one width call. Repeating select for
\* additional width calls has no effect in a non-reentrant synchronous draw.
\* A miss for an unready font or a long label leaves an empty slot.
Measure(f,t,eligible) ==
  LET reset == (CheckGeneration /\ seenGeneration # fontGeneration) \/ seenFaces # faces
      discard == reset \/ (f \notin families /\ Cardinality(families) >= FamilyLimit)
      base == IF discard THEN Clear ELSE widths
      values == base[f]
      cached == values[t]
      room == IF Cardinality(Keys(values)) >= TextLimit THEN Empty ELSE values
  IN /\ seenGeneration' = fontGeneration /\ seenFaces' = faces
     /\ families' = IF discard THEN {f} ELSE families \cup {f}
     /\ widths' = IF cached = 0 /\ eligible
                  THEN [base EXCEPT ![f] = [room EXCEPT ![t] = Epoch]]
                  ELSE base
     /\ observed' = IF cached = 0 THEN Epoch ELSE cached
     /\ expected' = Epoch
     /\ storedFallback' = (~eligible /\ cached = 0 /\ widths'[f][t] # 0)
     /\ UNCHANGED <<fontGeneration, faces>>

Next == Forget \/ ChangeFaces \/ (\E f \in Fonts, t \in Texts, b \in BOOLEAN : Measure(f,t,b))
Spec == Init /\ [][Next]_vars
TypeOK ==
  /\ fontGeneration \in 0..LastGeneration /\ seenGeneration \in 0..LastGeneration
  /\ faces \in 0..LastFaceCount /\ seenFaces \in 0..LastFaceCount
  /\ families \subseteq Fonts
  /\ widths \in [Fonts -> [Texts -> Stamps]]
  /\ observed \in Stamps /\ expected \in Stamps /\ storedFallback \in BOOLEAN
Bounded ==
  /\ Cardinality(families) <= FamilyLimit
  /\ \A f \in Fonts : Cardinality(Keys(widths[f])) <= TextLimit
  /\ \A f \in Fonts \ families : widths[f] = Empty
CurrentMeasurement == observed = expected
NoFallbackStored == ~storedFallback
====
