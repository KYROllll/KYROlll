#!/usr/bin/env bash
# Fast, dependency-free checks for the KYROlll SOUL workspace.
# Runs without CMake or JUCE: layout, shell syntax, preset JSON, brand tokens
# and the headless DSP test suite (compiled with the system C++ compiler).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

fail() { printf 'FAIL: %s\n' "$1" >&2; exit 1; }
pass() { printf 'ok   %s\n' "$1"; }

#-------------------------------------------------------------------------------
# 1. Workspace layout
#-------------------------------------------------------------------------------
required=(
  CMakeLists.txt
  CMakePresets.json
  VERSION
  src/core/SoulTypes.h
  src/core/SoulEngine.h
  src/core/SoulEngine.cpp
  src/plugin/PluginProcessor.h
  src/plugin/PluginProcessor.cpp
  src/plugin/PluginEditor.h
  src/plugin/PluginEditor.cpp
  src/ui/KyroTheme.h
  src/ui/SoulControls.h
  src/ui/SoulControls.cpp
  src/ui/FlowerEmblem.h
  src/ui/FlowerEmblem.cpp
  src/ui/BrandAssets.h
  src/ui/BrandAssets.cpp
  src/ui/SoulScope.h
  src/ui/SoulScope.cpp
  assets/brand/flower_mark.png
  tests/soul_engine_test.cpp
  scripts/build-macos.sh
  scripts/test.sh
)

for file in "${required[@]}"; do
  [[ -f "$file" ]] || fail "missing $file"
done
pass "workspace layout"

#-------------------------------------------------------------------------------
# 2. Shell syntax
#-------------------------------------------------------------------------------
for script in scripts/*.sh; do
  bash -n "$script" || fail "shell syntax in $script"
done
pass "shell syntax"

#-------------------------------------------------------------------------------
# 3. Preset JSON and version agreement
#-------------------------------------------------------------------------------
if command -v python3 >/dev/null 2>&1; then
  python3 -m json.tool CMakePresets.json >/dev/null || fail "CMakePresets.json is not valid JSON"
else
  grep -q '"configurePresets"' CMakePresets.json || fail "CMakePresets.json looks malformed"
fi
pass "CMake presets"

version="$(tr -d '[:space:]' < VERSION)"
grep -q "project(KyroSoul VERSION ${version}" CMakeLists.txt \
  || fail "VERSION ${version} is not the CMake project version"
pass "version ${version}"

#-------------------------------------------------------------------------------
# 4. Brand tokens stay in the plug-in palette
#-------------------------------------------------------------------------------
grep -q 'KYROlll' src/plugin/PluginEditor.cpp || fail "wordmark missing from the editor"
grep -q 'drawTrackedText (graphics, "SOUL"' src/plugin/PluginEditor.cpp || fail "product name missing"
grep -q 'flower_mark_png' src/ui/BrandAssets.cpp || fail "flower emblem is not embedded"
grep -q 'theme::white' src/ui/SoulControls.cpp || fail "white line work missing from the controls"
grep -q 'paintPanel' src/ui/KyroTheme.h || fail "matte black panel paint missing"
grep -q 'SoulScope' src/plugin/PluginEditor.h || fail "response display is not mounted"
grep -q 'scope.advance' src/plugin/PluginEditor.cpp || fail "response display is not driven"

# The old rusted-steel surface is gone; the panel stays black and white.
if grep -rqE 'rustHot|theme::oxide|RustTexture|faceplateTexture' src/ CMakeLists.txt; then
  fail "rusted faceplate tokens are still in the plug-in"
fi
pass "brand surface"

#-------------------------------------------------------------------------------
# 5. DSP tests
#-------------------------------------------------------------------------------
bash scripts/test.sh
