#!/usr/bin/env bash
# Builds KYROlll SOUL as AU, VST3 and Standalone on macOS.
# Requires CMake 3.22+ and a macOS SDK (full Xcode recommended for AU
# registration / codesigning). JUCE 8.0.15 is fetched on the first configure
# unless KYRO_SOUL_JUCE_PATH points at a local JUCE checkout.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

BUILD_TYPE="${BUILD_TYPE:-Release}"

if ! command -v cmake >/dev/null 2>&1; then
  echo "cmake 3.22+ is required (brew install cmake)." >&2
  exit 1
fi

cmake_version="$(cmake --version | head -n1 | awk '{print $3}')"
if [[ "$(printf '%s\n' "3.22" "$cmake_version" | sort -V | head -n1)" != "3.22" ]]; then
  echo "cmake $cmake_version is too old; 3.22+ is required." >&2
  exit 1
fi

if ! command -v xcodebuild >/dev/null 2>&1; then
  echo "warning: xcodebuild was not found. Compiling VST3/AU needs Command Line Tools" >&2
  echo "         or full Xcode; AU registration in Logic Pro needs full Xcode." >&2
fi

echo "Configuring (${BUILD_TYPE})…"
cmake -S . -B build \
  -G Ninja \
  -DCMAKE_BUILD_TYPE="$BUILD_TYPE" \
  ${KYRO_SOUL_JUCE_PATH:+-DKYRO_SOUL_JUCE_PATH="$KYRO_SOUL_JUCE_PATH"}

echo "Building…"
cmake --build build --config "$BUILD_TYPE" --parallel

echo
echo "Artifacts:"
for artefact in \
  "build/KyroSoul_artefacts/${BUILD_TYPE}/AU/KYROlll SOUL.component" \
  "build/KyroSoul_artefacts/${BUILD_TYPE}/VST3/KYROlll SOUL.vst3" \
  "build/KyroSoul_artefacts/${BUILD_TYPE}/Standalone/KYROlll SOUL.app"; do
  [[ -e "$artefact" ]] && echo "  $artefact"
done

echo
echo "Install for the current user:"
echo "  cp -R \"build/KyroSoul_artefacts/${BUILD_TYPE}/AU/KYROlll SOUL.component\" ~/Library/Audio/Plug-Ins/Components/"
echo "  cp -R \"build/KyroSoul_artefacts/${BUILD_TYPE}/VST3/KYROlll SOUL.vst3\" ~/Library/Audio/Plug-Ins/VST3/"
echo
echo "Then validate the AU with:"
echo "  auval -v aufx Ksl1 Kyro"
