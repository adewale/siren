# Reusing recurring drawings

A source with a successful [validation](Validation.md) gets an opaque key
when next requested. If a fresh draw with that key succeeds, the binding
can retain the immutable Blood response. The [single preview](Preview.md)
still covers adjacent requests. New sources do not consume a slot in the
recurring cache. The cache evicts in insertion order, with ceilings of
1,024 entries, 65,536 UTF-16 units per source and response pair and
2,097,152 units total. These bounds measure text lengths, not process RSS.

Both tiers require stable default measurement, natural width, no edits,
no host callbacks and a time-independent drawing. Output projection runs
again, including link handling, final length checks and new result objects.
A new font epoch invalidates old drawings. Clearing the validation map
retires its keys even if the underlying responses await FIFO eviction.
Public models retain their own identity and never enter this cache.

Independent reviews traced admission, replacement and nested calls. A
failed projection cannot promote a response. The [real tests](../tests/repeat.mjs)
cover unsuccessful publication, registration, changed fonts, entry and
size pressure, callback bypass and fresh draws across the corpus.

The model tracks two sources, two font epochs and arbitrary response
eviction. A completed draw abstracts synchronous validation and publication.
It excludes the adjacent preview, unobservable retired keys, private
measurements, FIFO order and interrupted calls. [PreviewCommit](PreviewCommit.md)
covers interruption and reentrancy. Everystate exhausted 33 states.
The control ignores the font epoch. Two draws, a font change and another
draw violate CurrentFonts at depth 5 by returning the earlier metrics.
