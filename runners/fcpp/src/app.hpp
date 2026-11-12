#pragma once

#include <ostream>
#include <span>

namespace fcpp_runner {

//! Runs the runner on `argv` (program name included): prints one JSON report line on `out` and
//! diagnostics on `err`, and returns the exit status (0 success, 1 failure, 2 usage error).
int run(std::span<char const* const> argv, std::ostream& out, std::ostream& err);

} // namespace fcpp_runner
