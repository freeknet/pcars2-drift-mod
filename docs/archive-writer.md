# Archive writer (`tools/bff-pack.js`)

Packs our own files into a new `.bff`. The result is never encrypted. **The game has not loaded an archive made by this tool yet.** The normal build does not need one: it ships byte copies of stock archives under new names, and those load.

Confidence labels:

- **[proven]** shown by a test on the stock archives or on our own output
- **[code]** read in `pCARS2AVX.exe`, never run. Hex numbers are RVAs
- **[guess]** likely, not shown

```
node tools/bff-pack.js <folder> <out.bff> [--stream] [--zlib | --oodle] [--store <regex>] [--name <text>]
```

- `<folder>` is the archive root: `<folder>/vehicles/x/y.crd` is stored as `vehicles\x\y.crd`. The output must lie outside it.
- Default layout: boot and physics archives. `--stream`: car and track archives. See "Which layout to use".
- `--oodle` uses the game's own `oo2core_4_win64.dll` and needs `node --no-warnings --experimental-ffi`. Without a flag, files are stored raw.
- Avoid `--zlib` for real use. The exe has code for it [code], but none of the 610,562 stock entries uses it [proven].
- `--store` keeps matching files raw. The pattern sees lower-case names with backslashes. `--name` defaults to the output file name, as in stock.
- It refuses the game folder outside `_DriftMod` (also through short names and links), network paths, empty files, repeated names, non-ASCII names, names over 255 characters and run lists with gaps.
- From code: `pack([{ name, data, time }], { name, compress, stream, store, keepOrder, runs, sector })` returns a Buffer. Also exported: `fromFolder`, `writeArchive`, `nameHash`, `packTime`, `byName`, `stockName`.

## What is proven

Test: `node --no-warnings --experimental-ffi tools/test-bff-pack.js --all-names` (about 15 seconds).

| Check | Result |
|---|---|
| Path keys against stock | 610,562 of 610,562 equal, in 2,575 archives |
| Rebuild stock archives from their unpacked files, keeping stock order, times and runs | 10 of 10 (boot, physics, car, cockpit, livery, pitstop): identical except the encryption byte and the CRC column |
| Our archives read back with `tools/bff.js` | raw, zlib and Oodle, in both layouts |
| Default table order | equals PHYSICSMENU and PHYSICSPERSISTENT |

One-off checks by a second person, with a separate decoder that also opens the name table:

| Check | Result |
|---|---|
| Rebuild two random samples of 169 archives each, under 25 MB, from 10 folders: 20,768 and 19,114 files | **exactly one byte differs in each, the encryption byte**, once the stock CRCs are recalculated for plain bytes |
| 400 random file sets through the packer, all modes | no fault in any field, all contents read back |

The CRC column has to differ from stock: stock CRCs cover the encrypted bytes, ours cover the plain ones.

Not covered: `Pakfiles.x64/Scripts/INTERNALSCRIPT.bff`. No known key opens it.

## Layout [proven]

All numbers are little-endian. Every rule in this section was checked on all 2,575 readable stock archives, unless it says otherwise. What the fields are called is an interpretation.

**Header, 0x130 bytes**

| Offset | Content |
|---|---|
| 0x00 | ` KAP` |
| 0x04 | version 0x10400004 (1.1.0.4) |
| 0x08 | number of files |
| 0x0C | start of the file data, 8 bytes |
| 0x14 | sector size: 2048 or 16 |
| 0x18 | archive name, 256 bytes, zero-filled |
| 0x118 | size of the file table = 42 x files |
| 0x11C | CRC table size, always 0 |
| 0x120 | 0x308 + size of the name rows and names, not rounded |
| 0x124, 0x128 | position and size of the run table, or 0 and 0 |
| 0x12C | flags, always 0 |
| 0x12D | encryption: 2 in stock, 0 = none in ours |

**File table, 42 bytes per file:** key (8), position (8), stored size (4), real size (4), time (8), type (1), the value 4 (1), CRC of the stored bytes (4), extension (4).

- Key: Jenkins lookup8 of the lower-case path with backslashes.
- Type: 0 raw, 3 Oodle. Zlib is 1, known only from the exe and community notes.
- Extension: only the first three letters (`gdf` for `.gdfbin`), then zeros.
- CRC: CRC-32 without the final inversion. Checked on the files that were read, not on all.
- Time: year 16 bits, month 4, day 5, hour 5, minute 6, second 6, millisecond 10, then 12 zero bits.

**Name table**

- 0x308-byte head: ` TXE`, size of what follows, then three 256-byte labels: `Phoenix_Cert.xml`, empty, `PC`.
- One row per file: position of its name counted from the start of the archive (8), time (8).
- Then the names, each with one length byte in front.
- Space reserved for rows and names: 256 bytes, doubled until they fit.

