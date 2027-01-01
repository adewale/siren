# Requirement style order

The parser in `src/diagrams/requirement.blood` reads a declaration, attaches
fields until the closing brace, then accepts style statements. Styles act
on the nodes known at that point. A name selects the requirement first,
or the element if no requirement is known. A class assignment stores
membership and copies its current declarations. A later class definition
copies its additions to existing members. Direct style statements append
to the same log. The last value for each property wins. All transitions
run synchronously within one render.

The model checks this rule from Pele's `src/diagrams/requirement/db.ts`
for up to six statements, two node kinds sharing one name, one named
class and one property with two possible values. It compares the last
value in each node's applied style log with the expected value after each
statement. It excludes tokenization, multi-ID lists, the default class,
CSS validation and the copy budget. The positive configuration checks
the intended separation of identities. Everystate explored 1,421 distinct
states. Run both configurations with `node tools/models.mjs`.

The negative control conflates the two logs by name. It fails `Resolved`
(exit 12) after declaring a requirement, declaring the same-named element,
then styling the requirement. This was reproduced in the native parser
during review. The following diagram gave both nodes a red fill, while
Pele gave only the requirement a red fill.

```
requirementDiagram
requirement A {
id: 1
}
element A {
type: bar
}
style A fill:red
```
