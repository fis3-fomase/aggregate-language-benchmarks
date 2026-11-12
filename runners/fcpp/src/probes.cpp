#include "probes.hpp"

#include <chrono>
#include <ctime>
#include <fstream>
#include <sstream>
#include <string>

namespace fcpp_runner::probes {

namespace {

constexpr std::int64_t nanoseconds_per_second = 1'000'000'000;
constexpr std::string_view status_file = "/proc/self/status";
constexpr std::string_view peak_rss_field = "VmHWM:";

std::optional<std::uint64_t> leading_number(std::string_view text) {
    std::istringstream fields{std::string{text}};
    std::uint64_t value = 0;
    if (fields >> value) {
        return value;
    }
    return std::nullopt;
}

} // namespace

std::int64_t wall_ns() {
    auto const since_epoch = std::chrono::steady_clock::now().time_since_epoch();
    return std::chrono::duration_cast<std::chrono::nanoseconds>(since_epoch).count();
}

std::optional<std::int64_t> cpu_ns() {
    timespec time{};
    if (clock_gettime(CLOCK_THREAD_CPUTIME_ID, &time) != 0) {
        return std::nullopt;
    }
    return (static_cast<std::int64_t>(time.tv_sec) * nanoseconds_per_second) + time.tv_nsec;
}

std::optional<std::uint64_t> parse_peak_rss_kib(std::string_view status) {
    while (!status.empty()) {
        auto const end = status.find('\n');
        auto const line = status.substr(0, end);
        if (line.starts_with(peak_rss_field)) {
            return leading_number(line.substr(peak_rss_field.size()));
        }
        status = end == std::string_view::npos ? std::string_view{} : status.substr(end + 1);
    }
    return std::nullopt;
}

std::optional<std::uint64_t> peak_rss_kib() {
    std::ifstream const file{std::string{status_file}};
    if (!file) {
        return std::nullopt;
    }
    std::ostringstream status;
    status << file.rdbuf();
    return parse_peak_rss_kib(status.str());
}

} // namespace fcpp_runner::probes
