#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
GENERATOR_DIR="$SCRIPT_DIR/site-generator"

echo "Building Sonic..."
swift build --package-path "$GENERATOR_DIR" -c release 2>&1

BINARY="$GENERATOR_DIR/.build/release/Sonic"

echo "Running Sonic from project root..."
"$BINARY"
