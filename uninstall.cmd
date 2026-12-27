@echo off
rem Removes the drift mod and restores the original archives. Options: see docs\install.md
setlocal
where node >nul 2>nul
if errorlevel 1 goto nonode
node --no-warnings --experimental-ffi "%~dp0tools\install.js" uninstall %*
set code=%errorlevel%
if "%~1"=="" pause
exit /b %code%

:nonode
echo Node.js was not found. The uninstaller needs it.
if "%~1"=="" pause
exit /b 1
