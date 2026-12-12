# Testing

Two layers, both runnable without a DAW.

## 1. Headless DSP suite

`tests/soul_engine_test.cpp` is dependency-free (no JUCE, no test framework) and
is the fast gate for every DSP change:

```bash
bash scripts/test.sh
# or
clang++ -std=c++17 -O2 -Wall -Wextra -Wpedantic -Isrc \
  tests/soul_engine_test.cpp src/core/SoulEngine.cpp -o /tmp/soul_test && /tmp/soul_test
```

It prints `PASS — n/n checks` and exits non-zero on the first failure.

### What it asserts

| Check | Why it exists |
| --- | --- |
| 0 % is bit-identical dry | The headline promise: turning SOUL off must not colour a mix. |
| Bypass is exactly the input | The bypass blend must not leak the wet path. |
| OUTPUT trim scaling | +6 dB must be +6 dB on the dry signal. |
| Harmonic generation | 100 % adds strong, real 2nd/3rd harmonics; 0 % adds none. |
| Sweep growth | Harmonic content rises at 25 / 50 / 75 / 100 % — no dead zone, no jump. |
| 50 % transformation | The middle of the knob already carries clear even/odd colour without fizzy upper harmonics. |
| Exact silence | 0 / 50 / 100 % fed digital silence output exactly zero — there is no noise generator left in the chain. |
| 50 % body | Mid settings keep their level, which is the no-comb guarantee. |
| Tone roll-off | 10 kHz is attenuated at 100 % (by roughly 17 dB), but never brick-walled (still above 6 % of the dry level). |
| Level sanity | Makeup and glue keep a 220 Hz tone between 0.7× and 2× of dry — fuller, never runaway. |
| DC blocking | Asymmetric saturation leaves < 2 × 10⁻⁴ of DC. |
| Click-free automation | A 0→100 % sweep and a hard parameter step never exceed a small per-sample delta. |
| Block-size invariance | 1-sample and 512-sample blocks produce the same output to 10⁻⁶. |
| Channel isolation | A silent right channel stays exactly silent; the left signal never leaks. |
| Denormal safety | Silence after a hot block stays finite and decays to an inaudible tail (< 10⁻⁷ RMS). |
| Impulse timing | The wet path reports the expected small transport delay. |
| Every knob position | All settings, including ±12 dB trim, stay finite on hot input. |
| Wow/flutter movement | 0 % is untouched; 100 % genuinely moves the waveform. |

## 2. Workspace verification

```bash
bash scripts/verify.sh
```

Checks the required file layout, `bash -n` on every script, valid
`CMakePresets.json`, that `VERSION` matches the CMake project version, that the
brand surface is still present (wordmark, product name, embedded emblem, white
line work, black panel paint, the mounted response display), that no rusted
faceplate token survived the black-and-white redesign, and finally compiles and
runs the DSP suite.

## 3. Build-level checks (need Xcode/CMake)

```bash
cmake --preset macos && cmake --build --preset macos
ctest --preset macos
auval -v aufx Ksl1 Kyro
```

`auval` validates the AU component, its parameters and its render behaviour.
A VST3 host or the Standalone app is the quickest manual listen.

## Manual QA checklist

1. Load the AU and the VST3 in a host; confirm the panel renders with no
   clipping of the emblem, wheel, response display or footer.
2. Play a full mix and sweep SOUL slowly 0 → 100 → 0: no zipper, no clicks, no
   level jumps, transients intact at low settings.
3. Automate SOUL with a square LFO over a drum loop: no steps.
4. Toggle BYPASS during playback: no click; output matches the dry signal.
5. Move OUTPUT to both ends: no clipping or instability.
6. Save the project, reload it, reopen the editor: all three controls restored.
7. Turn SOUL slowly from 0 to 100 %: the square trace must rise smoothly from a
   flat line to a tall, detailed wave, with no flicker and no layout movement.
8. Resize nothing (the editor is fixed) and check it fits a 1280 × 800 screen.
9. Check CPU at idle (editor open, SOUL at 0 %): the still trace is not
   repainted, so it should be near zero.
