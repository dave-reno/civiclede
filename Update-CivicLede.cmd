@echo off
setlocal DisableDelayedExpansion
title CivicLede - Pixel updater
set "CIVICLEDE_SCRIPT=%~f0"
set "CIVICLEDE_HOME=%~dp0"
set "CIVICLEDE_APK=%~f1"
powershell.exe -NoLogo -NoProfile -Command "$body=[IO.File]::ReadAllText($env:CIVICLEDE_SCRIPT); $mark='# CivicLede-PowerShell'; & ([scriptblock]::Create($body.Substring($body.LastIndexOf($mark)+$mark.Length)))"
set "result=%errorlevel%"
pause
exit /b %result%
# CivicLede-PowerShell
$ErrorActionPreference='Stop'
try {
  $here=$env:CIVICLEDE_HOME
  $id='local.kc.signal'
  $sdk=@($env:ANDROID_SDK_ROOT,$env:ANDROID_HOME,(Join-Path $env:LOCALAPPDATA 'Android/Sdk')) | Where-Object {$_ -and (Test-Path -LiteralPath (Join-Path $_ 'platform-tools/adb.exe') -PathType Leaf)} | Select-Object -First 1
  if (!$sdk) {throw 'ADB missing. Check Android Studio SDK Platform-Tools or set ANDROID_HOME.'}
  $adb=Join-Path $sdk 'platform-tools/adb.exe'
  $aapt=Get-ChildItem -LiteralPath (Join-Path $sdk 'build-tools') -Filter aapt.exe -File -Recurse | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (!$aapt) {throw 'Cannot inspect the APK. Check Android SDK Build Tools.'}
  $apk=$env:CIVICLEDE_APK
  if (!$apk) {
    $roots=@($here,(Join-Path $env:USERPROFILE 'Desktop/Apps/CivicLede App'),(Join-Path $env:USERPROFILE 'Desktop/Apps/CivicLede'),(Join-Path $env:USERPROFILE 'Desktop/Apps/KC Signal App'))
    $files=@((Join-Path $here 'app/release/app-release.apk'),(Join-Path $here 'app-release.apk'))
    $files+=@(Get-ChildItem -LiteralPath $here -File -Filter 'CivicLede-*.apk' | Where-Object {$_.Name -match '^CivicLede-[0-9]+(\.[0-9]+){1,3}\.apk$'} | Sort-Object {[version]$_.BaseName.Substring(10)} -Descending | ForEach-Object {$_.FullName})
    $files+=@($roots | ForEach-Object {Join-Path $_ 'app/release/app-release.apk'})
    $apk=$files | Where-Object {Test-Path -LiteralPath $_ -PathType Leaf} | Select-Object -First 1
  }
  if (!$apk -or !(Test-Path -LiteralPath $apk -PathType Leaf) -or [IO.Path]::GetExtension($apk) -ne '.apk') {throw 'No APK found. Extract the entire ZIP or drag a signed CivicLede APK onto this updater.'}
  $file=Get-Item -LiteralPath $apk
  $apk=$file.FullName
  if ($file.Name -eq 'CivicLede-1.0.apk' -and (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash -ne 'b84632dcf79e55ef31fe28ddae2f41b0a8917c52f99cba355bb1be375993ee8f') {throw 'The bundled 1.0 APK failed its file check. Extract a fresh copy.'}
  if ($file.Name -eq 'CivicLede-1.6.apk' -and (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash -ne '9d89db58ad3cc0efae5316d497ff2ea4a7ae051ae45410dea9afc5c2ac336eda') {throw 'The bundled 1.6 APK failed its file check. Extract a fresh copy.'}
  if ($file.Directory.Name -eq 'release' -and $file.Directory.Parent.Name -eq 'app') {
    $app=$file.Directory.Parent.FullName
    $changed=Get-ChildItem -LiteralPath (Join-Path $app 'src/main'),(Join-Path $app 'build.gradle') -File -Recurse | Where-Object {$_.LastWriteTimeUtc -gt $file.LastWriteTimeUtc} | Select-Object -First 1
    if ($changed) {throw 'Your project is newer than the APK. Generate a new signed release in Android Studio first.'}
  }
  $info=(& $aapt.FullName dump badging $apk | Out-String)
  if ($LASTEXITCODE -ne 0 -or $info -notmatch '(?m)^package: name=''local\.kc\.signal'' versionCode=''(\d+)'' versionName=''([^'']+)''') {throw 'Wrong or unreadable APK. Expected CivicLede (local.kc.signal).'}
  $code=[long]$Matches[1]
  $version=$Matches[2]
  if ($code -lt 10 -or $info -match '(?m)^application-debuggable') {throw 'Choose a signed CivicLede release from 1.0 or later.'}
  Write-Host ('CivicLede '+$version+'   /   '+$apk)
  function Get-Phones { $rows=& $adb devices; if ($LASTEXITCODE -ne 0) {throw 'ADB could not list devices.'}; foreach ($line in $rows) {if ($line -match '^(\S+)\s+device\s*$') {$Matches[1]}} }
  $phones=@(Get-Phones)
  if ($phones.Count -eq 0) {
    Write-Host 'Enable Wireless debugging on your paired Pixel. Use the main screen, not the pairing window.'
    $address=(Read-Host 'Enter IPv4 address and port, e.g. 192.168.1.20:34567').Trim()
    if ($address -notmatch '^((?:[0-9]{1,3}\.){3}[0-9]{1,3}):([0-9]{1,5})$' -or [int]$Matches[2] -lt 1 -or [int]$Matches[2] -gt 65535 -or ![ipaddress]::TryParse($Matches[1],[ref]$null)) {throw 'Invalid IPv4 address or port.'}
    & $adb connect $address
    for ($i=0;$i -lt 8 -and !$phones.Count;$i++) {Start-Sleep -Milliseconds 500;$phones=@(Get-Phones)}
    if ($phones.Count -eq 1 -and $phones[0] -ne $address) {throw 'The connected address changed. Check your Pixel and rerun the updater.'}
  }
  if ($phones.Count -ne 1) {throw 'Connect only your Pixel. Check pairing, USB authorization and other devices or emulators.'}
  $serial=$phones[0]
  $model=(& $adb -s $serial shell getprop ro.product.model | Out-String).Trim()
  if ($LASTEXITCODE -ne 0 -or $model -ne 'Pixel 11 Pro') {throw ('Expected Pixel 11 Pro. Found: '+$model)}
  $existing=& $adb -s $serial shell pm path $id
  if ($LASTEXITCODE -ne 0 -or !($existing -match '^package:')) {throw 'CivicLede or KC Signal is not installed. For a first install, open the signed APK on your Pixel.'}
  function Get-InstalledCode { $d=(& $adb -s $serial shell dumpsys package $id | Out-String); if ($LASTEXITCODE -ne 0 -or $d -notmatch '(?m)^\s*versionCode=(\d+)\b') {throw 'Could not verify the phone version.'}; [long]$Matches[1] }
  $old=Get-InstalledCode
  if ($old -gt $code) {throw 'Your Pixel already has a newer version. No downgrade was attempted.'}
  Write-Host ('Updating '+$model+' from build '+$old+' to '+$code+' ...')
  $ErrorActionPreference='Continue'
  $result=(& $adb -s $serial install -r $apk 2>&1 | Out-String)
  $rc=$LASTEXITCODE
  $ErrorActionPreference='Stop'
  Write-Host $result
  if ($result -match 'UPDATE_INCOMPATIBLE|signatures do not match') {throw 'Signing key mismatch. Keep your installed app and use an APK signed with its original key.'}
  if ($rc -ne 0 -or $result -notmatch '(?m)^Success\s*$') {throw 'Update could not be confirmed. Check the ADB message above.'}
  if ((Get-InstalledCode) -ne $code) {throw 'The phone did not report the expected version. Check before retrying.'}
  Write-Host ('Verified CivicLede '+$version+' on your Pixel. You can open it now.') -ForegroundColor Green
  exit 0
} catch {Write-Host $_.Exception.Message -ForegroundColor Yellow;exit 1}
