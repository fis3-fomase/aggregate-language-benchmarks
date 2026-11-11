include(Catch)

add_executable(unit_tests
    cli_test.cpp
    conformance_test.cpp
    network_test.cpp
    output_test.cpp
    probes_test.cpp
    sensors_test.cpp
    timing_test.cpp
    topology_test.cpp
    workload_test.cpp
)
target_link_libraries(unit_tests PRIVATE fcpp_runner Catch2::Catch2WithMain)
target_compile_definitions(unit_tests PRIVATE
    CONFORMANCE_DIR="${PROJECT_SOURCE_DIR}/../../spec/conformance"
)
enable_runner_warnings(unit_tests)
catch_discover_tests(unit_tests)
