# Building on macOS

## Requirements

- macOS 12 or newer (the deployment target is 12.0)
- CMake 3.22+
- Xcode or the Command Line Tools (`xcode-select --install`)
- Ninja (`brew install ninja`) for the presets, or use the Xcode generator
- JUCE 8.0.15: fetched automatically, or point at a checkout with
  `-DKYRO_SOUL_JUCE_PATH=/path/to/JUCE`

Full Xcode is recommended: `auval` and Logic Pro's AU registration behave
better with the full SDK, and codesigning needs it.

## One command

```bash
cd kyroiii-plugin
bash scripts/build-macos.sh
```

`BUILD_TYPE=Debug bash scripts/build-macos.sh` builds the debug configuration.

## Presets

```bash
cmake --preset macos        # universal (arm64 + x86_64), Release
cmake --build --preset macos

cmake --preset debug        # host architecture, Debug, has symbols
cmake --build --preset debug

ctest --preset macos        # runs the DSP suite through CTest
```

The same thing without presets:

```bash
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --parallel
```

## Artefacts

```
build/KyroSoul_artefacts/Release/AU/KYROlll SOUL.component
build/KyroSoul_artefacts/Release/VST3/KYROlll SOUL.vst3
build/KyroSoul_artefacts/Release/Standalone/KYROlll SOUL.app
```

`COPY_PLUGIN_AFTER_BUILD` is deliberately **off**, so a build never touches
`~/Library/Audio/Plug-Ins` behind your back.

## Install and validate

```bash
mkdir -p ~/Library/Audio/Plug-Ins/Components ~/Library/Audio/Plug-Ins/VST3
cp -R "build/KyroSoul_artefacts/Release/AU/KYROlll SOUL.component" ~/Library/Audio/Plug-Ins/Components/
cp -R "build/KyroSoul_artefacts/Release/VST3/KYROlll SOUL.vst3" ~/Library/Audio/Plug-Ins/VST3/
auval -v aufx Ksl1 Kyro
```

If a host does not see the AU, quit the host and re-open it (or reset the AU
cache with `killall -9 AudioComponentRegistrar`), then run `auval` again.

## Codesigning and notarisation (distribution only)

Local builds are unsigned and are fine for your own machine. To hand the
plug-ins to another Mac, sign everything with a Developer ID certificate and
notarise the disk image or zip:

```bash
codesign --force --deep --options runtime --sign "Developer ID Application: …" \
  "build/KyroSoul_artefacts/Release/AU/KYROlll SOUL.component"
codesign --force --deep --options runtime --sign "Developer ID Application: …" \
  "build/KyroSoul_artefacts/Release/VST3/KYROlll SOUL.vst3"
```

## Offline / reproducible builds

The first configure clones JUCE 8.0.15 (shallow). On a machine without network
access, clone JUCE yourself and pass the path:

```bash
git clone --branch 8.0.15 --depth 1 https://github.com/juce-framework/JUCE.git /opt/JUCE
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DKYRO_SOUL_JUCE_PATH=/opt/JUCE
```

Bump `KYRO_SOUL_JUCE_TAG` in `CMakeLists.txt` only deliberately — a JUCE major
or minor change should be followed by a build, `auval` and a quick manual
session before the version moves.

## Troubleshooting

- **`cmake: command not found`** — `brew install cmake`.
- **Ninja missing on a preset build** — `brew install ninja`, or configure with
  `-G Xcode`.
- **AU missing in a host after a rebuild** — quit the host; macOS caches AU
  components aggressively. `auval` is the quickest proof the bundle is valid.
- **FetchContent fails** — use `-DKYRO_SOUL_JUCE_PATH` with a local JUCE
  checkout (see above).
