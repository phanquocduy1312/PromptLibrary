@echo off
echo ========================================
echo Build Frontend for cPanel Deployment
echo Domain: promptlibrary.era.io.vn
echo ========================================
echo.

REM Check if .env exists
if not exist ".env" (
    echo [ERROR] File .env khong ton tai!
    echo Dang tao file .env...
    echo VITE_API_URL=https://promptlibrary.era.io.vn/api > .env
    echo File .env da duoc tao!
    echo.
)

echo [1/4] Kiem tra dependencies...
if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] Khong the cai dat dependencies!
        pause
        exit /b 1
    )
)

echo.
echo [2/4] Building production...
call npm run build
if errorlevel 1 (
    echo [ERROR] Build that bai!
    pause
    exit /b 1
)

echo.
echo [3/4] Tao file .htaccess...
if exist ".htaccess.example" (
    copy /Y ".htaccess.example" "dist\.htaccess"
    echo File .htaccess da duoc tao trong thu muc dist
) else (
    echo [WARNING] Khong tim thay .htaccess.example
    echo Ban can tu tao file .htaccess trong thu muc dist
)

echo.
echo [4/4] Nen file dist...
if exist "dist.zip" del "dist.zip"

REM Use PowerShell to create zip
powershell -Command "Compress-Archive -Path 'dist\*' -DestinationPath 'dist.zip' -Force"
if errorlevel 1 (
    echo [WARNING] Khong the tu dong nen file
    echo Vui long tu nen thu muc dist thanh dist.zip
) else (
    echo File dist.zip da duoc tao thanh cong!
)

echo.
echo ========================================
echo BUILD THANH CONG!
echo ========================================
echo.
echo Domain: https://promptlibrary.era.io.vn
echo API URL: https://promptlibrary.era.io.vn/api
echo.
echo Cac buoc tiep theo:
echo 1. Upload file dist.zip len cPanel
echo 2. Giai nen vao thu muc public_html
echo 3. Kiem tra file .htaccess da duoc giai nen
echo 4. Truy cap https://promptlibrary.era.io.vn de kiem tra
echo.
echo Chi tiet xem file DEPLOY_CPANEL.md
echo.
pause
