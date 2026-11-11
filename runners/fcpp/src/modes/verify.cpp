#include "modes/verify.hpp"

namespace fcpp_runner {

verify_report run_verify(network_factory const& make_network, std::size_t rounds) {
    auto const network = make_network();
    for (std::size_t round = 0; round < rounds; ++round) {
        network->step();
    }
    return {.results = network->results()};
}

} // namespace fcpp_runner
