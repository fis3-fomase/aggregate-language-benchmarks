#pragma once

#include <cstdint>
#include <filesystem>
#include <span>
#include <string>
#include <variant>

#include "modes/round_plan.hpp"
#include "workload.hpp"

namespace fcpp_runner {

enum class run_mode : std::uint8_t { verify, timing, memory, comm };

//! What the runner has to do, as given on the command line.
struct run_config {
    std::filesystem::path topology;
    benchmark workload{};
    workload_params params;
    round_plan rounds;
    run_mode mode{};
};

//! The usage text, requested with `--help`.
struct cli_help {
    std::string text;
};

//! Parses `argv` (program name included); throws `usage_error` when it is not valid.
std::variant<run_config, cli_help> parse_cli(std::span<char const* const> argv);

} // namespace fcpp_runner
