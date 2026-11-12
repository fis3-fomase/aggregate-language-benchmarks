#include "alloc_counter.hpp"

namespace fcpp_runner::alloc_counter {

std::optional<std::int64_t> live_bytes() {
    return std::nullopt;
}

std::optional<std::uint64_t> allocated_bytes() {
    return std::nullopt;
}

} // namespace fcpp_runner::alloc_counter
