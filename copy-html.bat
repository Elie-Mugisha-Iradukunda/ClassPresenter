@echo off
mkdir "dist-electron\electron\renderer" 2>nul
copy "electron\renderer\pdf-presenter.html" "dist-electron\electron\renderer\pdf-presenter.html" /y
copy "electron\renderer\pdf-presenter.js" "dist-electron\electron\renderer\pdf-presenter.js" /y
xcopy "electron\renderer\pdf.js" "dist-electron\electron\renderer\pdf.js" /E /I /Y
