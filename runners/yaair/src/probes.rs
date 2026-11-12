//! Platform probes (contract §6).

use std::time::{Duration, Instant};

/// Wall time and CPU time of the calling thread elapsed since a starting point.
#[derive(Debug, Clone, Copy)]
pub struct Elapsed {
    pub wall: Duration,
    /// `None` when the platform does not expose the thread CPU time.
    pub cpu: Option<Duration>,
}

#[derive(Debug, Clone, Copy)]
pub struct Stopwatch {
    wall: Instant,
    cpu: Option<Duration>,
}

impl Stopwatch {
    pub fn start() -> Self {
        Self {
            wall: Instant::now(),
            cpu: platform::thread_cpu_time(),
        }
    }

    pub fn elapsed(&self) -> Elapsed {
        let wall = self.wall.elapsed();
        let cpu = platform::thread_cpu_time().zip(self.cpu);
        Elapsed {
            wall,
            cpu: cpu.map(|(now, start)| now.saturating_sub(start)),
        }
    }
}

/// Rust has no garbage collector: there is nothing to collect.
pub fn collect_garbage() {}

const STATUS_FILE: &str = "/proc/self/status";
const PEAK_RSS_FIELD: &str = "VmHWM:";

/// Peak resident set of this process in KiB, `None` without `/proc` (on WASI it is read
/// through the preopened `/`, so it is the peak of the hosting wasmtime process).
pub fn peak_rss_kib() -> Option<u64> {
    let status = std::fs::read_to_string(STATUS_FILE).ok()?;
    parse_peak_rss_kib(&status)
}

fn parse_peak_rss_kib(status: &str) -> Option<u64> {
    let line = status
        .lines()
        .find_map(|line| line.strip_prefix(PEAK_RSS_FIELD))?;
    line.split_whitespace().next()?.parse().ok()
}

pub use heap::{allocated_bytes, live_bytes};

/// Heap counters: exact only in builds that install the counting allocator.
#[cfg(feature = "count-alloc")]
mod heap {
    use crate::alloc_counter;

    /// Bytes currently allocated on the heap.
    pub fn live_bytes() -> Option<u64> {
        Some(alloc_counter::live_bytes())
    }

    /// Bytes allocated on the heap since the process started.
    pub fn allocated_bytes() -> Option<u64> {
        Some(alloc_counter::allocated_bytes())
    }
}

#[cfg(not(feature = "count-alloc"))]
mod heap {
    pub fn live_bytes() -> Option<u64> {
        None
    }

    pub fn allocated_bytes() -> Option<u64> {
        None
    }
}

#[cfg(unix)]
mod platform {
    use std::time::Duration;

    pub fn thread_cpu_time() -> Option<Duration> {
        let mut time = libc::timespec {
            tv_sec: 0,
            tv_nsec: 0,
        };
        // SAFETY: `time` is a valid, exclusively borrowed `timespec` for the call to fill.
        let status = unsafe { libc::clock_gettime(libc::CLOCK_THREAD_CPUTIME_ID, &mut time) };
        if status != 0 {
            return None;
        }
        let seconds = u64::try_from(time.tv_sec).ok()?;
        let nanos = u32::try_from(time.tv_nsec).ok()?;
        Some(Duration::new(seconds, nanos))
    }
}

#[cfg(target_os = "wasi")]
mod platform {
    use std::time::Duration;

    /// Finest precision the clock may round to, in nanoseconds.
    const PRECISION_NS: u64 = 1;

    /// WASI's thread CPU-time clock; runtimes that do not implement it return an error.
    pub fn thread_cpu_time() -> Option<Duration> {
        // SAFETY: the call only takes integers and returns the timestamp by value.
        let nanos = unsafe { wasi::clock_time_get(wasi::CLOCKID_THREAD_CPUTIME_ID, PRECISION_NS) };
        nanos.ok().map(Duration::from_nanos)
    }
}

#[cfg(not(any(unix, target_os = "wasi")))]
mod platform {
    use std::time::Duration;

    pub fn thread_cpu_time() -> Option<Duration> {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const BUSY_TIME: Duration = Duration::from_millis(5);
    const STATUS: &str = "Name:\tyaair\nVmPeak:\t  30000 kB\nVmHWM:\t   12345 kB\n";

    #[test]
    fn the_peak_resident_set_is_the_vmhwm_line() {
        assert_eq!(parse_peak_rss_kib(STATUS), Some(12_345));
    }

    #[test]
    fn the_peak_resident_set_is_unknown_without_a_vmhwm_line() {
        assert_eq!(parse_peak_rss_kib("Name:\tyaair\n"), None);
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn the_peak_resident_set_of_this_process_is_read_from_proc() {
        assert!(peak_rss_kib().is_some_and(|peak| peak > 0));
    }

    #[test]
    fn the_stopwatch_measures_wall_time() {
        let stopwatch = Stopwatch::start();
        std::thread::sleep(BUSY_TIME);
        assert!(stopwatch.elapsed().wall >= BUSY_TIME);
    }

    #[cfg(unix)]
    #[test]
    fn the_stopwatch_measures_thread_cpu_time_on_unix() {
        let stopwatch = Stopwatch::start();
        while stopwatch.elapsed().wall < BUSY_TIME {}
        let cpu = stopwatch.elapsed().cpu.expect("thread CPU time on unix");
        assert!(cpu > Duration::ZERO);
    }
}
