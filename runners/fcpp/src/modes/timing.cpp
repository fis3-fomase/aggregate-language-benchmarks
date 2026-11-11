#include "modes/timing.hpp"

#include "probes.hpp"

namespace fcpp_runner {

namespace {

//! Steps run after a restart so that every inbox holds a message when the timer starts.
constexpr std::size_t priming_steps = 2;

std::optional<std::int64_t> cpu_elapsed_since(std::optional<std::int64_t> start) {
    auto const end = probes::cpu_ns();
    if (!start || !end) {
        return std::nullopt;
    }
    return *end - *start;
}

double run_steps(network& network, std::size_t steps) {
    double checksum = 0;
    for (std::size_t step = 0; step < steps; ++step) {
        checksum += network.step();
    }
    return checksum;
}

} // namespace

timing_report run_timing(network_factory const& make_network, round_plan const& plan) {
    auto const network = make_network();
    timing_report report;

    auto const cold_start = probes::wall_ns();
    report.checksum = network->step();
    report.cold_round_ns = probes::wall_ns() - cold_start;
    if (plan.warmup_rounds > 0) {
        report.checksum += run_steps(*network, plan.warmup_rounds - 1);
    }

    for (std::size_t repetition = 0; repetition < plan.repetitions; ++repetition) {
        network->restart();
        run_steps(*network, priming_steps);
        probes::collect_garbage();
        auto const wall_start = probes::wall_ns();
        auto const cpu_start = probes::cpu_ns();
        report.checksum += run_steps(*network, plan.measure_rounds);
        report.samples.push_back({
            .wall_ns = probes::wall_ns() - wall_start,
            .cpu_ns = cpu_elapsed_since(cpu_start),
        });
    }
    return report;
}

} // namespace fcpp_runner
