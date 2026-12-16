# Roadmap

Planned product work, recorded December 2, 2026. Items below are not yet marked complete; their order does not imply a delivery schedule.

## Mobile optimization

- [ ] Improve mobile layouts across the application. Most screens currently waste both horizontal and vertical space.
- [ ] Review headers, controls, table layouts, the table switcher, and solver/snippet screens for excess padding, gaps, and unnecessary stacking.
- [ ] Fit more useful information on screen while keeping text readable and touch targets usable.
- [x] Reduce navbar, table-header, and row height while preserving table text sizes.
- [ ] Verify layouts in portrait and landscape on narrow screens.
- [x] Make keyboard shortcuts work on mobile layouts when using a hardware keyboard, including the table switcher, Jump, modal dismissal, and snippet copying.

## Saturated-mixture quality solver

- [ ] Let the user select a known saturation temperature or pressure and enter one known mixture property: specific volume (`v`), enthalpy (`h`), entropy (`s`), or internal energy (`u`).
- [ ] Calculate vapor quality (`x`) from that property and the saturated-liquid and saturated-vapor values at the selected condition.
- [ ] Use the calculated quality to determine all four mixture properties: `v`, `h`, `u`, and `s`.
- [ ] Add a calculated-results column underneath the solver inputs, showing the mixture properties and quality together with the known saturation condition.
- [ ] Support saturation conditions between source rows through the existing interpolation workflow, preserving calculation precision and respecting the selected units.
- [ ] Handle values outside the saturated-mixture range and conditions where quality cannot be determined, such as coincident liquid/vapor endpoints.

For any selected property `y` in `v`, `h`, `s`, or `u`, use `x = (y - y_f) / (y_g - y_f)`. Calculate each other property with `y = y_f + x * (y_g - y_f)`. A saturated mixture has `0 <= x <= 1`.

## Separate reference lookups from continuous property tables

- [ ] Separate infrequently used substance/property lookup tables from the main table-switching flow to reduce clutter.
- [ ] Put tables that compare different substances or list coefficients in a secondary reference area: A-1 and the applicable A-2 tables; evaluate including the A-3 liquids, solids, and foods tables there as well.
- [ ] Keep tables describing one substance over a range of temperatures or pressures in the primary flow: saturated, superheated, compressed-liquid, and single-substance ideal-gas tables.
- [ ] Review A-2(b) explicitly: it includes temperature-dependent data for several gases, so its placement should reflect how people use it rather than just its table number.
- [ ] Keep reference tables easy to find and search after moving them aside.

Here, “continuous” describes tables sampled across a range of states for the same substance; the source values are still tabulated samples.

## Simplify the table switcher

- [ ] Remove table descriptions from switcher entries.
- [ ] Retain table identifiers/names and the existing tags, which provide enough context to distinguish the tables.
- [ ] Combine the more compact entries with the reference-table separation above to make the primary switcher shorter and easier to scan.

## Related documentation

- [Code quality and optimization report](<docs/Code Quality Report (GPT5.6-Sol High).md#suggested-implementation-order>): earlier engineering recommendations; some have already been implemented, so check the current code before treating them as outstanding work.
- [TI-Nspire validation](nspire/VALIDATION.md): remaining handheld verification for the A-4 port.
- [Architecture](docs/ARCHITECTURE.md#8-checklist-for-future-modifications): constraints to preserve while implementing changes.
