@echo off
rem Installs the drift mod. Double-click for a menu, or pass options: see docs\install.md
setlocal
if exist "%~dp0build\node\node.exe" set "PATH=%~dp0build\node;%PATH%"
set "args="
where node >nul 2>nul
if errorlevel 1 goto nonode
if not "%~1"=="" goto direct

echo Drift mod for Project CARS 2
echo.
echo   1  Boot test only: no cars, no tracks (do this first)
echo   2  Cars
echo   3  Cars and tracks
echo   4  Check only: show what option 3 would do, change nothing
echo   5  Status
echo   Q  Quit
echo.
choice /c 12345Q /n /m "Choose: "
set pick=%errorlevel%
if "%pick%"=="1" set args=install --stage A1
if "%pick%"=="2" set args=install --stage cars
if "%pick%"=="3" set args=install --stage all
if "%pick%"=="4" set args=install --stage all --dry-run
if "%pick%"=="5" set args=status
if not defined args exit /b 0
echo.
node --no-warnings --experimental-ffi "%~dp0tools\install.js" %args%
set code=%errorlevel%
echo.
pause
exit /b %code%

:direct
node --no-warnings --experimental-ffi "%~dp0tools\install.js" %*
exit /b %errorlevel%

:nonode
echo Node.js was not found. The installer needs it.
if "%~1"=="" pause
exit /b 1
