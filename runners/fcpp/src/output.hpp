#pragma once

#include <nlohmann/json.hpp>

#include "modes/verify.hpp"

namespace fcpp_runner {

//! JSON objects printed on stdout (`spec/schemas/runner-output.schema.json`).
nlohmann::ordered_json to_json(verify_report const& report);

} // namespace fcpp_runner
