#pragma once

#include <stdexcept>

namespace fcpp_runner {

//! Invalid command line: the runner exits with status 2.
class usage_error : public std::runtime_error {
  public:
    using std::runtime_error::runtime_error;
};

} // namespace fcpp_runner
