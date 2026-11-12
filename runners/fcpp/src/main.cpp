#include <cstddef>
#include <iostream>
#include <span>

#include "app.hpp"

int main(int argc, char* argv[]) {
    return fcpp_runner::run(std::span{argv, static_cast<std::size_t>(argc)}, std::cout, std::cerr);
}
