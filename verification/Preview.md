# Last drawing

Two distinct source strings and three font generations can interleave indefinitely. A draw either qualifies for reuse or forces a new rendering. A failed validation never reaches this state machine. Returning a value from a different generation violates the invariant even when its text matches.

The negative control ignores the font generation. Changing the font between two calls on the same source exposes a stale result. The model assumes that every relevant font change increments the epoch, and that the registry rejects time-dependent families, ineligible options, edited models and plugins before declaring a call eligible. It abstracts strings by identity and does not model the JS font service. [The runtime tests](../tests/repeat.mjs) exercise these guards, replacement of a preloaded face without a loading event, mutations to returned objects and a sequence of calls with failing requests.

[Recurring previews](Recurring.md) have a separate owner key per successful validation. The binding reuses the raw rendering only. Empty options and requests with a fixed clock can now qualify. Explicit nondefault parser limits force a redraw in the differential controls.
