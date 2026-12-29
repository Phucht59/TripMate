//! Pure For You ordering. The host has already checked every post and attachment.
//! Only numeric, window-local labels enter the module. No allocation or host calls.
#![no_std]

use core::ptr::addr_of_mut;

const LIMIT: usize = 24;
const PROMOTION: u32 = 1;
const EDITORIAL: u32 = 2;

#[repr(C)]
#[derive(Clone, Copy)]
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

fn score(item: Item, prior: &[u8], all: &[Item; LIMIT]) -> f64 {
    let mut value = item.base;
    // Preserve the operation order (including subtractions) for exact ties.
    for (distance, &index) in prior.iter().rev().take(6).enumerate() {
        let last = all[index as usize];
        if distance > 0 && last.author == item.author {
            value -= if distance == 1 { 1.7 } else { 0.44 };
        }
        if item.caption != 0 && item.caption == last.caption {
            value -= if distance == 0 { 6.0 } else { 1.25 };
        } else if item.prefix != 0 && item.prefix == last.prefix {
            value -= if distance == 0 { 1.5 } else { 0.25 };
        }
        if item.trip != 0 && item.trip == last.trip {
            value -= 2.2;
        }
        if item.places & last.places != 0 {
            value -= if distance == 0 { 2.8 } else { 0.42 };
        }
        if distance < 3 {
            let k = (distance + 1) as f64;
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
    }
    value
}

#[no_mangle]
pub extern "C" fn order(length: usize) -> *const u8 {
    if length == 0 || length > LIMIT {
        return core::ptr::null();
    }
    let Buffer { items, indices } = unsafe { &mut *addr_of_mut!(BUFFER) };
    let mut pools = [0u32; 2];
    let mut authors = [0u32; LIMIT];
    let mut places = [0u32; 32];
    for (i, item) in items[..length].iter().enumerate() {
        if item.author as usize >= LIMIT {
            return core::ptr::null();
        }
        pools[(item.flags & PROMOTION) as usize] |= 1 << i;
        authors[item.author as usize] |= 1 << i;
        if item.primary != 0 {
            places[item.primary.trailing_zeros() as usize] |= 1 << i;
        }
    }
    let mut n = 0;
    let mut previous_author = u32::MAX;
    let mut previous_places = 0;
    // Always visit low bits first, including equal-score candidates.
    for mut pool in pools {
        while pool != 0 {
            let size = pool.count_ones();
            let mut remaining = pool;
            let mut best = pool.trailing_zeros() as usize;
            let mut high = f64::NEG_INFINITY;
            let mut priority = false;
            while remaining != 0 {
                let i = remaining.trailing_zeros() as usize;
                remaining &= remaining - 1;
                let item = items[i];
                let count = (authors[item.author as usize] & pool).count_ones();
                let repeated = previous_author == item.author;
                let urgent = !repeated && count * 2 > size;
                if (repeated && count < size) || (priority && !urgent) {
                    continue;
                }
                let mut value = score(item, &indices[..n], items);
                if item.primary != 0 && item.primary & previous_places == 0
                    && (places[item.primary.trailing_zeros() as usize] & pool).count_ones() * 2 > size
                {
                    value += 3.0;
                }
                if (urgent && !priority) || value > high {
                    high = value;
                    best = i;
                    priority = urgent;
                }
            }
            indices[n] = best as u8;
            previous_author = items[best].author;
            previous_places = items[best].places;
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
