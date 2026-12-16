#!/bin/sh
# Compile and start JAVA-86 (run from the project folder)
cd "$(dirname "$0")" || exit 1
mkdir -p out
javac -d out src/*.java || { echo "COMPILE FAILED. Is a JDK 17+ installed? Try: javac -version"; exit 1; }
java -cp out Main
