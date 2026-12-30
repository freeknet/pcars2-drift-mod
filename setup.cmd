@echo off
rem Puts the drift mod on a PC: double-click it. It finds the game, builds and installs everything. More: docs\another-pc.md
setlocal
title Drift mod setup
if not exist "%~dp0tools\setup.ps1" goto zipped
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\setup.ps1" %*
set code=%errorlevel%
echo.
if "%~1"=="" pause
exit /b %code%

:zipped
echo The ZIP file is not unpacked yet.
echo Close this window, right-click the ZIP file, choose "Extract All", and start setup.cmd in the new folder.
echo.
if "%~1"=="" pause
exit /b 1
