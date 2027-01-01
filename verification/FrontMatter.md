# Front matter boundaries

The structural reader consumes a block hierarchy and a nested collection grammar before allowing a diagram to use settings. A reader with no current key can enter a mapping, list or scalar. A smaller indentation returns to the parent without consuming its next line. Greater indentation is permitted for a descendant or scalar continuation. A quoted flow value owns delimiters until a matching quote. The reader is private to one render. There is no shared mutation between requests.

[The finite model](FrontMatter.tla) explores eight tokens from two collection types, both closers, a double quote, an escape and ordinary data. It checks that quoted content leaves the collection stack untouched, escapes stay within quotes, and stack length never exceeds steps. It abstracts away indentation, UTF-8 decoding and single-quote doubling. The Blood properties separately exercise these grammar boundaries.

Everystate exhausted 2,264 distinct states (6,084 generated) at depth 9. With the quote guard removed, a double quote followed by an opening brace pushes a mapping while still inside the scalar. The negative run violates Literal at depth 3. This demonstrates a defect in the mutant. The original production bug was accepting malformed front matter because only the diagram-specific options were inspected.

Run `node tools/models.mjs` for both checks. Native regression includes the original document edits that fail before diagram detection in Pele.
