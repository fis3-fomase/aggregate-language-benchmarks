#pragma once

#include <array>
#include <cstddef>
#include <memory>
#include <vector>

#include "network.hpp"

namespace fcpp_runner::testing {

struct network_calls {
    std::size_t created = 0;
    std::size_t steps = 0;
    std::size_t restarts = 0;
};

//! Test double counting how a mode drives its network.
class recording_network final : public network {
  public:
    static constexpr double step_checksum = 1.5;
    static constexpr std::array sent{
        broadcast{.entries = 2, .bytes = 26, .recipients = 3},
        broadcast{.entries = 0, .bytes = 2, .recipients = 0},
    };

    explicit recording_network(network_calls& calls) : calls_{&calls} { ++calls.created; }

    double step() override {
        ++calls_->steps;
        return step_checksum;
    }

    void restart() override { ++calls_->restarts; }

    [[nodiscard]] std::vector<double> results() const override { return {}; }

    [[nodiscard]] std::vector<broadcast> broadcasts() const override {
        return {sent.begin(), sent.end()};
    }

  private:
    network_calls* calls_;
};

inline network_factory recording_factory(network_calls& calls) {
    return [&calls] { return std::make_unique<recording_network>(calls); };
}

} // namespace fcpp_runner::testing
