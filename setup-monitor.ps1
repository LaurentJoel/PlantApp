# Setup script for Monitor feature

Write-Host "🚀 Setting up Monitor feature..." -ForegroundColor Green
Write-Host ""

# Navigate to frontend directory
Set-Location frontend

Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
npm install

Write-Host ""
Write-Host "✅ Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "🎯 New Features Added:" -ForegroundColor Cyan
Write-Host "  - Monitor tab in bottom navigation"
Write-Host "  - Live Feed screen for ESP32-CAM streaming"
Write-Host "  - Sensor Dashboard with IoT data visualization"
Write-Host ""
Write-Host "📱 To run the app:" -ForegroundColor Cyan
Write-Host "  npm start"
Write-Host ""
Write-Host "📖 For detailed documentation, see: MONITOR_FEATURE_README.md"
