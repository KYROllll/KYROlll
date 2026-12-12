# KYROlll SOUL

A free one-knob vintage sample-character processor, built with JUCE 8 as AU,
VST3 and a Standalone app for macOS.

Turn **SOUL** up and a clean take grows into a rich, warm, unmistakably vintage
sample: firm tape saturation, the deep low-mid body of a vintage console, a
smoothly closed top end, a glued-together performance and a subtle organic
transport drift. Turn it back to **0%** and the plug-in is bit-for-bit the dry
signal — and it is **completely silent when nothing is playing**, with no hiss,
crackle or noise floor at any setting.

The faceplate is the other half of the idea: a matte black instrument panel in
pure white line work, with the flower printed clean, a machined black wheel and
a square response display beside it. The display draws one white trace that
stays flat at **0 %** and grows taller, richer and quicker as SOUL rises.

```
        ✿  KYROlll
          SOUL        ┌ RESPONSE ── 45% ┐
                      │    ╱╲    ╱╲     │
      ( SOUL )        │   ╱  ╲  ╱  ╲    │
        45 %          │ ─╯    ╲╱    ╲── │
  DRY TAKE → SOUL     └ 0  EFFECT  100 ┘

  OUTPUT  ──●────      [ BYPASS ]
```

## Sound

`SOUL` is one automation-friendly control from 0 to 100 %. Everything below
scales continuously with it:

| Stage | What it does at 100 % |
| --- | --- |
| Transport (wow / flutter) | A variable-speed read around a 1.55 ms delay, 0.48 Hz / 0.10 Hz / 5.6 Hz LFOs, max 0.34 ms depth (~3 cents) — slow drift, not a chorus. |
| Tape drive | Up to +21 dB into an asymmetric `tanh` curve (`asym` 0.16), so even and odd harmonics build strongly together. |
| Tape glue | A one-knob peak compressor (ratio 3.6, −15 dBFS threshold, 10 ms attack / 220 ms release) that ties the harmonics into one performance. |
| Soul tone | 120 Hz shelf +5.6 dB, 70 Hz shelf +3.2 dB, 330 Hz body +6.0 dB, 1.1 kHz mid +3.4 dB, 3.6 kHz shelf −8.5 dB, 8 kHz shelf −6.0 dB and 14 kHz shelf −4.0 dB. |
| Makeup | Drive is compensated, the low-mid lift trimmed and the glue auto-made-up, so a 220 Hz tone stays within a couple of dB of the dry take. |
| Noise | None. There is no generator in the chain: silence in is exactly silence out, at every knob position. |

The chain is **serial, with no dry/wet blend**: the transport delay collapses to
zero at 0 % and every stage is transparent there, so nothing combs against the
dry signal and 0 % stays bit-identical. The asymmetrical saturator is
anti-aliased with first-order ADAA, so there is **zero added latency** and no
dry-path alignment to manage. Coefficients are recalculated every 32 samples;
all controls use 20 ms smoothing (6 ms for bypass), so automation never clicks.

`OUTPUT` is a ±12 dB trim. `BYPASS` is a true pass-through with a 6 ms fade.

## Build (macOS)

Requirements: CMake 3.22+, Xcode or Command Line Tools, Ninja (or use the Xcode
generator). JUCE 8.0.15 is fetched automatically on the first configure.

```bash
cd kyroiii-plugin
bash scripts/build-macos.sh
```

or, by hand:

```bash
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --parallel
```

Build artefacts:

```
build/KyroSoul_artefacts/Release/AU/KYROlll SOUL.component
build/KyroSoul_artefacts/Release/VST3/KYROlll SOUL.vst3
build/KyroSoul_artefacts/Release/Standalone/KYROlll SOUL.app
```

Install for the current user:

```bash
cp -R "build/KyroSoul_artefacts/Release/AU/KYROlll SOUL.component" ~/Library/Audio/Plug-Ins/Components/
cp -R "build/KyroSoul_artefacts/Release/VST3/KYROlll SOUL.vst3" ~/Library/Audio/Plug-Ins/VST3/
auval -v aufx Ksl1 Kyro
```

To build against a local JUCE checkout instead of downloading it:

```bash
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DKYRO_SOUL_JUCE_PATH=/path/to/JUCE
```

The CMake project also accepts `-DKYRO_SOUL_BUILD_TESTS=OFF` to skip the
headless DSP test target.

## Test

The DSP core is JUCE-free, so the tests need nothing but a C++17 compiler:

```bash
bash scripts/test.sh        # compile + run the DSP suite
bash scripts/verify.sh      # layout, scripts, presets, brand tokens, DSP suite
```

`scripts/test.sh` prints `PASS — n/n checks`. The suite covers bit-identical dry
at 0 %, exact bypass, strong harmonic generation and its growth across the
sweep, the 50 % transformation, the tone roll-off, level, 50 % body with no
dry/wet comb, exact silence with no noise floor, DC blocking, click-free automation,
block-size invariance, channel isolation, denormal safety, impulse timing and
the wow/flutter movement.

Manual checks after building: load the AU in a DAW, automate SOUL from 0→100 %
over a full mix (no steps or zipper), toggle BYPASS (no click), confirm the
window fits on a laptop screen, and confirm the plug-in state survives save /
reload.

## Layout

```
kyroiii-plugin/
├── assets/brand/flower_mark.png   official emblem, embedded via BinaryData
├── src/core/                      JUCE-free DSP (engine, saturator, biquads, …)
├── src/plugin/                    AudioProcessor + editor
├── src/ui/                        theme, panel paint, knob / switch, emblem, response display
├── tests/soul_engine_test.cpp     dependency-free DSP suite
├── scripts/                       build-macos.sh · test.sh · verify.sh
└── docs/                          architecture, build, testing
```

## Notes

- **Free**: no accounts, no telemetry, no network access, nothing stored except
  the DAW's own plug-in state.
- **Version** lives in `VERSION`; keep `CMakeLists.txt`, this README and
  `docs/` in step when it moves.
- JUCE is fetched under its own licence; see <https://juce.com>.
