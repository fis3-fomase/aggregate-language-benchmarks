//! Global allocator that counts the heap bytes it hands out (feature `count-alloc`).
//!
//! A reallocation counts as the allocation of a block of the new size and the release of
//! the old one, whether or not the block moves.

use std::alloc::{GlobalAlloc, Layout, System};
use std::sync::atomic::{AtomicU64, Ordering};

static LIVE_BYTES: AtomicU64 = AtomicU64::new(0);
static ALLOCATED_BYTES: AtomicU64 = AtomicU64::new(0);

#[global_allocator]
static ALLOCATOR: CountingAllocator = CountingAllocator;

/// Forwards every request to the system allocator and counts the bytes.
struct CountingAllocator;

/// Bytes currently allocated.
pub fn live_bytes() -> u64 {
    LIVE_BYTES.load(Ordering::Relaxed)
}

/// Bytes allocated since the process started.
pub fn allocated_bytes() -> u64 {
    ALLOCATED_BYTES.load(Ordering::Relaxed)
}

fn record_allocation(block: *mut u8, size: usize) -> *mut u8 {
    if !block.is_null() {
        let size = size as u64;
        LIVE_BYTES.fetch_add(size, Ordering::Relaxed);
        ALLOCATED_BYTES.fetch_add(size, Ordering::Relaxed);
    }
    block
}

fn record_release(size: usize) {
    LIVE_BYTES.fetch_sub(size as u64, Ordering::Relaxed);
}

// SAFETY: every request is forwarded unchanged to `System`, which upholds the contract.
unsafe impl GlobalAlloc for CountingAllocator {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        // SAFETY: the caller upholds `GlobalAlloc::alloc`'s contract.
        record_allocation(unsafe { System.alloc(layout) }, layout.size())
    }

    unsafe fn alloc_zeroed(&self, layout: Layout) -> *mut u8 {
        // SAFETY: the caller upholds `GlobalAlloc::alloc_zeroed`'s contract.
        record_allocation(unsafe { System.alloc_zeroed(layout) }, layout.size())
    }

    unsafe fn dealloc(&self, block: *mut u8, layout: Layout) {
        // SAFETY: the caller upholds `GlobalAlloc::dealloc`'s contract.
        unsafe { System.dealloc(block, layout) };
        record_release(layout.size());
    }

    unsafe fn realloc(&self, block: *mut u8, layout: Layout, new_size: usize) -> *mut u8 {
        // SAFETY: the caller upholds `GlobalAlloc::realloc`'s contract.
        let resized = unsafe { System.realloc(block, layout, new_size) };
        if !resized.is_null() {
            record_release(layout.size());
        }
        record_allocation(resized, new_size)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::hint::black_box;

    const BLOCK: usize = 1 << 20;

    #[test]
    fn counts_allocations_and_reallocations_at_their_full_size() {
        let before = allocated_bytes();
        let mut buffer: Vec<u8> = black_box(Vec::with_capacity(BLOCK));
        buffer.reserve_exact(2 * BLOCK);
        black_box(&buffer);
        assert!(allocated_bytes() - before >= 3 * BLOCK as u64);
    }

    #[test]
    fn live_bytes_include_the_blocks_still_allocated() {
        let buffer: Vec<u8> = black_box(Vec::with_capacity(BLOCK));
        assert!(live_bytes() >= BLOCK as u64);
        drop(buffer);
    }
}