**Run table, in 2,282 archives:** `DHSA`, 0x10000000, number of runs, 0. Then 16 bytes per run: first file, file count, bytes from the start of the first file to the end of the last, 0. That last 0 is the "zero terminator" of the community notes.

- Runs start at file 0 and follow each other without gaps. Files after the last run belong to none.
- Single-file runs are normal: 331,659 meshes (all of them), 50,848 materials and 4,518 textures.
- 31,305 materials and 56,295 textures share a run with others, most often one material with its textures.

**File data:** in table order, each file on a sector boundary. The archive ends at the last byte of the last file, with no padding.

**Compression:** Oodle compressor 8 (Kraken), level 4, gives the stock bytes exactly in every archive rebuilt above. Files that do not shrink are stored raw.

## Which layout to use

What stock does [proven]:

| Archives | Sector | Run table |
|---|---|---|
| Boot, physics, menu, `Dir`, `Scripts` | 2048 | no (9 of 37 in the main folder have one) |
| Cars, cockpits | 16 | yes, all 234 of each |
| Liveries | 16 | 180 yes, 54 no (mostly road cars) |
| `vehiclespersistent` | 2048 | no |
| Tracks | 16 | yes, except the 154 `_Physics` archives and `CommonTreeTextures` |
| Crowds | 16 | yes |
| Track textures, live grass | 2048 | yes |
| Drivers, pitstops | 16 | no |

- `--stream` orders files as textures, materials, meshes, the rest, with one run per texture, material and mesh.
- **Differs from stock:** almost all stock textures share a run with others. Use the `runs` option to group them. Whether grouping matters is not known. The Open Madness packer for AMS2 also writes one run per file, which speaks for it [guess].
- An archive without textures, materials or meshes gets no run table from `--stream`. That equals the stock `_Physics` archives.
- **Livery archives:** where stock has a run table, it covers little more than the tyre textures (1,016 of 1,056 files). The livery's own files come after the last run. `pack(files, { sector: 16 })` gives the layout without runs, `runs` the other one. Whether `--stream` also works there is not known.

## How the game treats these archives [code]

- **Unencrypted looks allowed.** The version must be exactly 1.1.0.4 (0x192B349). With encryption 0 the header check then ends early (0x192B37D), and the decrypt step does nothing (0x192B910).
- **Lookups do not depend on table order.** On registration every entry goes into a hash table under its key (0xC23A40).
- **Streaming does.** The loader walks the table from the first file and expects the data in the same order (0xC6E4BD). The packer always writes it that way.
- **Stored size decides raw or packed, the type picks the method.** The whole-file reader unpacks when stored and real size differ (0xB4C500), with zlib for type 1 and Oodle for 3 and 4 (0xC2952A). A packed file must therefore be smaller than the original. The packer guarantees this.
- **CRCs:** the streaming loader checks the stored bytes before decrypting, if the archive was opened with that option (0xC6E7EE). A mismatch shows the "CRC error loading file" box (0xC6E230).
- **Runs:** the loader uses only count and size and ignores the start number, so runs must begin at file 0 without gaps (0xC6E518). Files after the last run are still read, one by one, without a run number (0xC6EA13).
- **A run table can be required.** One mode of the streaming loader gives up when an archive has none (0xC6D8F5). Which archives are opened that way was not traced.
- **Name positions must count from the start of the file.** The step that corrects other values is skipped for unencrypted archives (0x192B37D).

### `patch.bff` [code]

1. At start the game looks for `pakfiles\0015\patch.bff` down to `pakfiles\0000\patch.bff` and registers each one it finds (0x3B2A50).
2. It marks the archive as a patch (0xC2752B) and lists every file in it as patched (0xC29810).
3. **Asset requests:** a patch archive that has the file wins at once, whatever the order. Otherwise the last registered archive wins (0xC28020).
4. **Streamed archives:** each file is checked against the patched list (0xC70B30). A listed file goes through the asset request of point 3 instead (0xC71281).
5. **Plain lookup:** the first registered archive wins (0xC29320), and new ones join the end of the list (0xC2AEE0). The patch is registered inside the start-up function. No direct call before it (1,141 functions followed) registers another archive. Virtual calls were not followed.

So the code favours the patch on all three routes. Which route the two test files take, and whether it works at all, only the test shows.

## Where this differs from the Open Madness packer (AMS2) [proven from its source]

That packer's defaults do not match PC2 stock in these fields: it writes 0 instead of 4 after the type byte, four letters of the extension instead of three, `Reiza.xml` instead of `Phoenix_Cert.xml`, a name-table time without the 12-bit shift, and no doubling of the reserved space. Whether the game cares is unknown. We follow stock.

## In-game test

`build/tests/patch-test/README.md` has two one-file archives and the steps. Rebuild them with `node --no-warnings --experimental-ffi build/tests/patch-test/make.js`.
