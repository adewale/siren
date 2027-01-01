# Agentflow membership and collapse audit

The independent reviewer used the Everystate guide and the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

A declaration first registers an ID. A flow claims each unowned member on closing. A global declaration cancels the claim even if the flow closed earlier. Resolution installs parent links in reverse closure order, excluding links that would close a cycle. The renderer then replaces a hidden endpoint with its outermost collapsed ancestor and skips internal edges whose distinct endpoints map to that same ancestor. Each render has a private graph and no concurrent writer.

The reviewer checked 23 inputs against pinned Pele. A flow containing a second block with the same ID had been rejected, and connectors had been treated as global even when a flow claimed them. These are different from a true parent cycle. Reuse a single frame identity for repeated declarations and reserve global membership for explicit global blocks. The native properties cover both declaration orders and the two-container cycle seen in the Mermaid corpus.

The model starts with every possible winning parent for three groups and one task, excluding self-claims. It varies global task status and all sets of collapsed groups. Each step installs the next group's claims or resolves the visible representative of the task. The invariants require acyclic containment, a reason for every rejected claim, release of global tasks and a visible representative. The model assumes the parser has already collected claims and flags. It excludes geometry, tokenization and rendering details.

Everystate exhausted 8,640 states at depth 5. With the cycle guard disabled, the negative control violated NoCycle at depth 3 after group 3 claimed group 2 and group 2 claimed group 3.

Run both checks from the repository root.

    node_modules/.bin/everystate -json verification/AgentMembership.tla
    node_modules/.bin/everystate -json -config verification/AgentMembershipBroken.cfg verification/AgentMembership.tla
