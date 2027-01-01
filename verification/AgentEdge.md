# Agentflow edge labels

After a source and opening `--`, the lexer enters leading whitespace,
bare text or a quoted string. A closing quote permits plain text and
whitespace before the arrow. A complete label needs some text. Another
bare pair of dashes must form a closing arrow. In
`src/diagrams/agentflow_model.blood`, `agent_edge_close` supplies a single
boundary to both `agent_rows` and `agent_link`. Before that change the
row scanner could interpret label text as the start of a node field or
split it at a newline. The state is local to one synchronous parse.

The finite model explores up to six tokens after the opener. It considers
text, a line break, an opening bracket, a quote, a bare pair and a closing
arrow. It checks that a complete label remains in one row and leaves no
pending node bracket. The quoted state treats quotes as delimiters. This
check excludes escaping, malformed input recovery, target parsing and
layout.

Everystate visited 44 distinct states at depth 7. Disabling label
protection violates WholeEdge at depth 3 after a bracket and a closing
arrow. The pre-change native renderer rejected this input. The corrected
renderer matches the pinned Pele SVG byte for byte.

    agentflow-beta TB
    A --[ --> B
    B -.- C

    node_modules/.bin/everystate -json verification/AgentEdge.tla
    node_modules/.bin/everystate -json -config verification/AgentEdgeBroken.cfg verification/AgentEdge.tla
