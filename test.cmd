@echo off
rem The guided in-game test. Double-click it. More: docs\test-session.md
setlocal
where node >nul 2>nul
if errorlevel 1 goto nonode
if "%~1"=="" title Drift mod test
node --no-warnings --experimental-ffi "%~dp0tools\session.js" %*
set code=%errorlevel%
echo.
if "%~1"=="" pause
exit /b %code%

:nonode
echo Node.js was not found. The test needs it. Tell the assistant.
if "%~1"=="" pause
exit /b 1
