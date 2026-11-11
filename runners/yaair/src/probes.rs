//! Platform probes (contract §6).

use std::time::{Duration, Instant};

/// Wall time and process CPU time elapsed since a starting point.
#[derive(Debug, Clone, Copy)]
pub struct Elapsed {
    pub wall: Duration,
    /// `None` when the platform does not expose the process CPU time.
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
            cpu: platform::process_cpu_time(),
        }
    }

    pub fn elapsed(&self) -> Elapsed {
        let wall = self.wall.elapsed();
        let cpu = platform::process_cpu_time().zip(self.cpu);
        Elapsed {
            wall,
            cpu: cpu.map(|(now, start)| now.saturating_sub(start)),
        }
    }
}

/// Rust has no garbage collector: there is nothing to collect.
pub fn collect_garbage() {}

#[cfg(unix)]
mod platform {
    use std::time::Duration;

    pub fn process_cpu_time() -> Option<Duration> {
        let mut time = libc::timespec {
            tv_sec: 0,
            tv_nsec: 0,
        };
        // SAFETY: `time` is a valid, exclusively borrowed `timespec` for the call to fill.
        let status = unsafe { libc::clock_gettime(libc::CLOCK_PROCESS_CPUTIME_ID, &mut time) };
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

    /// WASI's process CPU-time clock; runtimes that do not implement it return an error.
    pub fn process_cpu_time() -> Option<Duration> {
        // SAFETY: the call only takes integers and returns the timestamp by value.
        let nanos = unsafe { wasi::clock_time_get(wasi::CLOCKID_PROCESS_CPUTIME_ID, PRECISION_NS) };
        nanos.ok().map(Duration::from_nanos)
    }
}

#[cfg(not(any(unix, target_os = "wasi")))]
mod platform {
    use std::time::Duration;

    pub fn process_cpu_time() -> Option<Duration> {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const BUSY_TIME: Duration = Duration::from_millis(5);

    #[test]
    fn the_stopwatch_measures_wall_time() {
        let stopwatch = Stopwatch::start();
        std::thread::sleep(BUSY_TIME);
        assert!(stopwatch.elapsed().wall >= BUSY_TIME);
    }

    #[cfg(unix)]
    #[test]
    fn the_stopwatch_measures_process_cpu_time_on_unix() {
        let stopwatch = Stopwatch::start();
        while stopwatch.elapsed().wall < BUSY_TIME {}
        let cpu = stopwatch.elapsed().cpu.expect("process CPU time on unix");
        assert!(cpu > Duration::ZERO);
    }
}
