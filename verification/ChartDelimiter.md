# Quoted chart names

An independent reviewer used the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

Quadrant axes and points and radar curves transition from ordinary text to quoted names and back. An arrow, class marker, opening brace or comment marker within a name must remain literal. A first-match search used to truncate such labels. Native probes reproduced this with a quoted axis containing an arrow and a radar name containing an opening brace. Ten probes then matched the pinned renderer after the delimiter scans respected quotes. Each call owns its cursor. There is no concurrent update in this scan.

The model compares the selected delimiter position with the first delimiter seen outside quotes for up to ten tokens. Each token is a quote, delimiter or other text. This abstracts a complete delimiter as one token and omits escape sequences, indentation, line normalization and validation of an unterminated quote.

Everystate checked 121 distinct states at depth 11. Disabling quote protection selected the delimiter at token 2 immediately after a quote. QuoteAware failed at depth 3 with exit 12.
