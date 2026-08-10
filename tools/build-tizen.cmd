@echo off
REM Build YS IPTV for Samsung Tizen (requires Tizen Studio CLI in PATH)
REM Usage: tools\build-tizen.cmd [wgt-sign-profile]
setlocal
set STAGE=build\tizen-stage
set PROFILE=%1

if exist "%STAGE%" rmdir /s /q "%STAGE%"
mkdir "%STAGE%"

xcopy /e /i /q app "%STAGE%\app" >nul
copy /y platforms\tizen\config.xml "%STAGE%\config.xml" >nul

pushd "%STAGE%"
echo === tizen build-web ===
tizen build-web --project-dir . --output-dir ..\tizen-wgt --wgt-name YSIPTV
if errorlevel 1 goto :err

if defined PROFILE (
    echo === tizen package (sign profile: %PROFILE%) ===
    tizen package --type wgt --sign %PROFILE% --output ..\tizen-wgt ..\tizen-wgt\YSIPTV.wgt
) else (
    echo === tizen package (unsigned) ===
    tizen package --type wgt --output ..\tizen-wgt ..\tizen-wgt\YSIPTV.wgt
)
popd
echo.
echo DONE: build\tizen-wgt\YSIPTV.wgt
goto :eof

:err
popd
echo BUILD FAILED
exit /b 1
