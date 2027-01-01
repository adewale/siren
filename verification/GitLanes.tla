---- MODULE GitLanes ----
\* git_parse assigns a numeric slot to the checked-out branch. Sorting the
\* output lanes must preserve the branch identity and its most recent commit.
EXTENDS Naturals
CONSTANTS RestoreSlot, MaxCommits
VARIABLES mainFirst, branched, heads, current, selected, latest, count, done

\* 1 is main and 2 is dev. Slot 2 is unused until branch dev.
Init ==
  /\ mainFirst = TRUE /\ branched = FALSE
  /\ heads = <<0,0>>
  /\ current = 1 /\ selected = 1 /\ latest = 0 /\ count = 0
  /\ done = FALSE

\* git_statement("branch dev") forks the checked-out head and switches to dev.
Branch ==
  /\ ~branched
  /\ branched' = TRUE /\ current' = 2 /\ selected' = 2
  /\ heads' = <<heads[1],heads[1]>>
  /\ UNCHANGED <<mainFirst,latest,count,done>>

\* checkout or switch loads the destination branch's head.
Checkout ==
  /\ branched /\ current' = 3-current /\ selected' = 3-selected
  /\ latest' = heads[3-current]
  /\ UNCHANGED <<mainFirst,branched,heads,count,done>>

\* Successful git_statement commit. Fresh IDs are numbered from one.
Commit ==
  /\ count < MaxCommits
  /\ count' = count + 1 /\ latest' = count+1
  /\ heads' = [heads EXCEPT ![current] = count+1]
  /\ UNCHANGED <<mainFirst,branched,current,selected,done>>

\* git_parse final lane sort. Either order can arise from the input metadata.
Sort ==
  /\ done' = TRUE
  /\ mainFirst' \in BOOLEAN
  /\ ~branched => mainFirst'
  /\ heads' = IF mainFirst' THEN heads ELSE <<heads[2],heads[1]>>
  /\ current' = IF ~mainFirst' /\ RestoreSlot THEN 3-current ELSE current
  /\ UNCHANGED <<branched,selected,latest,count>>

Next == ~done /\ (Branch \/ Checkout \/ Commit \/ Sort)
TypeOK ==
  /\ mainFirst \in BOOLEAN /\ branched \in BOOLEAN /\ done \in BOOLEAN
  /\ current \in 1..2 /\ selected \in 1..2
  /\ count \in 0..MaxCommits /\ latest \in 0..count
  /\ heads \in [1..2 -> 0..count]
CurrentBranch == selected = (IF mainFirst THEN current ELSE 3-current)
CurrentHead == heads[current] = latest
====
