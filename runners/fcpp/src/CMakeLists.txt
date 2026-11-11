add_library(fcpp_runner STATIC
    modes/verify.cpp
    network_factory.cpp
    sensors.cpp
    topology.cpp
    workload.cpp
)
target_include_directories(fcpp_runner PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(fcpp_runner PUBLIC fcpp_core nlohmann_json::nlohmann_json)
enable_runner_warnings(fcpp_runner)
