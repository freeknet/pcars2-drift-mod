# Game crash, 27 December 2026, 13:54:01

- Program: pCARS2AVX.exe, started 13:20:23 borderless, left on the Private Testing grid screen (F40 Drift, Drift Long Beach). Build before round 5.
- Windows logged a session unlock at 13:53:48, 13 seconds before the crash. Nobody was driving, no script was sending keys. Link to the unlock is likely, not proven.
- 0xC0000005, read of address 0x8 (null pointer), at pCARS2AVX.exe+0x1436494. Stack: only game code (+0x143cafc, +0x1438183, +0x1427262, +0x1425031, +0x68f0ce, ...). No graphics driver on it.
- 17 GB of memory free. Not proven whether the mod plays a part. Later reading: probably not, see `docs/testing.md`, "After a crash".
- Dump: `build/crash-20261227.dmp`. Reader: `tools/read-dump.js`.
- To do: look up what +0x1436494 does; repeat with the PC locked and unlocked, once with a stock car.
