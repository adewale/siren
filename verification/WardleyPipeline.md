# Wardley pipeline membership

The review used “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

The parser starts a pipeline with no members. Each child declaration counts toward the segment and updates that component's position. Redeclaring the pipeline resets membership. Counting only distinct names loses an update when two entries name A. The native regression reproduces Pele drawing a dashed segment at the final position even when A is the sole distinct name. Membership belongs to a single synchronous parse, with no concurrent writer.

The model considers eight actions over two child names and a reset. It assumes a single active pipeline and valid declarations, and omits the coordinates. It checks that the segment appears exactly when an earlier member preceded the most recent declaration since reset. Everystate checked 109 distinct states to depth 9. With KeepCount disabled, declaring A twice breaks AllDeclarations at depth 3 (exit 12).
