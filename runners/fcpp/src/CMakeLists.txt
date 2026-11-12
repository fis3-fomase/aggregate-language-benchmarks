add_library(fcpp_runner STATIC
    app.cpp
    cli.cpp
    modes/comm.cpp
    modes/memory.cpp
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

# Heap probes, chosen at link time: only the memory executables count allocations.
add_library(alloc_counter OBJECT alloc_counter.cpp)
add_library(alloc_counter_disabled OBJECT alloc_counter_disabled.cpp)
foreach(probe IN ITEMS alloc_counter alloc_counter_disabled)
    target_include_directories(${probe} PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
    enable_runner_warnings(${probe})
endforeach()

add_executable(fcpp-runner main.cpp)
target_link_libraries(fcpp-runner PRIVATE fcpp_runner alloc_counter_disabled)
add_executable(fcpp-runner-memory main.cpp)
target_link_libraries(fcpp-runner-memory PRIVATE fcpp_runner alloc_counter)
foreach(runner IN ITEMS fcpp-runner fcpp-runner-memory)
    enable_runner_warnings(${runner})
endforeach()
