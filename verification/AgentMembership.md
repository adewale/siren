# Agentflow membership and collapse audit

The independent reviewer used the Everystate guide and the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

A declaration first registers an ID. A flow claims each unowned member on closing. A global declaration cancels the claim even if the flow closed earlier. In `agent_resolve` (3fb95cb), a collapsed flow first hides its descendants in closure order and assigns them a visible representative. `agent_prepare` projects edge endpoints onto those representatives. The solver ignores hidden frames and installs the surviving claims in reverse closure order, excluding links that would close a cycle. Each render has a private graph and no concurrent writer.

The reviewer checked 23 inputs against pinned Pele. A flow containing a second block with the same ID had been rejected, and connectors had been treated as global even when a flow claimed them. These are different from a true parent cycle. Reuse a single frame identity for repeated declarations and reserve global membership for explicit global blocks. The native properties cover both declaration orders and the two-container cycle seen in the Mermaid corpus.

The model starts with every possible winning parent for three groups and one task, excluding self-claims. It varies global task status and all sets of collapsed groups. Three collapse steps precede the three parent installation steps. The invariants require acyclic containment, a reason for every rejected claim, release of global tasks and a visible representative. The model assumes the parser has already collected claims and flags. It excludes geometry, tokenization and rendering details.

When A contains B, B contains C, and C contains A, a collapsed A must represent all three. Previously Siren dropped A’s claim on B first and displayed B and C too. The agentflow native property checks cycles with two through seven frames.

Everystate exhausted 12,096 states at depth 7. With the cycle guard disabled, the negative control violated NoCycle at depth 6 after group 3 claimed group 2 and group 2 claimed group 3.

Run both checks from the repository root.

    node_modules/.bin/everystate -json verification/AgentMembership.tla
    node_modules/.bin/everystate -json -config verification/AgentMembershipBroken.cfg verification/AgentMembership.tla
