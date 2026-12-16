#!/bin/sh
# Builds java86.jar. Keep it next to the problems and fonts folders.
cd "$(dirname "$0")" || exit 1
mkdir -p out
javac -d out src/*.java || exit 1
jar cfe java86.jar Main -C out .
echo "Built java86.jar. Start it with: java -jar java86.jar"
