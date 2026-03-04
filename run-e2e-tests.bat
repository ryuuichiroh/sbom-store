@echo off
REM E2E テスト実行スクリプト (Windows)

echo ========================================
echo sbom-store E2E Tests
echo ========================================
echo.

REM 現在のディレクトリを取得
set CURRENT_DIR=%CD%

REM WSL パスに変換 (C:\Users\... -> /mnt/c/Users/...)
set WSL_PATH=%CURRENT_DIR:\=/%
set WSL_PATH=%WSL_PATH:C:=/mnt/c%

echo Step 1: テスト用データベースの起動確認
echo ----------------------------------------
wsl bash -c "docker ps --filter name=sbom-store-postgres-test --format '{{.Names}}'"
if errorlevel 1 (
    echo データベースが起動していません。起動します...
    wsl bash -c "cd %WSL_PATH% && docker compose -f docker-compose.test.yml up -d"
    echo データベースの起動を待っています...
    timeout /t 10 /nobreak
) else (
    echo データベースは既に起動しています。
)
echo.

echo Step 2: Prisma Client の生成
echo ----------------------------------------
call npm run prisma:generate
if errorlevel 1 (
    echo Prisma Client の生成に失敗しました。
    exit /b 1
)
echo.

echo Step 3: マイグレーションの適用
echo ----------------------------------------
set DATABASE_URL=postgresql://postgres:postgres@localhost:5433/sbom_store_test
call npm run prisma:migrate
if errorlevel 1 (
    echo マイグレーションの適用に失敗しました。
    echo データベースをリセットしますか? (Y/N)
    set /p RESET=
    if /i "%RESET%"=="Y" (
        echo データベースをリセットしています...
        wsl bash -c "cd %WSL_PATH% && docker compose -f docker-compose.test.yml down -v"
        wsl bash -c "cd %WSL_PATH% && docker compose -f docker-compose.test.yml up -d"
        timeout /t 10 /nobreak
        call npm run prisma:migrate
    ) else (
        exit /b 1
    )
)
echo.

echo Step 4: E2E テストの実行
echo ----------------------------------------
call npm run test:e2e
if errorlevel 1 (
    echo テストが失敗しました。
    exit /b 1
)
echo.

echo ========================================
echo すべてのテストが正常に完了しました！
echo ========================================
echo.
echo テスト用データベースを停止する場合は以下を実行してください:
echo wsl bash -c "cd %WSL_PATH% && docker compose -f docker-compose.test.yml down -v"
echo.

exit /b 0
