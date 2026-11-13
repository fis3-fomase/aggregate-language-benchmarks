# Aggregate language benchmarks — summary

`—` marks values that the runtime cannot measure or that failed; see the CSV.

## Canonical workloads — median wall time (ns / node-round)

| Target | Calculus | Runtime | `noop` | `state_counter` | `nbr_min` | `gradient` | `channel` | Geo-mean | Relative |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `fcpp/cpp-gcc` | XC | native-aot | 217.7 | 262.3 | 417.9 | 443.9 | 850.3 | 389.8 | 1.00x |
| `fcpp/cpp-clang` | XC | native-aot | 219.8 | 271.8 | 438.5 | 453.8 | 816.3 | 395.7 | 1.02x |
| `yaair/rust-native` | FC | native-aot | 224.0 | 335.3 | 1522.6 | 1756.6 | 6110.1 | 1041.9 | 2.67x |
| `yaair/wasm-wasi` | FC | wasm | 322.5 | 585.5 | 2363.4 | 2799.5 | 9642.3 | 1645.0 | 4.22x |
| `collektive/jvm` | XC | managed-jit | 806.5 | 1075.8 | 2439.5 | 3457.1 | 9387.9 | 2330.2 | 5.98x |
| `protelis/jvm` | HOFC | managed-jit | 661.6 | 1532.7 | 5306.2 | 8142.5 | 10,335 | 3397.7 | 8.72x |
| `collektive/native` | XC | native-aot | 1081.5 | 1412.9 | 4099.6 | 4693.6 | 17,790 | 3497.2 | 8.97x |
| `scafi2/jvm-scala2` | HOFC | managed-jit | 1298.9 | 2409.8 | 4881.0 | 7176.5 | 11,742 | 4187.4 | 10.74x |
| `scafi2/jvm-scala3` | HOFC | managed-jit | 1429.9 | 2752.8 | 6441.1 | 11,045 | 9457.7 | 4837.3 | 12.41x |
| `phyelds/cpython` | XC | interpreted | 2040.4 | 2396.2 | 4968.4 | 10,169 | 26,446 | 5794.6 | 14.86x |
| `phyelds/cpython-ft` | XC | interpreted | 2027.1 | 2430.6 | 5321.2 | 9724.0 | 26,348 | 5826.9 | 14.95x |
| `scafi3/native` | XC | native-aot | 437.1 | 8879.4 | 9395.3 | 18,885 | 59,784 | 8373.6 | 21.48x |
| `collektive/js-node` | XC | managed-jit | 3996.3 | 5511.0 | 12,114 | 14,005 | 38,931 | 10,778 | 27.65x |
| `scafi3/jvm` | XC | managed-jit | 867.2 | 15,788 | 19,377 | 16,544 | 56,457 | 11,990 | 30.76x |
| `scafi2/js-scala2` | HOFC | managed-jit | 5724.2 | 6233.1 | 16,903 | 25,905 | 55,519 | 15,404 | 39.51x |
| `scafi2/js-scala3` | HOFC | managed-jit | 6049.9 | 6975.1 | 18,306 | 24,319 | 52,010 | 15,776 | 40.47x |
| `phyelds/micropython` | XC | interpreted | 6791.4 | 8073.7 | 17,805 | 28,147 | 77,262 | 18,424 | 47.26x |
| `scafi3/js-node` | XC | managed-jit | 2633.8 | 53,732 | 59,681 | 108,952 | 269,136 | 47,728 | 122.43x |

## Resources on `gradient`

| Target | Peak RSS (MiB) | Retained (B/node) | Allocated (B/node-round) | Packet (B/node) | Export entries | Wire format |
|---|---:|---:|---:|---:|---:|---|
| `collektive/js-node` | 115.19 | 7608.5 | — | 128.4 | 1.0 | `collektive-cbor-digest` |
| `collektive/jvm` | 95.89 | 1470.2 | 6109.9 | 128.4 | 1.0 | `collektive-cbor-digest` |
| `collektive/native` | 15.24 | — | — | 128.4 | 1.0 | `collektive-cbor-digest` |
| `fcpp/cpp-clang` | 5.69 | 2143.2 | 1652.0 | 26.0 | 1.0 | `fcpp-osstream` |
| `fcpp/cpp-gcc` | 5.71 | 2143.2 | 1652.0 | 26.0 | 1.0 | `fcpp-osstream` |
| `phyelds/cpython` | 18.77 | 1384.9 | — | 10.3 | 1.0 | `phyelds-binary-compact` |
| `phyelds/cpython-ft` | 24.98 | 1478.1 | — | 10.3 | 1.0 | `phyelds-binary-compact` |
| `phyelds/micropython` | 20.67 | 548.6 | 5845.8 | 10.3 | 1.0 | `phyelds-binary-compact` |
| `protelis/jvm` | 184.58 | 3398.1 | 11,334 | 796.5 | 3.0 | `protelis-java-serialization` |
| `scafi2/js-scala2` | 128.77 | 6830.0 | — | 106.0 | 5.0 | `scafi2-export-binary` |
| `scafi2/js-scala3` | 128.62 | 7377.7 | — | 106.0 | 5.0 | `scafi2-export-binary` |
| `scafi2/jvm-scala2` | 141.70 | 1729.0 | 20,008 | 106.0 | 5.0 | `scafi2-export-binary` |
| `scafi2/jvm-scala3` | 138.40 | 1850.1 | 19,715 | 106.0 | 5.0 | `scafi2-export-binary` |
| `scafi3/js-node` | 180.90 | 13,589 | — | 22.4 | 1.0 | `scafi3-borer-cbor` |
| `scafi3/jvm` | 315.74 | 2728.3 | 46,403 | 22.4 | 1.0 | `scafi3-borer-cbor` |
| `scafi3/native` | 85.41 | — | — | 22.4 | 1.0 | `scafi3-borer-cbor` |
| `yaair/rust-native` | 4.48 | 4757.0 | 6487.8 | 51.0 | 1.0 | `yaair-bincode` |
| `yaair/wasm-wasi` | 47.32 | 2953.0 | 4280.3 | 51.0 | 1.0 | `yaair-bincode` |
