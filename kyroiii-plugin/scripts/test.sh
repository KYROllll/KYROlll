#!/usr/bin/env bash
# Builds and runs the dependency-free DSP tests with the system C++ compiler.
# No CMake, no JUCE and no audio hardware required.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

CXX_BIN="${CXX:-}"
if [[ -z "$CXX_BIN" ]]; then
  if command -v clang++ >/dev/null 2>&1; then
    CXX_BIN="clang++"
  elif command -v g++ >/dev/null 2>&1; then
    CXX_BIN="g++"
  else
    echo "No C++ compiler found. Set CXX." >&2
    exit 1
  fi
fi

BUILD_DIR="$ROOT/build-tests"
mkdir -p "$BUILD_DIR"
BINARY="$BUILD_DIR/soul_engine_test"

echo "Compiling DSP tests with $CXX_BIN"
"$CXX_BIN" -std=c++17 -O2 -Wall -Wextra -Wpedantic \
  -Isrc tests/soul_engine_test.cpp src/core/SoulEngine.cpp \
  -o "$BINARY"

"$BINARY"
