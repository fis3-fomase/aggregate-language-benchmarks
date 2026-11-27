# Aggregate language benchmarks — summary

`—` marks values that the runtime cannot measure or that failed; see the CSV.

## Canonical workloads — median wall time (ns / node-round)

| Target | Calculus | Runtime | `noop` | `state_counter` | `nbr_min` | `gradient` | `channel` | Geo-mean | Relative |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `fcpp/cpp-clang` | XC | native-aot | 214.9 | 271.8 | 443.1 | 452.2 | 800.7 | 393.0 | 1.00x |
| `fcpp/cpp-gcc` | XC | native-aot | 203.1 | 267.9 | 430.4 | 460.4 | 892.7 | 395.1 | 1.01x |
| `yaair/rust-native` | FC | native-aot | 228.7 | 339.3 | 1560.1 | 1794.6 | 6176.5 | 1060.6 | 2.70x |
| `yaair/wasm-wasi` | FC | wasm | 319.7 | 563.5 | 2524.4 | 2815.5 | 8741.6 | 1621.0 | 4.12x |
| `collektive/jvm@simulation` | XC | managed-jit | 632.3 | 1089.7 | 2797.8 | 3223.9 | 8730.6 | 2222.8 | 5.66x |
| `protelis/jvm` | HOFC | managed-jit | 718.0 | 1108.1 | 4415.7 | 7799.9 | 9027.6 | 3010.7 | 7.66x |
| `collektive/native@simulation` | XC | native-aot | 1102.5 | 1391.2 | 4163.9 | 4882.9 | 18,478 | 3565.5 | 9.07x |
| `collektive/jvm@deployment-fast` | XC | managed-jit | 639.0 | 2985.6 | 3968.2 | 4885.0 | 16,400 | 3602.2 | 9.17x |
| `collektive/jvm@low-memory-js` | XC | managed-jit | 909.0 | 2351.5 | 3829.6 | 6611.4 | 11,381 | 3613.3 | 9.19x |
| `collektive/jvm@low-memory-fast` | XC | managed-jit | 1217.8 | 2444.5 | 4907.1 | 7124.0 | 10,371 | 4042.2 | 10.29x |
| `phyelds/cpython@compact` | XC | interpreted | 1468.3 | 1861.1 | 4056.4 | 6508.4 | 16,800 | 4137.2 | 10.53x |
| `scafi2/jvm-scala2` | HOFC | managed-jit | 1054.7 | 2784.6 | 4717.4 | 6751.2 | 13,581 | 4176.2 | 10.63x |
| `collektive/native@deployment-fast` | XC | native-aot | 1089.0 | 2119.6 | 4942.5 | 6280.3 | 23,032 | 4400.5 | 11.20x |
| `collektive/jvm@deployment-crypto` | XC | managed-jit | 634.1 | 3586.4 | 6025.3 | 7880.6 | 20,066 | 4646.9 | 11.83x |
| `phyelds/cpython-ft@compact` | XC | interpreted | 1747.5 | 2045.3 | 4443.9 | 7272.0 | 18,766 | 4647.2 | 11.83x |
| `phyelds/cpython@debug` | XC | interpreted | 1468.6 | 2120.8 | 4404.2 | 7839.5 | 22,014 | 4729.8 | 12.04x |
| `scafi2/jvm-scala3` | HOFC | managed-jit | 1715.0 | 2472.5 | 6616.3 | 11,300 | 11,794 | 5182.7 | 13.19x |
| `phyelds/cpython-ft@debug` | XC | interpreted | 1719.4 | 2355.5 | 4882.6 | 8815.6 | 23,978 | 5299.5 | 13.49x |
| `collektive/native@low-memory-js` | XC | native-aot | 1619.1 | 2203.1 | 5568.8 | 8379.7 | 25,435 | 5313.1 | 13.52x |
| `collektive/native@deployment-crypto` | XC | native-aot | 1100.0 | 4404.3 | 8623.0 | 9316.9 | 42,099 | 6964.5 | 17.72x |
| `scafi3/native` | XC | native-aot | 415.1 | 9385.3 | 10,051 | 19,537 | 60,014 | 8558.2 | 21.78x |
| `collektive/native@low-memory-fast` | XC | native-aot | 2186.6 | 3794.3 | 9311.0 | 15,093 | 47,412 | 8881.9 | 22.60x |
| `scafi3/jvm` | XC | managed-jit | 1020.6 | 15,174 | 15,288 | 16,712 | 53,477 | 11,617 | 29.56x |
| `collektive/js-node@deployment-fast` | XC | managed-jit | 4025.3 | 7182.7 | 13,505 | 15,026 | 42,211 | 11,989 | 30.51x |
| `collektive/js-node@simulation` | XC | managed-jit | 4535.8 | 6721.1 | 15,000 | 17,741 | 44,904 | 12,951 | 32.96x |
| `collektive/js-node@low-memory-js` | XC | managed-jit | 6051.6 | 7241.0 | 14,901 | 18,930 | 48,501 | 14,307 | 36.41x |
| `phyelds/micropython@compact` | XC | interpreted | 6115.5 | 7407.4 | 15,853 | 20,660 | 54,656 | 15,198 | 38.68x |
| `scafi2/js-scala3` | HOFC | managed-jit | 6011.4 | 6744.0 | 16,238 | 23,342 | 53,275 | 15,227 | 38.75x |
| `scafi2/js-scala2` | HOFC | managed-jit | 5706.8 | 6340.8 | 17,321 | 25,015 | 55,692 | 15,425 | 39.25x |
| `phyelds/micropython@debug` | XC | interpreted | 6410.2 | 9022.8 | 18,885 | 29,525 | 83,870 | 19,339 | 49.21x |
| `scafi3/js-node` | XC | managed-jit | 2814.9 | 56,767 | 63,318 | 112,487 | 267,238 | 49,730 | 126.55x |
| `collektive/js-node@low-memory-fast` | XC | managed-jit | 20,384 | 39,251 | 84,282 | 144,825 | 428,683 | 84,018 | 213.81x |
| `collektive/js-node@deployment-crypto` | XC | managed-jit | 5040.7 | 153,761 | 241,275 | 274,207 | 1,469,065 | 149,759 | 381.10x |

