# m1_ascii_loses_target

单点回退：仅将 `src/lib/generator.js` 换回 `02_starter` 版本，其余与 `03_reference` 逐字节相同。
判据：`cd 04_verifier && TARGET=mutants/m1_ascii_loses_target node --test test_*.mjs` 必须 exit ≠ 0。
