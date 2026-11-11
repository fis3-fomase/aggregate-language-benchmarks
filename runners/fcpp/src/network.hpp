#pragma once

#include <functional>
#include <memory>
#include <vector>

namespace fcpp_runner {

//! Synchronous, double-buffered network of aggregate devices (runner contract, section 3).
class network {
  public:
    network() = default;
    network(network const&) = delete;
    network(network&&) = delete;
    network& operator=(network const&) = delete;
    network& operator=(network&&) = delete;
    virtual ~network() = default;

    //! Runs one round on every node, then delivers the messages; returns the step checksum.
    virtual double step() = 0;

    //! The contract's `reset()`: drops every state and message, so that the next step behaves
    //! like round 1 of a fresh network.
    virtual void restart() = 0;

    //! Results computed by every node in the last round.
    [[nodiscard]] virtual std::vector<double> results() const = 0;
};

using network_factory = std::function<std::unique_ptr<network>()>;

} // namespace fcpp_runner
