#pragma once

#include <algorithm>
#include <bit>
#include <cmath>
#include <functional>
#include <limits>
#include <vector>

#include "lib/beautify.hpp"
#include "lib/component/base.hpp"
#include "lib/component/calculus.hpp"
#include "lib/component/storage.hpp"
#include "lib/coordination/basics.hpp"
#include "lib/coordination/utils.hpp"

//! Aggregate programs of the benchmark workloads and the FCPP component combination running them.
namespace fcpp::coordination::bench {

namespace tags {
struct is_source {};
struct is_target {};
struct nbr_weight {};
struct payload {};
struct result {};
struct depth {};
struct width {};
struct branches {};
} // namespace tags

constexpr real_t infinity = std::numeric_limits<real_t>::infinity();

//! Weighted distance from the closest source: `share(+inf) { d -> min over nbrs of d + weight }`.
FUN real_t metric(ARGS, bool source, field<real_t> const& weight) {
    CODE
    return nbr(CALL, infinity, [&](field<real_t> const& distance) {
        return min_hood(CALL, distance + weight, source ? real_t{0} : infinity);
    });
}
FUN_EXPORT metric_t = common::export_list<nbr_t<real_t>>;

//! Minimum of `local` gossiped over the network: `share(+inf) { f -> min(local, min of f) }`.
FUN real_t gossip_min(ARGS, real_t local) {
    CODE
    return nbr(CALL, infinity,
               [&](field<real_t> const& known) { return std::min(local, min_hood(CALL, known)); });
}
FUN_EXPORT gossip_min_t = common::export_list<nbr_t<real_t>>;

//! Minimum of `value` among the device and its aligned neighbors.
FUN real_t min_of_neighbors(ARGS, real_t value) {
    CODE
    return min_hood(CALL, nbr(CALL, value));
}
FUN_EXPORT min_of_neighbors_t = common::export_list<nbr_t<real_t>>;

//! `depth` nested aggregate calls (each one an alignment scope) around a neighbor minimum.
FUN real_t nested(ARGS, int depth, real_t value) {
    CODE
    if (depth <= 1) {
        return min_of_neighbors(CALL, value) + 1;
    }
    return nested(CALL, depth - 1, value) + 1;
}
FUN_EXPORT nested_t = min_of_neighbors_t;

//! `level` nested branches on the bits of `partition` around a neighbor minimum: devices of
//! different partitions end up in different domains and do not align.
FUN real_t tree(ARGS, unsigned level, unsigned partition, real_t value) {
    CODE
    if (level == 0) {
        return min_of_neighbors(CALL, value);
    }
    bool const bit = ((partition >> (level - 1U)) & 1U) != 0;
    return split(CALL, bit, [&] { return tree(CALL, level - 1U, partition, value); });
}
FUN_EXPORT tree_t = min_of_neighbors_t;

using payload_t = std::vector<real_t>;

//! Component-wise sum of `payload` over the device and its neighbors (whole vectors exchanged).
FUN payload_t payload_sum(ARGS, payload_t const& payload) {
    CODE
    return fold_hood(
        CALL,
        [](payload_t const& addend, payload_t sum) {
            std::ranges::transform(sum, addend, sum.begin(), std::plus<>{});
            return sum;
        },
        nbr(CALL, payload));
}
FUN_EXPORT payload_sum_t = common::export_list<nbr_t<payload_t>>;

//! Workloads: each one names its export types and its aggregate entry point `run`.
namespace workloads {

//! No aggregate operation at all: the cost of the round machinery.
struct noop {
    using exports = common::export_list<>;

    template <typename node_t>
    static real_t run(node_t& /*node*/, trace_t /*call_point*/) {
        return 0;
    }
};

//! Rounds executed so far: `evolve(0, c -> c + 1)`.
struct state_counter {
    using exports = common::export_list<old_t<int>>;

    FUN static real_t run(ARGS) {
        CODE
        return old(CALL, 0, [](int count) { return count + 1; });
    }
};

//! Smallest identifier among the device and its neighbors.
struct nbr_min {
    using exports = min_of_neighbors_t;

