@echo off
REM Builds java86.jar. Keep it next to the problems and fonts folders.
cd /d "%~dp0"
if not exist out mkdir out
javac -d out src\*.java
if errorlevel 1 exit /b 1
jar cfe java86.jar Main -C out .
echo Built java86.jar. Start it with: java -jar java86.jar
