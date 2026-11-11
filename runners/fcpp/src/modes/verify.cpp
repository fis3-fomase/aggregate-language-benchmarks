#include "modes/verify.hpp"

namespace fcpp_runner {

verify_report run_verify(network_factory const& make_network, round_plan const& plan) {
    auto const network = make_network();
    for (std::size_t round = 0; round < plan.measure_rounds; ++round) {
        network->step();
    }
    return {.results = network->results()};
}

} // namespace fcpp_runner
