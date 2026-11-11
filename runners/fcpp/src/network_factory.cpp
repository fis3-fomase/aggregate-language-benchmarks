#include "network_factory.hpp"

#include <stdexcept>

#include "fcpp_network.hpp"
#include "programs.hpp"

namespace fcpp_runner {

namespace {

template <typename Workload>
std::unique_ptr<network> make(topology const& graph, workload_params const& params) {
    return std::make_unique<fcpp_network<Workload>>(graph, params);
}

} // namespace

std::unique_ptr<network> make_network(benchmark workload, topology const& graph,
                                      workload_params const& params) {
    namespace workloads = fcpp::coordination::bench::workloads;
    switch (workload) {
    case benchmark::noop:
        return make<workloads::noop>(graph, params);
    case benchmark::state_counter:
        return make<workloads::state_counter>(graph, params);
    case benchmark::nbr_min:
        return make<workloads::nbr_min>(graph, params);
    case benchmark::gradient:
        return make<workloads::gradient>(graph, params);
    case benchmark::channel:
        return make<workloads::channel>(graph, params);
    case benchmark::call_depth:
        return make<workloads::call_depth>(graph, params);
    case benchmark::comm_width:
        return make<workloads::comm_width>(graph, params);
    case benchmark::domain_branch:
        return make<workloads::domain_branch>(graph, params);
    case benchmark::vector_payload:
        return make<workloads::vector_payload>(graph, params);
    }
    throw std::invalid_argument("unknown benchmark");
}

} // namespace fcpp_runner