## Resources on `gradient`

| Target | Peak RSS (MiB) | Retained (B/node) | Allocated (B/node-round) | Packet (B/node) | Export entries | Wire format |
|---|---:|---:|---:|---:|---:|---|
| `collektive/js-node@deployment-crypto` | 160.77 | 9215.1 | — | 129.4 | 1.0 | `collektive-cbor-deployment-crypto` |
| `collektive/js-node@deployment-fast` | 122.21 | 8715.1 | — | 48.4 | 1.0 | `collektive-cbor-deployment-fast` |
| `collektive/js-node@low-memory-fast` | 158.93 | 9171.8 | — | 65.4 | 1.0 | `collektive-cbor-low-memory-fast` |
| `collektive/js-node@low-memory-js` | 117.50 | 8063.2 | — | 46.4 | 1.0 | `collektive-cbor-low-memory-js` |
| `collektive/js-node@simulation` | 110.93 | 7492.8 | — | — | — | `—` |
| `collektive/jvm@deployment-crypto` | 98.62 | 1674.6 | 9634.8 | 129.4 | 1.0 | `collektive-cbor-deployment-crypto` |
| `collektive/jvm@deployment-fast` | 98.36 | 1565.7 | 6328.0 | 48.4 | 1.0 | `collektive-cbor-deployment-fast` |
| `collektive/jvm@low-memory-fast` | 107.34 | 1575.5 | 11,564 | 65.4 | 1.0 | `collektive-cbor-low-memory-fast` |
| `collektive/jvm@low-memory-js` | 95.62 | 1415.3 | 7310.6 | 46.4 | 1.0 | `collektive-cbor-low-memory-js` |
| `collektive/jvm@simulation` | 97.32 | 1465.9 | 6150.3 | — | — | `—` |
| `collektive/native@deployment-crypto` | 15.54 | — | — | 129.4 | 1.0 | `collektive-cbor-deployment-crypto` |
| `collektive/native@deployment-fast` | 15.34 | — | — | 48.4 | 1.0 | `collektive-cbor-deployment-fast` |
| `collektive/native@low-memory-fast` | 15.24 | — | — | 65.4 | 1.0 | `collektive-cbor-low-memory-fast` |
| `collektive/native@low-memory-js` | 15.30 | — | — | 46.4 | 1.0 | `collektive-cbor-low-memory-js` |
| `collektive/native@simulation` | 15.29 | — | — | — | — | `—` |
| `fcpp/cpp-clang` | 5.86 | 2143.2 | 1652.0 | 26.0 | 1.0 | `fcpp-osstream` |
| `fcpp/cpp-gcc` | 5.91 | 2143.2 | 1652.0 | 26.0 | 1.0 | `fcpp-osstream` |
| `phyelds/cpython-ft@compact` | 32.09 | 1439.7 | — | 10.3 | 1.0 | `phyelds-binary-compact` |
| `phyelds/cpython-ft@debug` | 32.15 | 1550.4 | — | 48.3 | 1.0 | `phyelds-binary-debug` |
| `phyelds/cpython@compact` | 21.53 | 1341.8 | — | 10.3 | 1.0 | `phyelds-binary-compact` |
| `phyelds/cpython@debug` | 21.62 | 1426.2 | — | 48.3 | 1.0 | `phyelds-binary-debug` |
| `phyelds/micropython@compact` | 20.80 | 548.6 | 5397.8 | 10.3 | 1.0 | `phyelds-binary-compact` |
| `phyelds/micropython@debug` | 20.79 | 741.0 | 6165.8 | 48.3 | 1.0 | `phyelds-binary-debug` |
| `protelis/jvm` | 181.72 | 3400.9 | 11,333 | 796.5 | 3.0 | `protelis-java-serialization` |
| `scafi2/js-scala2` | 132.18 | 7211.2 | — | 106.0 | 5.0 | `scafi2-export-binary` |
| `scafi2/js-scala3` | 134.33 | 7877.5 | — | 106.0 | 5.0 | `scafi2-export-binary` |
| `scafi2/jvm-scala2` | 140.65 | 1728.8 | 20,042 | 106.0 | 5.0 | `scafi2-export-binary` |
| `scafi2/jvm-scala3` | 139.42 | 1866.1 | 19,712 | 106.0 | 5.0 | `scafi2-export-binary` |
| `scafi3/js-node` | 185.89 | 13,857 | — | 22.4 | 1.0 | `scafi3-borer-cbor` |
| `scafi3/jvm` | 310.20 | 2728.4 | 45,697 | 22.4 | 1.0 | `scafi3-borer-cbor` |
| `scafi3/native` | 85.24 | — | — | 22.4 | 1.0 | `scafi3-borer-cbor` |
| `yaair/rust-native` | 4.52 | 4757.0 | 6487.8 | 51.0 | 1.0 | `yaair-bincode` |
| `yaair/wasm-wasi` | 42.90 | 2953.0 | 4280.3 | 51.0 | 1.0 | `yaair-bincode` |
