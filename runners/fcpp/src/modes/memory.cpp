#include "modes/memory.hpp"

#include "alloc_counter.hpp"
#include "probes.hpp"

namespace fcpp_runner {

namespace {

template <typename T>
std::optional<T> growth(std::optional<T> before, std::optional<T> after) {
    if (!before || !after) {
        return std::nullopt;
    }
    return *after - *before;
}

void run_steps(network& network, std::size_t steps) {
    for (std::size_t step = 0; step < steps; ++step) {
        network.step();
    }
}

} // namespace

memory_report run_memory(network_factory const& make_network, round_plan const& plan) {
    probes::collect_garbage();
    auto const live_before = alloc_counter::live_bytes();
    auto const network = make_network();
    run_steps(*network, plan.warmup_rounds);
    probes::collect_garbage();
    auto const retained = growth(live_before, alloc_counter::live_bytes());

    auto const allocated_before = alloc_counter::allocated_bytes();
    run_steps(*network, plan.measure_rounds);
    return {
        .retained_bytes = retained,
        .allocated_bytes = growth(allocated_before, alloc_counter::allocated_bytes()),
        .peak_rss_kib = probes::peak_rss_kib(),
    };
}

} // namespace fcpp_runner
