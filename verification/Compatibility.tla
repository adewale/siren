---- MODULE Compatibility ----
EXTENDS Naturals
CONSTANTS SuiteCount, TrustReport
VARIABLES mode, phase, tested, differences, report
vars == <<mode, phase, tested, differences, report>>

\* One process with the strict or --report argument. An earlier summary
\* may be present, but the new process starts with no observations.
Init ==
  /\ mode \in {"strict","development"}
  /\ phase = "checkout"
  /\ tested = 0
  /\ differences = {}
  /\ report \in {"missing","pass","fail"}

\* verifyCheckout, package pin, corpus identity and API export checks.
Begin ==
  /\ phase = "checkout"
  /\ phase' = "testing"
  /\ differences' \in {{}, {0}}
  /\ UNCHANGED <<mode, tested, report>>

\* Collapse each nonempty suite to the bit used by gaps. The rows
\* include render errors, API differences and invalid SVG.
Observe ==
  /\ phase = "testing"
  /\ tested < SuiteCount
  /\ tested' = tested + 1
  /\ differences' \in {differences, differences \cup {tested + 1}}
  /\ UNCHANGED <<mode, phase, report>>

\* Last writeFileSync of compatibility.mjs, before the exit decision.
Publish ==
  /\ phase = "testing"
  /\ tested = SuiteCount
  /\ phase' = "decide"
  /\ report' = IF differences = {} THEN "pass" ELSE "fail"
  /\ UNCHANGED <<mode, tested, differences>>

\* Another invocation may overwrite the summary before process exit.
Overwrite ==
  /\ phase \in {"testing","decide"}
  /\ report' \in {"pass","fail"}
  /\ UNCHANGED <<mode, phase, tested, differences>>

\* Exceptional paths, including malformed inputs, never authorize release.
Abort ==
  /\ phase \in {"checkout","testing","decide"}
  /\ phase' = "blocked"
  /\ UNCHANGED <<mode, tested, differences, report>>

\* A report-only run is ineligible, even if it returns success.
Decide ==
  /\ phase = "decide"
  /\ phase' = IF mode = "strict" /\
                  (IF TrustReport THEN report = "pass" ELSE differences = {})
              THEN "eligible" ELSE "blocked"
  /\ UNCHANGED <<mode, tested, differences, report>>

Next == Begin \/ Observe \/ Publish \/ Overwrite \/ Abort \/ Decide
TypeOK ==
  /\ mode \in {"strict","development"}
  /\ phase \in {"checkout","testing","decide","eligible","blocked"}
  /\ tested \in 0..SuiteCount
  /\ differences \subseteq 0..tested
  /\ report \in {"missing","pass","fail"}

FreshFullPass ==
  phase = "eligible" => mode = "strict" /\ tested = SuiteCount /\ differences = {}
====
