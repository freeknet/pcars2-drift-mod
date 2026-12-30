@echo off
rem The same as the desktop icon "PCARS2 Drift": the game, and the DeLorean's jump at 88 mph. This window closes with the game.
cd /d "%~dp0"
if exist "build\node\node.exe" set "PATH=%~dp0build\node;%PATH%"
node --no-warnings --experimental-ffi kit\delorean\fx\jump.js
if errorlevel 1 pause
