# AGENTS.md — KYROlll SOUL (plug-in workspace)

This folder is its own product. Nothing here is part of the static storefront in
the repository root: do not edit root `style.css`, the storefront scripts,
`server.mjs` or a store asset to satisfy the plug-in, and do not move plug-in
colours into the store.

## What this is

A free, one-knob vintage sample-character processor — **KYROlll SOUL** — built
with JUCE 8 as AU, VST3 and Standalone. `SOUL` (0–100 %) is the whole instrument;
`OUTPUT` (±12 dB) and `BYPASS` are utilities. The visual language is a clean,
sharp black-and-white instrument: deep matte black panels, pure white line work,
a cool silver type hierarchy and one live square response display beside the
wheel. The official flower is printed clean in white on the black panel, and the
SOUL control is a black machined wheel with a white pointer and a white-lit
travel scale.

## Non-negotiable invariants

1. **0 % SOUL is bit-identical to the dry input.** The chain is serial, not a
   dry/wet blend: the transport delay collapses to zero, the saturator is
   blended against the transported signal, the tone stack is skipped outright at
   exactly zero (a 0 dB RBJ band can still land one ULP apart under FMA), the
   compressor makeup is zero and the safety ceiling is faded out. Do not
   reintroduce a parallel dry path — the transport delay would comb against it.
   `tests/soul_engine_test.cpp` asserts this.
2. **Bypass is exactly the input sample**, not a filtered or delayed copy.
3. `src/core/` stays JUCE-free and C++17-only. It must compile through
   `scripts/test.sh` with nothing but a compiler. Only `src/plugin/` and
   `src/ui/` may include JUCE.
4. `process()` allocates nothing, locks nothing, opens no files and touches no
   GUI state. Buffers are sized in `prepare()`.
5. No new latency: the saturator stays ADAA-based (or an equivalent zero-latency
   design), and the wow/flutter delay is part of the effect, not reported as
   latency. Adding oversampling means reporting latency and aligning the dry
   path — a deliberate, tested change, not a drive tweak.
6. Smoothing stays in place: SOUL 20 ms, OUTPUT 15 ms, bypass 6 ms. Derived
   coefficients are recomputed on the 32-sample control tick.
7. Automation must remain click-free; the suite's sweep and hard-step checks
   exist for that and must keep passing.
8. **The chain is completely noise-free.** There is no dust, hiss, crackle or
   noise generator anywhere in `src/core/` and none may be added: digital
   silence in must be exactly zero out at 0, 50 and 100 %, and turning SOUL up
   must read as a musical transformation, never as a raised noise floor.
   `tests/soul_engine_test.cpp` asserts exact silence and channel isolation.

## Palette and typography

All colour tokens and paint helpers live in `src/ui/KyroTheme.h`. The palette is
matte black (`background`, `surface`, `panel`, `panelLift`), hairline greys
(`hairline`, `gridLine`, `dim`) and white-to-silver type (`white`, `silver`,
`grey`). Every token is an equal-channel grey: the plug-in is black and white
with no hue of its own. New paint goes through `paintPanel()`, `paintHairline()`,
`paintCornerTicks()`, `paintLamp()` and `drawTrackedText()`; do not hard-code a
colour somewhere else.

The type hierarchy is technical: mono captions, units and serials at 6–10 px
(`theme::mono`), the heavy grotesque wordmark (`theme::wordmark`), and the large
mono value readout. The wordmark renders as `KYROlll`; every other visible label
is authored in ALL CAPS (uppercase transformations may not be relied on — type
the caps).

## Sound design intent

Warm, lush and unmistakable, never noisy:

- wow/flutter is slow drift and should never read as chorus or vibrato; the
  read is fully wet and its base delay scales with the macro, so it cannot comb;
- drive tops out at +21 dB with asymmetric `tanh`, so the top of the knob is a
  dramatic transformation while transients still survive the ADAA stage;
- the tape glue compressor (ratio up to 3.6, 10 ms attack / 220 ms release) is
  what gives the transformation its cohesive, lush feel — it multiplies by gain
  only, so it can never add noise;
- the tone stack adds real low-mid body (120 Hz +5.6 dB, 330 Hz +6.0 dB,
  1.1 kHz +3.4 dB) and closes the top smoothly with three cascaded shelves
  (3.6 kHz −8.5 dB, 8 kHz −6.0 dB, 14 kHz −4.0 dB) — it is a warm roll-off, not
  a filter sweep, and nothing here is resonant;
- the saturator blend is `unit^0.72`, so the middle of the knob already carries
  audible harmonic colour rather than a subtle sheen;
- `softLimit()` is a safety ceiling only (transparent below 0.92, faded in with
  the macro), never a distortion stage.

If a change makes 100 % louder by more than ~2 dB on a 220 Hz tone, revisit
makeup rather than adding a dry/wet control or a limiter in front of the trim.

## Editor

The faceplate is a fixed **478 × 566** panel drawn with `juce::Graphics`:
`paintPanel()` (matte black plate, one hairline frame, registration ticks),
`FlowerEmblem` (the embedded `assets/brand/flower_mark.png` through BinaryData,
flattened to pure white once and framed in a technical mount), the black
machined `SoulKnob` + `SoulLookAndFeel` (knurled skirt, white pointer, white
travel scale, output rail, bypass switch) and the editor's masthead, captions and
readouts.

Beside the wheel sits `SoulScope`, the square response display: a black field
with a faint grey grid and one white trace. At 0 % the trace is a flat centre
line; as SOUL rises it grows taller, gains harmonics and moves faster, so the
graph is a visual echo of the macro. It reads the slider value only — it never
touches the audio path. The editor's 30 Hz timer advances the trace and
repaints the scope alone; it does nothing while the editor is hidden and it
paints no still trace again until its state changes, so an idle panel stays
almost free. Do not move this work onto the audio thread and do not make the
scope read or buffer audio.

Controls must stay keyboard-focusable and titled for accessibility, and the
emblem, knob and trace must stay legible against the black panel.

## Build and verify

```bash
bash scripts/verify.sh     # layout, shell, presets, version, brand, DSP tests
bash scripts/test.sh       # DSP suite only (needs just a C++ compiler)
bash scripts/build-macos.sh
```

The full JUCE build needs CMake 3.22+, Ninja (or the Xcode generator) and a
macOS SDK. JUCE 8.0.15 is pinned with FetchContent; `-DKYRO_SOUL_JUCE_PATH=…`
builds offline. `CMakePresets.json` carries the `macos` (universal release) and
`debug` presets.

## Versioning

`VERSION` is authoritative. When it moves, update `CMakeLists.txt`
(`project(KyroSoul VERSION …)`), `README.md` if it names a version, and the
`docs/` pages in the same change. `scripts/verify.sh` fails if `VERSION` and the
CMake project version disagree.
