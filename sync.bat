@echo off
setlocal
title SPECSOFT - Sync to Live Site
color 0A
set "DEFAULT_RELEASE=2.9.1"

cd /d "%~dp0"

echo.
echo  ============================================
echo    SPECSOFT(R) - Sync ^& Deploy
echo  ============================================
echo.

:: Check Git and initialize the repository if needed.
git --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git is not installed or not in PATH.
    goto FAILED
)

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
    echo [INFO] Initializing Git repository...
    git init
    if errorlevel 1 goto FAILED
)

git branch -M main
if errorlevel 1 goto FAILED

git remote get-url origin >nul 2>&1
if errorlevel 1 (
    echo.
    echo [SETUP] No GitHub remote found.
    set /p "REMOTE_URL=Enter your GitHub repository URL: "
    if not defined REMOTE_URL (
        echo [ERROR] Repository URL is required.
        goto FAILED
    )
    git remote add origin "%REMOTE_URL%"
    if errorlevel 1 goto FAILED
)

echo.
echo [1/6] Checking for changes...
git status --short
echo.

:: Keep the user's existing staging area intact.
git diff --cached --quiet
if errorlevel 1 (
    echo [ERROR] You already have staged changes.
    echo Commit or unstage them before syncing.
    goto FAILED
)

set "COMMIT_MSG="
set /p "COMMIT_MSG=Commit message (Enter for auto): "
if not defined COMMIT_MSG set "COMMIT_MSG=SPECSOFT update"

echo.
echo [3/6] FILE SELECTION
echo Press ENTER immediately to stage EVERYTHING.
echo Otherwise, enter file paths one at a time.
echo Example: index.html
echo Example: assets/music/theme.mp3
echo.
set "FILE="
set /p "FILE=Enter first file path: "

if not defined FILE (
    git add -A
    if errorlevel 1 goto FAILED
) else (
    call :ADD_FILES
    if errorlevel 1 goto FAILED
)

echo [4/6] Selected files staged.
git diff --cached --quiet
if not errorlevel 1 (
    color 0E
    echo.
    echo [INFO] No selected changes to commit.
    goto END
)

echo.
echo [5/6] Preparing release metadata...
echo [6/6] ENTER UPDATE VERSION
echo The release number updates version.json and the homepage HUD.
for /f "usebackq delims=" %%V in (`powershell -NoProfile -Command "try { (Get-Content -Raw version.json | ConvertFrom-Json).release } catch { '%DEFAULT_RELEASE%' }"`) do set "CURRENT_RELEASE=%%V"
if not defined CURRENT_RELEASE set "CURRENT_RELEASE=%DEFAULT_RELEASE%"
set "RELEASE_VERSION="
set /p "RELEASE_VERSION=New release version (Enter to keep %CURRENT_RELEASE%): "
if not defined RELEASE_VERSION set "RELEASE_VERSION=%CURRENT_RELEASE%"
powershell -NoProfile -Command "if ('%RELEASE_VERSION%' -match '^\d{1,3}(\.\d{1,3}){2}$') { exit 0 } else { exit 1 }" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Use three numeric parts, for example 2.8.6.
    goto FAILED
)

echo [INFO] Applying release %RELEASE_VERSION% to version.json and index.html...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$jsonPath = Join-Path (Get-Location) 'version.json'; $htmlPath = Join-Path (Get-Location) 'index.html'; $batPath = Join-Path (Get-Location) 'sync.bat'; $build = Get-Date -Format 'yyyyMMddHHmmss'; @{ version = $build; release = '%RELEASE_VERSION%' } | ConvertTo-Json -Compress | Set-Content -Path $jsonPath -Encoding utf8; $html = [IO.File]::ReadAllText($htmlPath); $q = [char]34; $pattern = '(<div class=' + $q + 'hud-item' + $q + '>VER )[^<]*(</div>)'; if (-not [regex]::IsMatch($html, $pattern)) { throw 'Could not find the homepage version HUD.' }; $updated = [regex]::Replace($html, $pattern, ('${1}%RELEASE_VERSION%${2}')); [IO.File]::WriteAllText($htmlPath, $updated); $bat = [IO.File]::ReadAllText($batPath); $batPattern = '(?m)^set ' + $q + 'DEFAULT_RELEASE=[0-9.]+' + $q + '.*$'; $batReplacement = 'set ' + $q + 'DEFAULT_RELEASE=%RELEASE_VERSION%' + $q; if (-not [regex]::IsMatch($bat, $batPattern)) { throw 'Could not find the sync.bat default release.' }; [IO.File]::WriteAllText($batPath, [regex]::Replace($bat, $batPattern, $batReplacement))"
if errorlevel 1 goto FAILED
git add -- version.json index.html sync.bat
if errorlevel 1 goto FAILED

echo [INFO] Committing...
git commit -m "%COMMIT_MSG%"
if errorlevel 1 goto FAILED

echo [INFO] Pushing to GitHub...
git push -u origin main
if errorlevel 1 goto FAILED

color 0A
echo.
echo  ============================================
echo    SUCCESS! Pushed to GitHub.
echo.
echo    Netlify will auto-deploy in about 30 seconds.
echo    Active visitors will see the update prompt.
echo.
echo    Live site: https://specsoftdev.netlify.app
echo  ============================================
echo.
choice /C YN /M "Open the live site now"
if errorlevel 2 goto END
start "" "https://specsoftdev.netlify.app"
goto END

:ADD_FILES
echo [INFO] Staging: %FILE%
git add -A -- "%FILE%"
if errorlevel 1 exit /b 1
set "FILE="
set /p "FILE=Enter another file path (Enter to finish): "
if defined FILE goto ADD_FILES
exit /b 0

:FAILED
color 0C
echo.
echo  ============================================
echo              SYNC FAILED
echo  ============================================
echo Check the error messages above. Your local files are still here.

:END
echo.
pause
endlocal
