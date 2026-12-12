# Architecture

KYROlll SOUL is split into a JUCE-free DSP core, a thin `AudioProcessor`
adapter and a faceplate-only editor. Nothing in `src/core/` includes JUCE, so
the sound can be tested and changed without building the plug-in at all.

## Files

```
src/core/
  SoulTypes.h        constants, Parameters, clamp, dB, SmoothedValue, seeded RNG
  Biquad.h           transposed direct-form-II biquad + RBJ designers
  TapeSaturator.h    ADAA1 asymmetric tanh + DC blocker
  WowFlutter.h       variable-speed transport read, Hermite interpolation, shared LFOs
  SoulGlue.h         one-knob peak compressor (the "tape glue" stage)
  SoulToneStack.h    weight / low shelf / body / mid lift / three high shelves
  SoulEngine.h/.cpp  per-channel state, smoothing, the process loop
src/plugin/
  PluginProcessor.h/.cpp  APVTS, buses, state, block hand-off
  PluginEditor.h/.cpp     faceplate layout and attachments
src/ui/
  KyroTheme.h        black / white palette, fonts, panel / hairline / tick painting
  SoulControls.h/.cpp machined black wheel, output rail, bypass switch drawing
  SoulScope.h/.cpp   square live response display (knob-driven, never audio)
  FlowerEmblem.h/.cpp the flower printed white in a technical mount
  BrandAssets.h/.cpp  BinaryData loader for the emblem
```

## Signal flow (per sample)

```
in ─► wow/flutter (variable-speed read) ─► drive ─► ADAA saturator
   ─► shape blend against the transported signal ─► DC block
   ─► tape glue (compressor)
   ─► weight ─► low shelf ─► body ─► mid ─► top shelf ─► air ─► haze
   ─► makeup ─► safety ceiling ─► OUTPUT trim ─► bypass blend ─► out
```

There is **no dry/wet mix**. A parallel dry path would comb against the
modulated transport delay at mid settings, so the chain is serial and every
stage is exactly transparent at 0 %:

- **Wow/flutter** is a cubic Hermite read from a ring buffer. The read is fully
  wet (a variable-speed transport, not a delay blend) and both the 1.55 ms base
  delay and the 0.34 ms depth scale with the macro, so at 0 % the read head sits
  on the write head and the stage is a bit-exact pass-through. Three LFOs
  (0.48 Hz, 0.10 Hz, 5.60 Hz, weights 0.70/0.18/0.12) share one phase; depth is
  about three cents at 100 %.
- **Drive** rises 0 → +21 dB on `unit^1.10`; the saturator is
  `tanh(x) + asym·x²` with `asym` up to 0.16, integrated with first-order ADAA
  (zero latency, no oversampling) and followed by an ~8 Hz DC blocker. Its
  output is divided by the drive and blended against the transported sample
  (`pre + (shaped − pre) · unit^0.72`), which changes the amount of harmonics
  without ever changing the delay, so it cannot comb. The exponent puts real
  harmonic colour in the middle of the knob, not just at the top.
- **Tape glue** (`SoulGlue`) is a peak compressor between the shaper and the
  tone stack: ratio `1 + 2.6·unit`, threshold `−9 − 6·unit` dBFS, 10 ms attack,
  220 ms release, auto-makeup up to +5.2 dB. It squashes the transient peaks so
  the harmonics sit together as one performance — the "lush" part of the sound —
  and it multiplies by gain only, so silence stays silent.
- **Tone** is seven cascaded biquads, coefficients from `configure(unit)`:
  120 Hz shelf +5.6 dB, 70 Hz shelf +3.2 dB, peak 330 Hz +6.0 dB (Q 0.9),
  peak 1.1 kHz +3.4 dB (Q 0.72), high shelf 3.6 kHz −8.5 dB, 8 kHz −6.0 dB and
  14 kHz −4.0 dB. A 0 dB RBJ band is unity in real arithmetic; at exactly 0 %
  the stack is skipped outright, so a fused multiply-add cannot colour the last
  bit.
