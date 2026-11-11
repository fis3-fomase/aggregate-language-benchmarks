cmake_minimum_required(VERSION 3.24)

project(aggbench-fcpp-runner LANGUAGES CXX)

# --- Pinned dependencies (updated by Renovate regex managers) ------------------------
# FCPP_VERSION must match VERSION.txt at FCPP_COMMIT: the configure step checks it.
set(FCPP_VERSION "0.9.4")
# renovate: datasource=git-refs depName=https://github.com/fcpp/fcpp branch=master
set(FCPP_COMMIT 9e78292c4b555e12d060c10b5b107a8e9027a6cc)
# renovate: datasource=github-tags depName=nlohmann/json extractVersion=^v(?<version>.+)$
set(NLOHMANN_JSON_VERSION 3.12.0)
# renovate: datasource=github-tags depName=CLIUtils/CLI11 extractVersion=^v(?<version>.+)$
set(CLI11_VERSION 2.7.2)
# renovate: datasource=github-tags depName=catchorg/Catch2 extractVersion=^v(?<version>.+)$
set(CATCH2_VERSION 3.16.1)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

include(CTest)
include(cmake/Dependencies.cmake)
include(cmake/Warnings.cmake)

add_subdirectory(src)
if(BUILD_TESTING)
    add_subdirectory(tests)
endif()
