#pragma once

#include <cstdint>
#include <optional>

//! Heap probes of the runner contract. Only the memory executables link the counting allocator
//! that replaces the global `operator new`/`operator delete`; the others report nothing.
namespace fcpp_runner::alloc_counter {

//! Bytes currently allocated through `operator new`.
std::optional<std::int64_t> live_bytes();

//! Bytes allocated through `operator new` since the process started.
std::optional<std::uint64_t> allocated_bytes();

} // namespace fcpp_runner::alloc_counter
