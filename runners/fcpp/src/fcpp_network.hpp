#pragma once

#include <cmath>
#include <memory>
#include <unordered_map>
#include <vector>

#include "network.hpp"
#include "programs.hpp"
#include "sensors.hpp"
#include "topology.hpp"
#include "workload.hpp"

namespace fcpp_runner {

namespace detail {

//! Stream-like sink for FCPP's export printing that counts the values of every per-type map.
class export_entry_counter {
  public:
    template <typename Key, typename Value>
    export_entry_counter& operator<<(std::unordered_map<Key, Value> const& values) {
        count_ += values.size();
        return *this;
    }

    template <typename Printed>
    export_entry_counter& operator<<(Printed const& /*separator_or_tag*/) {
        return *this;
    }

    [[nodiscard]] std::size_t count() const { return count_; }

  private:
    std::size_t count_ = 0;
};

} // namespace detail

//! Network of FCPP devices running `Workload`, driven through the node round API.
template <typename Workload>
class fcpp_network final : public network {
    using device = fcpp::coordination::bench::device<Workload>;
    using net_type = device::net;
    using node_type = device::node;
    using message_type = node_type::message_t;

  public:
    fcpp_network(topology const& graph, workload_params const& params)
        : neighbors_{graph.neighbors}, sensors_{make_sensors(graph, params)}, params_{params} {
        build();
    }

    double step() override {
        double checksum = 0;
        for (std::size_t sender = 0; sender < nodes_.size(); ++sender) {
            run_round(*nodes_[sender], outbox_[sender]);
            checksum += finite_or_zero(result_of(*nodes_[sender]));
        }
        deliver();
        round_time_ += 1;
        return checksum;
    }

    void restart() override {
        nodes_.clear();
        outbox_.clear();
        round_time_ = 0;
        build();
    }

    [[nodiscard]] std::vector<double> results() const override {
        std::vector<double> results;
        results.reserve(nodes_.size());
        for (auto const& node : nodes_) {
            results.push_back(result_of(*node));
        }
        return results;
    }

    [[nodiscard]] std::vector<broadcast> broadcasts() const override {
        std::vector<broadcast> sent;
        sent.reserve(nodes_.size());
        for (std::size_t sender = 0; sender < nodes_.size(); ++sender) {
            sent.push_back({
                .entries = entries_of(outbox_[sender]),
                .bytes = serialized_size(outbox_[sender]),
                .recipients = neighbors_[sender].size(),
            });
        }
        return sent;
    }

  private:
    static std::size_t entries_of(message_type const& message) {
        detail::export_entry_counter counter;
        fcpp::common::get<typename device::calculus_tag>(message)->print(counter);
        return counter.count();
    }

    //! Size of the message as FCPP's deployment connectors put it on the wire.
    static std::size_t serialized_size(message_type const& message) {
        fcpp::common::osstream stream;
        stream << message;
        return stream.size();
    }

    static double finite_or_zero(double value) { return std::isfinite(value) ? value : 0.0; }

    static double result_of(node_type const& node) {
        return node.storage(fcpp::coordination::bench::tags::result{});
    }

    void run_round(node_type& node, message_type& outgoing) const {
        node.round_start(round_time_);
        node.round_main(round_time_);
        node.round_end(round_time_);
        node.send(round_time_, outgoing);
    }

    //! Every node receives its own message (FCPP keeps its state in it) and its neighbors'.
    void deliver() {
        for (std::size_t sender = 0; sender < nodes_.size(); ++sender) {
            auto const id = static_cast<fcpp::device_t>(sender);
            nodes_[sender]->receive(round_time_, id, outbox_[sender]);
            for (node_index const neighbor : neighbors_[sender]) {
                nodes_[neighbor]->receive(round_time_, id, outbox_[sender]);
            }
        }
    }

    void build() {
        namespace bench = fcpp::coordination::bench;
        net_ = std::make_unique<net_type>(
            fcpp::common::make_tagged_tuple<bench::tags::depth, bench::tags::width,
                                            bench::tags::branches>(params_.depth, params_.width,
                                                                   params_.branches));
        nodes_.reserve(sensors_.size());
        for (std::size_t node = 0; node < sensors_.size(); ++node) {
            auto const& sensors = sensors_[node];
            nodes_.push_back(std::make_unique<node_type>(
                *net_,
                fcpp::common::make_tagged_tuple<fcpp::component::tags::uid, bench::tags::is_source,
                                                bench::tags::is_target, bench::tags::nbr_weight,
                                                bench::tags::payload>(
                    static_cast<fcpp::device_t>(node), sensors.is_source, sensors.is_target,
                    sensors.nbr_weight, sensors.payload)));
        }
        outbox_.resize(nodes_.size());
    }

    std::vector<std::vector<node_index>> neighbors_;
    std::vector<node_sensors> sensors_;
    workload_params params_;
    std::unique_ptr<net_type> net_;
    std::vector<std::unique_ptr<node_type>> nodes_;
    std::vector<message_type> outbox_;
    fcpp::times_t round_time_ = 0;
};

} // namespace fcpp_runner
