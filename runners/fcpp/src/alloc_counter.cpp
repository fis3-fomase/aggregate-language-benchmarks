#include "alloc_counter.hpp"

#include <algorithm>
#include <atomic>
#include <cstddef>
#include <cstdlib>
#include <cstring>
#include <new>

namespace fcpp_runner::alloc_counter {

namespace {

// The counters are the process-wide state the replaced allocator updates.
// NOLINTBEGIN(cppcoreguidelines-avoid-non-const-global-variables)
std::atomic<std::int64_t> live{0};
std::atomic<std::uint64_t> allocated{0};
// NOLINTEND(cppcoreguidelines-avoid-non-const-global-variables)

//! Every block starts with a header, as wide as its alignment, whose last word holds its size.
std::size_t header_size(std::size_t alignment) {
    return std::max(alignment, std::size_t{__STDCPP_DEFAULT_NEW_ALIGNMENT__});
}

std::size_t round_up(std::size_t size, std::size_t alignment) {
    return (size + alignment - 1) / alignment * alignment;
}

// A replacement of the global allocator necessarily manages raw memory.
// NOLINTBEGIN(cppcoreguidelines-no-malloc,cppcoreguidelines-owning-memory,cppcoreguidelines-pro-bounds-pointer-arithmetic)

void* allocate(std::size_t size, std::size_t alignment) {
    std::size_t const header = header_size(alignment);
    void* const block = std::aligned_alloc(header, round_up(header + size, header));
    if (block == nullptr) {
        throw std::bad_alloc{};
    }
    auto* const payload = static_cast<std::byte*>(block) + header;
    std::memcpy(payload - sizeof(size), &size, sizeof(size));
    live.fetch_add(static_cast<std::int64_t>(size), std::memory_order_relaxed);
    allocated.fetch_add(size, std::memory_order_relaxed);
    return payload;
}

void deallocate(void* pointer, std::size_t alignment) noexcept {
    if (pointer == nullptr) {
        return;
    }
    auto* const payload = static_cast<std::byte*>(pointer);
    std::size_t size = 0;
    std::memcpy(&size, payload - sizeof(size), sizeof(size));
    live.fetch_sub(static_cast<std::int64_t>(size), std::memory_order_relaxed);
    std::free(payload - header_size(alignment));
}

// NOLINTEND(cppcoreguidelines-no-malloc,cppcoreguidelines-owning-memory,cppcoreguidelines-pro-bounds-pointer-arithmetic)

} // namespace

std::optional<std::int64_t> live_bytes() {
    return live.load(std::memory_order_relaxed);
}

std::optional<std::uint64_t> allocated_bytes() {
    return allocated.load(std::memory_order_relaxed);
}

} // namespace fcpp_runner::alloc_counter

// Array and nothrow forms default to these replaceable functions ([new.delete]).

void* operator new(std::size_t size) {
    return fcpp_runner::alloc_counter::allocate(size, __STDCPP_DEFAULT_NEW_ALIGNMENT__);
}

void* operator new(std::size_t size, std::align_val_t alignment) {
    return fcpp_runner::alloc_counter::allocate(size, static_cast<std::size_t>(alignment));
}

void operator delete(void* pointer) noexcept {
    fcpp_runner::alloc_counter::deallocate(pointer, __STDCPP_DEFAULT_NEW_ALIGNMENT__);
}

void operator delete(void* pointer, std::size_t /*size*/) noexcept {
    operator delete(pointer);
}

void operator delete(void* pointer, std::align_val_t alignment) noexcept {
    fcpp_runner::alloc_counter::deallocate(pointer, static_cast<std::size_t>(alignment));
}

void operator delete(void* pointer, std::size_t /*size*/, std::align_val_t alignment) noexcept {
    operator delete(pointer, alignment);
}
