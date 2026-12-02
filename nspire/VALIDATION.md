# A-4 milestone validation

Validated on December 1, 2026, against the USB-connected TI-Nspire CX II CAS.
These records and hashes describe the pre-rebrand builds; the source now displays Tabs.

- The handheld's file service accepted the TNS. A USB readback of the initial
  build matched its SHA-256 exactly.
- The final 16,754-byte upload also matched a USB readback exactly:
  `bd361f14dfbecd045aa807d138a374d4cb4e637541a2732466a99d417894b862`.
- The user confirmed that both the initial and diagnostic builds display the
  table. An early blank capture was taken during opening; it was not a confirmed
  application failure.
- A subsequent USB screenshot shows the v2 document rendering the volume page,
  a pinned 160 °C source row, and selection at 175 °C. This demonstrates native
  drawing, keypad navigation, property-page switching, and row pinning.
- A later screenshot shows a calculated row inserted between 100 °C and 105 °C
  with interpolated pressure and volume values. The final build also preserves
  the unrounded given temperature in that row, fixing the v2 display rounding.
- Host checks run the actual Lua sources under Lua 5.1: 13,624 assertions cover
  arithmetic, invalid input, forward/reverse lookup, state restoration, exports,
  key flows, empty selections, and drawing. The diagnostic wrapper is checked so
  swallowed event errors cannot make rendering tests pass.
- Cross-language checks compare the Lua port with the web app's existing solver:
  75,738 numerical comparisons and 5,928 exact source-format comparisons pass,
  covering every source interval and all six C/K × kPa/MPa/bar combinations.
- The existing web suite passes all 14 tests, and the production build succeeds.
  Web lint reports six existing ref-access warnings in unchanged `src/App.tsx`.

Still requiring explicit handheld verification: worked equations, copy/paste,
CAS variable export, and closing/reopening a saved document.
These paths pass host tests; hardware behavior should not be inferred from that.

The polished build is `/TabTab/TabTab_A4_Final.tns`. The local
`nspire/TabTab_A4.tns` is the same app; the filename on the calculator avoids
overwriting the initial documents or any saved selections. Earlier screenshots
show the v2 build; they are hardware evidence, not a complete test of the final
build or of every feature.
