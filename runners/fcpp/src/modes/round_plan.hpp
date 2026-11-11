#pragma once

#include <cstddef>

namespace fcpp_runner {

//! Rounds requested on the command line (`W`, `R` and `M` of the runner contract).
struct round_plan {
    std::size_t warmup_rounds = 0;
    std::size_t measure_rounds = 0;
    std::size_t repetitions = 0;
};

} // namespace fcpp_runner
