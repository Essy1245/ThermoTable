# Tabs A-4 for TI-Nspire CX II CAS

The existing calculator folder and document filenames still use the legacy `TabTab` name.

An offline Lua application packaged as a normal TI-Nspire document. Includes all
76 A-4 source rows and 13 properties, generated from the web app's existing data.
Runs through TI's supported scripting runtime; Ndless is compatible but not needed.

## On the calculator

Open **My Documents → TabTab → TabTab_A4_Final**. Dismiss the “Document Sent” message
first if it is still displayed. The initial selection is the 100 °C source row.

| Key | Action |
| --- | --- |
| Up / Down | Select a row |
| Left / Right | Change property page: volume, internal energy, enthalpy, entropy |
| + / - | Move one screen of rows |
| Tab | Focus the next column; the focused header has a red underline |
| C | Highlight the focused column; in snippet mode, copy rows as text |
| Enter | Inspect all properties of the selected row |
| J | Jump to the nearest value in any property |
| I | Interpolate from any known property |
| P | Pin or unpin selected row |
| F | Toggle pinned rows only |
| U | Celsius / Kelvin |
| B | kPa / MPa / bar |
| W | Worked interpolation; Left / Right selects the output property |
| D | Toggle extra digits for calculated values |
| X / Del | Remove the selected calculated row |
| S | Preview pinned rows as a snippet; highlighted columns get circles |
| Space | Toggle blank gaps in snippet preview |
| V | Store the current row in Calculator variables |
| H | Help; Left / Right changes help page |
| Esc | Return to table |
| Ctrl+C | Copy pinned rows, or current row if none are pinned, as tab-separated text |
| Ctrl+S | Save selections, units, and calculated rows in the document |

The standard **Menu** key also exposes navigation, selection, and display actions.
The touchpad can select rows, pin an already selected row, switch pages, and
highlight column headers.

### Interpolation example

Press **I**, type **102.5**, and press **Enter**. This inserts and pins an estimated
row between 100 °C and 105 °C. Press **W** for the equation. Liquid enthalpy is
`419.17 + 0.5 * (440.28 - 419.17) = 429.725 kJ/kg` before display rounding.

Inside the input dialog, Left / Right selects the known property. Values use the
currently displayed units. Exact matches select the existing textbook row. Input
outside the source range is rejected. For nonmonotonic properties, the first
adjacent source pair bracketing the input is used, matching the web application.

Source strings retain their printed decimal places, trailing zeros, and commas.
Calculations use numeric values, never values read back from rounded display text.
Calculated rows remain fixed in their physical units when display units change.
They are estimates, not a replacement equation of state.

### Calculator variables

**V** explicitly exports the selected row to these variables in the current
document problem, overwriting earlier exports with the same `tt_` names:

`tt_t`, `tt_p`, `tt_vf`, `tt_vg`, `tt_uf`, `tt_ufg`, `tt_ug`, `tt_hf`,
`tt_hfg`, `tt_hg`, `tt_sf`, `tt_sfg`, `tt_sg`.

`tt_tunit` and `tt_punit` record the selected temperature and pressure units.
Other properties retain the SI units printed in the table. Add a Calculator page
in the **same problem** to use these values in CAS calculations. The exported
variables contain full numeric results, regardless of display rounding.

## Build and verify

From the ThermoTable directory on this Ubuntu/Debian x86-64 host:

```sh
npm run nspire:bootstrap
npm run nspire:test
```

Bootstrap builds pinned revisions of [Luna](https://github.com/ndless-nspire/Luna)
and [libnspire](https://github.com/Vogtinator/libnspire), and extracts Ubuntu Lua 5.1
and libusb development packages locally. It needs `git`, `gcc`, `g++`, `make`,
`pkg-config`, zlib headers, the libusb runtime, and apt/dpkg. It does not use sudo.
Build artifacts live in `nspire/build`; local tools live in ignored `.tools`.
Set `LUNA` and `LUA` to use your own executables.

`nspire:build` regenerates `TabTab_A4.tns` from the original TypeScript data and
the Lua sources. The tests execute the Lua 5.1 code, exercise key handlers,
persistence and drawing, compare all 988 source cells in every unit combination,
and compare thousands of forward/reverse interpolations against the actual web
solver. Host SVG previews use approximate font metrics; they are not device captures.

### USB transfer and screen capture

The included client has no firmware, delete, or execution commands. `put` refuses
to overwrite an existing calculator file. Use a new destination name for a revised
build. Commands operate on a connected calculator immediately.

```sh
nspire/tools/link list /
nspire/tools/link mkdir /TabTab
nspire/tools/link put nspire/TabTab_A4.tns /TabTab/TabTab_A4.tns
nspire/tools/link get /TabTab/TabTab_A4.tns nspire/build/readback.tns
sha256sum nspire/TabTab_A4.tns nspire/build/readback.tns
nspire/tools/link screen nspire/build/device.ppm
```

Create the folder only if it does not already exist. Each operation should finish
within seconds; use `timeout 25` when scripting. USB access must already be granted
by the host. Reading the uploaded file back and comparing hashes verifies transfer
integrity, not that the app has been opened or that its UI works on hardware.
Reading an open document can cause the calculator to serialize its current state;
its bytes may then differ from the original upload because selections were saved.
The initial installation used `TabTab_A4_Final.tns` as the calculator filename to
keep the earlier `TabTab_A4` and `TabTab_A4_v2` test documents and their selections.

## Scope

This milestone ports A-4, not the other 16 tables. It includes keypad/touchpad
navigation, property pages, row/column selections, pins-only view, all supported
units, property lookup, inserted interpolation rows, extra digits, worked equations,
saved state, text snippets and CAS variable export. Up to 200 calculated rows can
be saved. High-resolution PNG generation/sharing and the desktop grid layout are
not part of the handheld version. A snippet preview uses the active property page;
the text export includes all properties of the pinned rows.
