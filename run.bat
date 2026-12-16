@echo off
REM Compile and start JAVA-86 (run from the project folder)
cd /d "%~dp0"
if not exist out mkdir out
javac -d out src\*.java
if errorlevel 1 (
  echo.
  echo COMPILE FAILED. Is a JDK 17+ installed? Try: javac -version
  pause
  exit /b 1
)
java -cp out Main
