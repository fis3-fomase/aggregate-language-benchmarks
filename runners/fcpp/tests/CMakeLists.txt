include(Catch)

add_executable(unit_tests
    app_test.cpp
    cli_test.cpp
    comm_test.cpp
    conformance_test.cpp
    memory_test.cpp
    network_test.cpp
    output_test.cpp
    probes_test.cpp
    sensors_test.cpp
    timing_test.cpp
    topology_test.cpp
    workload_test.cpp
)
find_package(Threads REQUIRED)
target_link_libraries(unit_tests PRIVATE
    fcpp_runner alloc_counter_disabled Catch2::Catch2WithMain Threads::Threads
)
target_compile_definitions(unit_tests PRIVATE
    CONFORMANCE_DIR="${PROJECT_SOURCE_DIR}/../../spec/conformance"
)
enable_runner_warnings(unit_tests)
catch_discover_tests(unit_tests)

add_executable(alloc_counter_tests alloc_counter_test.cpp)
target_link_libraries(alloc_counter_tests PRIVATE fcpp_runner alloc_counter Catch2::Catch2WithMain)
target_compile_definitions(alloc_counter_tests PRIVATE
    CONFORMANCE_DIR="${PROJECT_SOURCE_DIR}/../../spec/conformance"
)
enable_runner_warnings(alloc_counter_tests)
catch_discover_tests(alloc_counter_tests)