- **Makeup** is `1/driveGain · (1 − 0.10·unit)`: drive is compensated and the
  low-mid lift is trimmed, so a 220 Hz tone stays close to the dry take at
  100 % even with the body lift.
- **Safety ceiling** is `softLimit()` faded in by `unit`: transparent below
  0.92, asymptotic to 1.0 above it, so hot material cannot clip the bus and
  0 % stays bit-exact.
- **No noise stage.** There is no generator anywhere in `src/core/` any more:
  dust, hiss and crackle were removed outright, so the chain's silence floor is
  exactly zero and turning the knob can never add a noise bed.
- **Bypass** is a weighted sum against a 6 ms-smoothed 0/1 value
  (`out·(1−b) + dry·b`), so at bypass the output is the input sample unchanged.

## Audio-thread discipline

- `prepare()` allocates every buffer (channel states, delay ring); `process()`
  allocates nothing, locks nothing and calls no JUCE APIs.
- `ScopedNoDenormals` plus explicit `std::isfinite` on each output sample.
- Parameter values are read once per block from `std::atomic<float>`; the
  engine smooths SOUL (20 ms), OUTPUT (15 ms) and bypass (6 ms) per sample.
- Filter coefficients, drive, makeup, mix, compressor amounts and wow depth
  are recomputed once every **32 samples** per channel — frequent enough to track
  fast automation, rare enough that `pow`/`tan` costs stay negligible.
- The output is block-size invariant: a host splitting the same audio
  differently produces the same samples (asserted in the test suite).

## Latency

The plug-in reports **0 samples** of latency. The wow/flutter delay is part of
the effect, not a processing delay, so no host compensation or dry alignment
is needed.

## Parameters

| ID | Name | Range | Default | Notes |
| --- | --- | --- | --- | --- |
| `soul` | SOUL | 0 – 100 % | 0 | 0 % is bit-identical dry. |
| `output` | OUTPUT | −12 – +12 dB | 0 dB | Plain output trim. |
| `bypass` | BYPASS | off / on | off | 6 ms crossfade. |

State is the standard `AudioProcessorValueTreeState` XML, so DAW save/recall
and automation work with no custom serialization.

## Buses

Mono → mono and stereo → stereo are supported; input and output layouts must
match. The engine is prepared for the output channel count, and the editor and
DSP treat channels independently (no shared modulation state, so a mono file
panned across a stereo bus widens nothing).

## Editor

A fixed **478 × 566** panel (compact, but the flower, wordmark, wheel and
readouts all keep their proportions) drawn with `juce::Graphics` only. The
palette is an equal-channel black and white set, and the whole surface is
painted from `KyroTheme.h`:

- `paintPanel()` draws the matte black plate: one crisp hairline frame, a faint
  catch of light along the top edge and registration ticks inside the corners.
  Nothing is bevelled, textured or animated.
- `FlowerEmblem` flattens the embedded `assets/brand/flower_mark.png` to pure
  white once at construction and draws it inside a hairline square with its own
  registration ticks. No per-frame image work.
- The masthead is the heavy grotesque wordmark, a mono `SOUL` line, a mono
  series line and a small `MK IV / SM-01` serial stamp. Every caption, unit and
  serial on the panel is mono, so the hierarchy reads as an instrument.
- `SoulKnob` is a rotary `Slider` with a custom `LookAndFeel`: a black machined
  body, knurled skirt, white pointer and a grey travel scale that is redrawn in
  white up to the current value.
- `SoulScope` is the square response display beside the wheel: a black field
  with an eight-cell grey grid and one white trace. At 0 % the trace is a flat
  centre line; as SOUL rises it grows taller, gains harmonics and moves faster.
  It reads the slider value only — the audio path is not involved.
- The OUTPUT rail and BYPASS switch are painted by the same look-and-feel; the
  bypass switch is a white state light when engaged.
- Three attachments bind the controls to the APVTS `soul`, `output` and
  `bypass` parameters. The editor repaints readouts from slider callbacks, so
  host automation updates the panel too.

The editor runs a 30 Hz timer that advances and repaints the scope. It does
nothing while the editor is hidden, and it does not repaint a still trace until
its state changes, so an idle panel is close to free. The audio thread never
touches the display.
