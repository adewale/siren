# Cynefin item scope

An independent reviewer used “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

A domain starts an item list. A title or transition closes it. Retaining the previous domain then allows a stray item to attach to the wrong list. In the old parser, a complex domain containing a quoted item, a title and another bare quoted item was accepted. The native regression checks Pele's rejection. The state is local to a single synchronous parse, with no shared writer.

The model covers eight statements, two domains, titles, transitions and items. It assumes completed tokens and checks the item owner's identity at the point of use, including an empty owner indicating rejection. It omits coordinates, quoted strings and the surrounding grammar. Everystate verified 25 distinct states to depth 9. With Close disabled the trace starts a clear domain, adds a title and reads an item. DomainOwnership fails at depth 4 (exit 12).