    FUN static real_t run(ARGS) {
        CODE
        return min_of_neighbors(CALL, static_cast<real_t>(node.uid));
    }
};

//! Weighted distance from the closest source.
struct gradient {
    using exports = metric_t;

    FUN static real_t run(ARGS) {
        CODE
        return metric(CALL, node.storage(tags::is_source{}), node.storage(tags::nbr_weight{}));
    }
};

//! Whether the device lies on a shortest path between a source and a target (1) or not (0).
struct channel {
    //! Slack added to the source-target distance when deciding channel membership.
    static constexpr real_t width = 0.5;

    using exports = common::export_list<metric_t, gossip_min_t>;

    FUN static real_t run(ARGS) {
        CODE
        auto const& weight = node.storage(tags::nbr_weight{});
        bool const is_target = node.storage(tags::is_target{});
        real_t const to_source = metric(CALL, node.storage(tags::is_source{}), weight);
        real_t const to_target = metric(CALL, is_target, weight);
        real_t const between = gossip_min(CALL, is_target ? to_source : infinity);
        bool const on_channel = std::isfinite(between) && to_source + to_target <= between + width;
        return on_channel ? 1 : 0;
    }
};

//! Neighbor minimum of the identifiers under `depth` nested alignment scopes, plus `depth`.
struct call_depth {
    using exports = nested_t;

    FUN static real_t run(ARGS) {
        CODE
        return nested(CALL, node.net.storage(tags::depth{}), static_cast<real_t>(node.uid));
    }
};

//! Sum over `width` loop-aligned exchanges of the neighbor minimum of `uid * stride + k`.
struct comm_width {
    static constexpr real_t stride = 100;

    using exports = min_of_neighbors_t;

    FUN static real_t run(ARGS) {
        CODE
        auto const width = static_cast<trace_t>(node.net.storage(tags::width{}));
        real_t const base = static_cast<real_t>(node.uid) * stride;
        real_t total = 0;
        for (LOOP(k, 0); k < width; ++k) {
            total += min_of_neighbors(CALL, base + static_cast<real_t>(k));
        }
        return total;
    }
};

//! Neighbor minimum of the identifiers within the domain `uid mod branches`.
struct domain_branch {
    using exports = tree_t;

    FUN static real_t run(ARGS) {
        CODE
        auto const branches = static_cast<unsigned>(node.net.storage(tags::branches{}));
        auto const levels = static_cast<unsigned>(std::bit_width(branches - 1));
        return tree(CALL, levels, node.uid % branches, static_cast<real_t>(node.uid));
    }
};

//! First plus last component of the neighborhood sum of the payload vectors.
struct vector_payload {
    using exports = payload_sum_t;

    FUN static real_t run(ARGS) {
        CODE
        payload_t const sum = payload_sum(CALL, node.storage(tags::payload{}));
        return sum.front() + sum.back();
    }
};

} // namespace workloads

//! Round program storing the result of `Workload` in the node storage.
template <typename Workload>
struct program {
    static constexpr trace_t root_call_point = 0;

    template <typename node_t>
    void operator()(node_t& node, times_t /*round_time*/) {
        node.storage(tags::result{}) = Workload::run(node, root_call_point);
    }
};

//! The FCPP device type executing `Workload`.
template <typename Workload>
using device = component::combine_spec<
    component::calculus<component::tags::program<program<Workload>>,
                        component::tags::exports<typename Workload::exports>,
                        component::tags::export_pointer<true>, component::tags::export_split<true>,
                        component::tags::online_drop<false>>,
    component::storage<
        component::tags::net_store<tags::depth, int, tags::width, int, tags::branches, int>,
        component::tags::node_store<tags::is_source, bool, tags::is_target, bool, tags::nbr_weight,
                                    field<real_t>, tags::payload, payload_t, tags::result, real_t>>,
    component::base<component::tags::parallel<false>, component::tags::realtime<false>>>;

} // namespace fcpp::coordination::bench
