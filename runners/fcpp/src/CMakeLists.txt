add_library(fcpp_runner STATIC
    cli.cpp
    modes/timing.cpp
    modes/verify.cpp
    network_factory.cpp
    output.cpp
    probes.cpp
    sensors.cpp
    topology.cpp
    workload.cpp
)
target_include_directories(fcpp_runner PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(fcpp_runner PUBLIC fcpp_core nlohmann_json::nlohmann_json PRIVATE CLI11::CLI11)
enable_runner_warnings(fcpp_runner)
