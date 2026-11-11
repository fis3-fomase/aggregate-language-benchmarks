include(FetchContent)

# FCPP has no top-level CMakeLists.txt: FetchContent only downloads it, and the few
# translation units the runner needs are compiled below with the runner's own flags.
FetchContent_Declare(fcpp URL https://github.com/fcpp/fcpp/archive/${FCPP_COMMIT}.tar.gz)
FetchContent_Declare(
    nlohmann_json
    URL https://github.com/nlohmann/json/releases/download/v${NLOHMANN_JSON_VERSION}/json.tar.xz
)
FetchContent_Declare(
    CLI11
    URL https://github.com/CLIUtils/CLI11/archive/refs/tags/v${CLI11_VERSION}.tar.gz
)
FetchContent_MakeAvailable(fcpp nlohmann_json CLI11)

if(BUILD_TESTING)
    FetchContent_Declare(
        Catch2
        URL https://github.com/catchorg/Catch2/archive/refs/tags/v${CATCH2_VERSION}.tar.gz
    )
    FetchContent_MakeAvailable(Catch2)
    list(APPEND CMAKE_MODULE_PATH ${catch2_SOURCE_DIR}/extras)
endif()

file(STRINGS ${fcpp_SOURCE_DIR}/VERSION.txt fetched_fcpp_version LIMIT_COUNT 1)
if(NOT fetched_fcpp_version STREQUAL FCPP_VERSION)
    message(FATAL_ERROR
        "FCPP_VERSION is ${FCPP_VERSION} but FCPP_COMMIT is version ${fetched_fcpp_version}")
endif()

add_library(fcpp_core STATIC
    ${fcpp_SOURCE_DIR}/src/lib/common/ostream.cpp
    ${fcpp_SOURCE_DIR}/src/lib/common/traits.cpp
    ${fcpp_SOURCE_DIR}/src/lib/common/utilities.cpp
    ${fcpp_SOURCE_DIR}/src/lib/coordination/basics.cpp
)
target_include_directories(fcpp_core SYSTEM PUBLIC ${fcpp_SOURCE_DIR}/src)
