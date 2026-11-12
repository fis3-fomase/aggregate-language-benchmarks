#include "app.hpp"

#include <exception>
#include <stdexcept>
#include <variant>

#include "cli.hpp"
#include "modes/comm.hpp"
#include "modes/memory.hpp"
#include "modes/timing.hpp"
#include "modes/verify.hpp"
#include "network_factory.hpp"
#include "output.hpp"
#include "topology.hpp"
#include "usage_error.hpp"

namespace fcpp_runner {

namespace {

constexpr int exit_success = 0;
constexpr int exit_failure = 1;
constexpr int exit_usage = 2;

nlohmann::ordered_json execute(run_config const& config) {
    auto const graph = load_topology(config.topology);
    network_factory const factory = [&] {
        return make_network(config.workload, graph, config.params);
    };
    switch (config.mode) {
    case run_mode::verify:
        return to_json(run_verify(factory, config.rounds));
    case run_mode::timing:
        return to_json(run_timing(factory, config.rounds));
    case run_mode::memory:
        return to_json(run_memory(factory, config.rounds));
    case run_mode::comm:
        return to_json(run_comm(factory, config.rounds));
    }
    throw std::invalid_argument("unknown mode");
}

} // namespace

int run(std::span<char const* const> argv, std::ostream& out, std::ostream& err) {
    try {
        auto const request = parse_cli(argv);
        if (auto const* help = std::get_if<cli_help>(&request)) {
            out << help->text;
        } else {
            out << execute(std::get<run_config>(request)).dump() << '\n';
        }
        return exit_success;
    } catch (usage_error const& error) {
        err << "usage error: " << error.what() << '\n';
        return exit_usage;
    } catch (std::exception const& error) {
        err << "error: " << error.what() << '\n';
        return exit_failure;
    }
}

} // namespace fcpp_runner
