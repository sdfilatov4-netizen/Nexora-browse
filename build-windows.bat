@echo off
setlocal
cd /d "%~dp0"
echo Building NEXORA 1.0 for Windows x64...
dotnet --version >nul 2>nul
if errorlevel 1 (
  echo .NET 10 SDK is required. Install it from https://dotnet.microsoft.com/download/dotnet/10.0
  pause
  exit /b 1
)
dotnet restore NEXORA.csproj -r win-x64 --locked-mode
if errorlevel 1 goto failed
dotnet publish NEXORA.csproj -c Release -r win-x64 --self-contained true --no-restore -o .\out
if errorlevel 1 goto failed
echo.
echo Build complete: %CD%\out\NEXORA.exe
pause
exit /b 0
:failed
echo.
echo Build failed. Review the error messages above.
pause
exit /b 1
