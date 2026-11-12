#pragma once

#include <nlohmann/json.hpp>

#include "modes/comm.hpp"
#include "modes/memory.hpp"
#include "modes/timing.hpp"
#include "modes/verify.hpp"

namespace fcpp_runner {

//! JSON objects printed on stdout (`spec/schemas/runner-output.schema.json`).
nlohmann::ordered_json to_json(verify_report const& report);
nlohmann::ordered_json to_json(timing_report const& report);
nlohmann::ordered_json to_json(memory_report const& report);
nlohmann::ordered_json to_json(comm_report const& report);

} // namespace fcpp_runner
