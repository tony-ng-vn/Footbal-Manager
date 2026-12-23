// SAFETY: the fixture harness provides disjoint, aligned, live buffers.
#[no_mangle]
pub unsafe extern "C" fn visibility(
    input: *const f64,
    len: usize,
    out: *mut u32,
    rows: usize,
) -> u32 {
    if rows.checked_mul(66) != Some(len) {
        return 0;
    }
    let data = std::slice::from_raw_parts(input, len);
    let masks = std::slice::from_raw_parts_mut(out, rows);
    for (p, o) in data.chunks_exact(66).zip(masks) {
        let mut mask = 0u32;
        for j in 0..21 {
            let (x, y, d) = (p[3 + j], p[24 + j], p[45 + j]);
            if x * p[0] + y * p[1] < p[2] * d {
                continue;
            }
            let mut seen = true;
            for k in 0..21 {
                if k == j {
                    continue;
                }
                let (dx, dy) = (p[3 + k], p[24 + k]);
                let along = dx * x + dy * y;
                let cross = dx * y - dy * x;
                if along > 0.0 && along < d * d && cross < 0.24 * d && cross > -0.24 * d {
                    seen = false;
                    break;
                }
            }
            if seen {
                mask |= 1 << j;
            }
        }
        *o = mask;
    }
    1
}
