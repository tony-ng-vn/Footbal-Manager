"""Paired bootstrap draws with bounded temporary arrays."""
import numpy as np


def bootstrap_sums(rng, resamples, *columns):
    """Sum each column over the same sampled openings in each replicate."""
    n = len(columns[0])
    if not n or any(len(column) != n for column in columns):
        raise ValueError("Expected nonempty columns of equal length")
    # Keep each draw intact so the RNG stream and reduction order stay the same.
    # Usually at most 512 KiB of int64 indices plus one gathered column.
    batch = max(1, 65536 // n)
    sums = tuple(np.empty(resamples, dtype=column.sum().dtype) for column in columns)
    for start in range(0, resamples, batch):
        end = min(start + batch, resamples)
        indices = rng.integers(0, n, size=(end - start, n))
        for column, out in zip(columns, sums):
            out[start:end] = column[indices].sum(axis=1)
    return sums
