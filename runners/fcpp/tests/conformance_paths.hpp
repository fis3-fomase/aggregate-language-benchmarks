#pragma once

#include <filesystem>

namespace fcpp_runner::testing {

inline std::filesystem::path conformance_dir() {
    return CONFORMANCE_DIR;
}

inline std::filesystem::path topology_file(char const* name) {
    return conformance_dir() / "topologies" / name;
}

} // namespace fcpp_runner::testing
