#pragma once

#include <cstdint>
#include <map>
#include <string>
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

//! Benchmarks by their command-line name.
std::map<std::string, benchmark> const& benchmarks_by_name();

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
