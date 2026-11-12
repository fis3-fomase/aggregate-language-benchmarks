#include "modes/comm.hpp"

namespace fcpp_runner {

namespace {

//! FCPP's own serialization (`fcpp::common::osstream`) of the broadcast message.
constexpr char const* wire_format = "fcpp-osstream";

//! FCPP broadcasts one message per round: every neighbor receives the same bytes. Its alignment
//! paths are hashed into a single trace, so their depth is not observable.
node_messages describe(broadcast const& sent) {
    return {
        .entries = sent.entries,
        .max_depth = std::nullopt,
        .bytes_to = std::vector<std::size_t>(sent.recipients, sent.bytes),
        .broadcastable = true,
    };
}

} // namespace

comm_report run_comm(network_factory const& make_network, round_plan const& plan) {
    auto const network = make_network();
    for (std::size_t round = 0; round < plan.warmup_rounds; ++round) {
        network->step();
    }
    comm_report report{.wire_format = wire_format, .nodes = {}};
    for (auto const& sent : network->broadcasts()) {
        report.nodes.push_back(describe(sent));
    }
    return report;
}

} // namespace fcpp_runner
