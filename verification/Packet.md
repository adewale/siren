# Packet cursor

The parser starts at zero. A successful field appends an inclusive interval and moves the cursor to its end plus one. A gap, overlap, zero width or out-of-range endpoint returns no model. Each call owns its fields, so concurrent callers share no cursor.

The model enumerates successful appends through eight bits. It checks contiguity, cursor consistency and capacity in 256 reachable states. Exhausting capacity is terminal. Disabling the start check admits [1,1] as the very first field and violates NoGaps. The parser checks the start against the cursor before appending. Rejection semantics, tokenization, numeric overflow and row drawing are outside the model.
