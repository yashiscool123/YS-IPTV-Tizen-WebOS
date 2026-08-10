@echo off
REM Build YS IPTV for LG webOS (requires webOS TV CLI / ares-package in PATH)
REM Usage: tools\build-webos.cmd
setlocal
set STAGE=build\webos-stage

if exist "%STAGE%" rmdir /s /q "%STAGE%"
mkdir "%STAGE%"
mkdir "%STAGE%\app"

xcopy /e /i /q app "%STAGE%\app" >nul
copy /y platforms\webos\appinfo.json "%STAGE%\appinfo.json" >nul
copy /y platforms\webos\manifest.json "%STAGE%\manifest.json" >nul

echo === ares-package ===
pushd "%STAGE%"
ares-package --no-minify -o ..\webos-ipk .
popd
if errorlevel 1 goto :err

echo.
echo DONE: build\webos-ipk\com.ys.iptv.webos_1.0.0_all.ipk
goto :eof

:err
echo BUILD FAILED (is the webOS CLI installed and in PATH?)
exit /b 1
