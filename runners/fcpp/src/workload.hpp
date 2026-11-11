#pragma once

#include <cstdint>
#include <string_view>

namespace fcpp_runner {

enum class benchmark : std::uint8_t {
    noop,
    state_counter,
    nbr_min,
    gradient,
    channel,
    call_depth,
    comm_width,
    domain_branch,
    vector_payload,
};

//! Structural parameters of the parametric workloads (ignored by the others).
struct workload_params {
    static constexpr int default_depth = 8;
    static constexpr int default_width = 4;
    static constexpr int default_branches = 4;

    int depth = default_depth;
    int width = default_width;
    int branches = default_branches;
    int payload_len = 1;
};

//! Parses the `--params` JSON object; throws `usage_error` when it is not valid.
workload_params parse_params(std::string_view json);

} // namespace fcpp_runner
