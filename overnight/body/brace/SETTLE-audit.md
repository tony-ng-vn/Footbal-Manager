# Diagnostic record checks

The first supplemental run stopped on a type mismatch before scoring the additional timing arm.
In-memory decision histories store pairs as tuples, whereas loaded JSON stores lists.
The independent diagnostic checker now compares the same serialized representation on both sides.
No policy, frozen protocol, input or evaluator changed.
The unsuccessful batch remains in the CPU account.
