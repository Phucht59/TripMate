//! Pure For You ordering. The host has already checked every post and attachment.
//! Only numeric, window-local labels enter the module. No allocation or host calls.
#![no_std]

use core::ptr::addr_of_mut;

const LIMIT: usize = 24;
const PROMOTION: u32 = 1;
const EDITORIAL: u32 = 2;

#[repr(C)]
struct Item {
    base: f64,
    author: u32,
    prefix: u32,
    caption: u32,
    trip: u32,
    format: u32,
    flags: u32,
    primary: u32,
    places: u32,
    cities: u32,
    topics: u32,
}

const _: () = assert!(size_of::<Item>() == 48);

#[repr(C)]
struct Buffer {
    items: [Item; LIMIT],
    indices: [u8; LIMIT],
}

// Numeric fields can all be zero. The host fills one bounded, synchronous
// request before calling order. There are no imports that could re-enter it.
static mut BUFFER: Buffer = unsafe { core::mem::zeroed() };

#[no_mangle]
pub extern "C" fn input() -> *mut u8 {
    addr_of_mut!(BUFFER).cast()
}

// Subtract in exactly the same order as the JS fallback, including for
// ties. Only the nearest three posts have distinct distance penalties.
#[inline(always)]
fn discount<const D: usize>(item: &Item, last: &Item, mut value: f64) -> f64 {
    if D > 0 && last.author == item.author {
        value -= if D == 1 { 1.7 } else { 0.44 };
    }
    if item.caption != 0 && item.caption == last.caption {
        value -= if D == 0 { 6.0 } else { 1.25 };
    } else if item.prefix != 0 && item.prefix == last.prefix {
        value -= if D == 0 { 1.5 } else { 0.25 };
    }
    if item.trip != 0 && item.trip == last.trip {
        value -= 2.2;
    }
    if item.places & last.places != 0 {
        value -= if D == 0 { 2.8 } else { 0.42 };
    }
    if D < 3 {
        let k = (D + 1) as f64;
        if item.cities & last.cities != 0 {
            value -= 0.6 / k;
        }
        if item.topics & last.topics != 0 {
            value -= 0.32 / k;
        }
        if item.format == last.format {
            value -= 0.32 / k;
        }
        if item.flags & last.flags & EDITORIAL != 0 {
            value -= 0.36 / k;
        }
    }
    value
}

#[inline(always)]
fn score(item: &Item, prior: &[&Item], high: f64, bonus: f64) -> f64 {
    let mut value = item.base;
    for (distance, last) in prior.iter().rev().take(6).enumerate() {
        value = match distance {
            0 => discount::<0>(item, last, value),
            1 => discount::<1>(item, last, value),
            2 => discount::<2>(item, last, value),
            _ => discount::<3>(item, last, value),
        };
        // Later deductions cannot raise this bound. Equality can still
        // win on source order. Keep the bonus last to avoid rounding drift.
        if value + bonus < high {
            break;
        }
    }
    value
}

// Within a pool, at most one author and one primary place can each
// have a strict majority. Singletons never qualify in a contested pool.
struct Groups {
    masks: [u32; LIMIT],
    length: usize,
    largest: u32,
}

impl Groups {
    fn from_masks(masks: &[u32]) -> Self {
        let mut groups = Self {
            masks: [0; LIMIT],
            length: 0,
            largest: 0,
        };
        for &mask in masks {
            let count = mask.count_ones();
            if count > 1 {
                groups.masks[groups.length] = mask;
                groups.length += 1;
                groups.largest = groups.largest.max(count);
            }
        }
        groups
    }

    #[inline(always)]
    fn majority(&self, pool: u32, size: u32) -> u32 {
        if self.largest * 2 > size {
            for &mask in &self.masks[..self.length] {
                if (mask & pool).count_ones() * 2 > size {
                    return mask & pool;
                }
            }
        }
        0
    }
}

// Bit positions follow descending base score. Returned indices still
// refer to the original input, which also decides all ties.
#[inline(always)]
fn best_bit(
    items: &[Item; LIMIT],
    sorted: &[usize; LIMIT],
    prior: &[&Item],
    mut remaining: u32,
    popular: u32,
) -> usize {
    let mut best = remaining.trailing_zeros() as usize;
    if remaining.is_power_of_two() {
        return best;
    }
    let mut high = f64::NEG_INFINITY;
    while remaining != 0 {
        let i = remaining.trailing_zeros() as usize;
        remaining &= remaining - 1;
        let item = &items[sorted[i]];
        let bonus = if popular & (1 << i) != 0 { 3.0 } else { 0.0 };
        // A later candidate can still receive a primary-place bonus.
        if item.base + bonus < high {
            if remaining & popular == 0 {
                break;
            }
            continue;
        }
        let value = score(item, prior, high, bonus) + bonus;
        if value > high || (value == high && sorted[i] < sorted[best]) {
            high = value;
            best = i;
        }
    }
    best
}

#[no_mangle]
pub extern "C" fn order(length: usize) -> *const u8 {
    if length == 0 || length > LIMIT {
        return core::ptr::null();
    }
    // SAFETY: input and order share a single synchronous, non-reentrant
    // Wasm instance. The caller cannot access this buffer during ranking.
    let Buffer { items, indices } = unsafe { &mut *addr_of_mut!(BUFFER) };
    // Sort only indices. A low bit now visits a high base score first.
    let mut sorted = [0usize; LIMIT];
    for i in 0..length {
        let base = items[i].base;
        if !base.is_finite() {
            return core::ptr::null();
        }
        let mut j = i;
        while j > 0 && items[sorted[j - 1]].base < base {
            sorted[j] = sorted[j - 1];
            j -= 1;
        }
        sorted[j] = i;
    }
    let mut pools = [0u32; 2];
    let mut authors = [0u32; LIMIT];
    let mut places = [0u32; 32];
    for (i, &index) in sorted[..length].iter().enumerate() {
        let item = &items[index];
        if item.author as usize >= LIMIT {
            return core::ptr::null();
        }
        pools[(item.flags & PROMOTION) as usize] |= 1 << i;
        authors[item.author as usize] |= 1 << i;
        if item.primary != 0 {
            places[item.primary.trailing_zeros() as usize] |= 1 << i;
        }
    }
    let author_groups = Groups::from_masks(&authors);
    let place_groups = Groups::from_masks(&places);
    let mut n = 0;
    let mut recent = [&items[0]; LIMIT];
    let mut previous_group = 0;
    let mut previous_places = 0;
    // Separate promotions while preserving the six-post history across pools.
    for mut pool in pools {
        while pool != 0 {
            let mut remaining = pool & !previous_group;
            if remaining == 0 {
                remaining = pool;
            }
            let size = pool.count_ones();
            let mut popular = 0;
            if !remaining.is_power_of_two() {
                // Count in the full pool, before excluding the previous author.
                let major = author_groups.majority(pool, size);
                if remaining & major != 0 {
                    remaining &= major;
                }
                popular = place_groups.majority(pool, size);
                if popular != 0 {
                    let first = sorted[popular.trailing_zeros() as usize];
                    if items[first].primary & previous_places != 0 {
                        popular = 0;
                    }
                }
            }
            let best = best_bit(items, &sorted, &recent[..n], remaining, popular);
            let index = sorted[best];
            let item = &items[index];
            recent[n] = item;
            indices[n] = index as u8;
            previous_group = authors[item.author as usize];
            previous_places = item.places;
            pool &= !(1 << best);
            n += 1;
        }
    }
    indices.as_ptr()
}

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}
