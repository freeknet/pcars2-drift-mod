@echo off
cd /d "%~dp0"
node --no-warnings --experimental-ffi kit\delorean\fx\jump.js
if errorlevel 1 pause
