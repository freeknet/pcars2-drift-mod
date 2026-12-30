@echo off
rem Traction control on or off in all drift cars. Double-click it. More: docs\play.md
setlocal
if exist "%~dp0build\node\node.exe" set "PATH=%~dp0build\node;%PATH%"
set "want="
where node >nul 2>nul
if errorlevel 1 goto nonode
if not "%~1"=="" goto direct

echo Traction control in the drift cars
echo.
echo   1  On:  the game's own aid works again, good for getting used to a car
echo   2  Off: how the cars are meant to be driven
echo   3  Show what it is now
echo   Q  Quit
echo.
echo Close the game first.
choice /c 123Q /n /m "Choose: "
set pick=%errorlevel%
if "%pick%"=="1" set want=on
if "%pick%"=="2" set want=off
if "%pick%"=="3" set want=status
if not defined want exit /b 0
echo.
node "%~dp0tools\traction.js" %want%
set code=%errorlevel%
echo.
pause
exit /b %code%

:direct
node "%~dp0tools\traction.js" %*
exit /b %errorlevel%

:nonode
echo Node.js was not found. The switch needs it. Tell the assistant.
if "%~1"=="" pause
exit /b 1
