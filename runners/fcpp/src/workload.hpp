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
    int depth = 8;
    int width = 4;
    int branches = 4;
    int payload_len = 1;
};

//! Parses the `--params` JSON object; throws `usage_error` when it is not valid.
workload_params parse_params(std::string_view json);

} // namespace fcpp_runner
