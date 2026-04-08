@echo off
echo ========================================
echo   CAP QUYEN ADMIN CHO USER
echo ========================================
echo.

set /p email="Nhap email cua user: "

if "%email%"=="" (
    echo Loi: Email khong duoc de trong!
    pause
    exit /b 1
)

echo.
echo Dang cap quyen admin cho: %email%
echo.

node check-admin.js %email%

echo.
echo ========================================
echo   HOAN THANH!
echo ========================================
echo.
echo LUU Y: Ban can DANG XUAT va DANG NHAP LAI
echo de Redux nhan role moi!
echo.
pause
