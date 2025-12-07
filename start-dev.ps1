# Universal Certificate Generator - Development Startup Script
# Run this script to start both backend and frontend servers

Write-Host "🚀 Starting Universal Certificate Generator..." -ForegroundColor Cyan
Write-Host ""

# Kill any existing processes on the ports
Write-Host "Cleaning up existing processes..." -ForegroundColor Yellow
Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2

# Get the script directory
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# Start backend server in a new window
Write-Host "Starting Backend Server (port 3001)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$scriptDir\backend'; npm run dev"

# Wait a moment for backend to initialize
Start-Sleep -Seconds 3

# Start frontend server in a new window
Write-Host "Starting Frontend Server (port 5173)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$scriptDir\frontend'; npm run dev"

Write-Host ""
Write-Host "✅ Servers starting up!" -ForegroundColor Cyan
Write-Host ""
Write-Host "📱 Frontend: http://localhost:5173" -ForegroundColor White
Write-Host "🔧 Backend:  http://localhost:3001" -ForegroundColor White
Write-Host ""
Write-Host "Test accounts:" -ForegroundColor Yellow
Write-Host "  - john@example.com / password123" -ForegroundColor Gray
Write-Host "  - admin@example.com / password123" -ForegroundColor Gray
Write-Host ""
Write-Host "Press any key to exit this window..." -ForegroundColor DarkGray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
