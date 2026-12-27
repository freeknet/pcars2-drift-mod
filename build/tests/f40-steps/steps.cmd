@echo off
rem Builds one test step of the Drift F40. Double-click for a menu, or: steps.cmd 2 --packed
setlocal
set "args=%*"
where node >nul 2>nul
if errorlevel 1 echo Node.js was not found.& pause & exit /b 1
if not "%~1"=="" goto run
echo Drift F40, step by step. This only prepares files. Nothing is installed.
echo.
echo   1  The car with stock looks
echo   2  Plus the front part of the body kit
echo   3  Plus our wheels, wide stance
echo   4  Everything (the normal car)
echo   5  Step 1 with the stock car's handling. Only if the README sends you here
echo   6  Everything, with your own brushed gold wheels
echo   7  The same gold, put on in a second way. Only if 6 looks wrong
echo   Q  Quit
echo.
choice /c 1234567Q /n /m "Choose: "
if errorlevel 8 exit /b 0
set "args=%errorlevel%"
if "%args%"=="1" goto run
if "%args%"=="5" set "args=1 --stock-handling"& goto run
if "%args%"=="6" set "args=4 --gold 1"
if "%args%"=="7" set "args=4 --gold 2"
choice /c YN /m "Pack the kit into an archive? Say N unless the README tells you to"
if not errorlevel 2 set "args=%args% --packed"
:run
echo.
node --no-warnings --experimental-ffi "%~dp0make.js" %args%
set code=%errorlevel%
echo.
if "%~1"=="" pause
exit /b %code%
