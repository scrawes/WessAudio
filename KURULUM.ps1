# Boveya Audio - kaynaktan yerel kurulum (Windows 10/11). Derler, masaustune kisayol olusturur ve uygulamayi acar.
$ErrorActionPreference = 'Continue'
Set-Location -Path $PSScriptRoot
$log = Join-Path $PSScriptRoot 'kurulum-log.txt'
"Boveya Audio kurulum kaydi: $(Get-Date)" | Out-File $log -Encoding utf8

function Say($t, $c = 'Gray') { Write-Host $t -ForegroundColor $c; $t | Out-File $log -Append -Encoding utf8 }
function Refresh-Path {
    $m = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $u = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = "$m;$u;$env:USERPROFILE\.cargo\bin;C:\Program Files\nodejs"
}
function Has($c) { return [bool](Get-Command $c -ErrorAction SilentlyContinue) }

# Komutu calistirir, ciktisini hem ekrana hem log'a yazar. Basariliysa $true doner.
function Run($title, $cmd) {
    Say ""; Say "==> $title" Yellow
    $tmp = Join-Path $env:TEMP 'boveya-step.txt'
    cmd /c "$cmd > `"$tmp`" 2>&1"
    $code = $LASTEXITCODE
    $out = Get-Content $tmp -ErrorAction SilentlyContinue
    $out | Out-File $log -Append -Encoding utf8
    if ($code -ne 0) {
        Say "Hata (kod $code). Son satirlar:" Red
        $out | Select-Object -Last 30 | ForEach-Object { Write-Host $_ -ForegroundColor DarkYellow }
        return $false
    }
    $out | Select-Object -Last 3 | ForEach-Object { Write-Host $_ -ForegroundColor DarkGray }
    return $true
}

function Fail($msg) {
    Say ""; Say "Kurulum tamamlanamadi: $msg" Red
    Say "Ayrintili kayit: $log" Yellow
    exit 1
}

Say "Boveya Audio - Kurulum" Cyan
Refresh-Path


# --- Gercek link.exe (MSVC C++ derleyici) kontrolu ---
function Find-Link {
    $vw = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
    if (-not (Test-Path $vw)) { return $null }
    $r = & $vw -products * -find 'VC\Tools\MSVC\**\bin\Hostx64\x64\link.exe' 2>$null
    return ($r | Select-Object -First 1)
}
if (-not (Find-Link)) {
    Say ""; Say "==> C++ derleme araclari (link.exe) bulunamadi. Kurulum baslatiliyor..." Yellow
    Say "Bu adim 3-6 GB veri indirir ve 10-25 dakika surebilir. Kullanici Hesabi Denetimi penceresinde Evet secenegini secin." Yellow
    if (-not (Has 'winget')) { Fail "winget bulunamadi. https://aka.ms/vs/17/release/vs_BuildTools.exe adresinden Build Tools'u indirip 'C++ ile masaustu gelistirme' bilesenini kurun." }
    $wargs = 'install -e --id Microsoft.VisualStudio.2022.BuildTools --accept-package-agreements --accept-source-agreements --override "--passive --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --add Microsoft.VisualStudio.Component.Windows11SDK.22621 --includeRecommended"'
    $p = Start-Process winget -ArgumentList $wargs -Verb RunAs -Wait -PassThru
    Say "winget cikis kodu: $($p.ExitCode)"
    Refresh-Path
    if (-not (Find-Link)) { Fail "C++ araclari kurulamadi veya algilanamadi. Bilgisayari yeniden baslatip KURULUM.bat dosyasini tekrar calistirin." }
}
Say "C++ derleyici hazir: $(Find-Link)" Green

if (-not (Has 'node'))  { Fail "Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurup islemi tekrarlayin." }
if (-not (Has 'cargo')) { Fail "Rust bulunamadi. https://rustup.rs adresinden kurup islemi tekrarlayin." }
Say "Node $(node -v) | $(rustc --version)" Green

# Derleme ciktisi OneDrive/Masaustu disinda, kisa bir yolda tutulur (kilit ve uzun yol sorunlarini onler)
$env:CARGO_TARGET_DIR = Join-Path $env:LOCALAPPDATA 'BoveyaAudio-build'

if (Test-Path 'node_modules') { Remove-Item 'node_modules' -Recurse -Force -ErrorAction SilentlyContinue }

if (-not (Run "[1/3] Bagimliliklar yukleniyor" "npm install --no-audit --no-fund")) { Fail "npm install basarisiz oldu." }
if (-not (Run "[2/3] Arayuz derleniyor" "npm run build")) { Fail "Arayuz derlemesi basarisiz oldu." }
# Rust, VS'yi kendi bulamayabiliyor: derlemeyi VS gelistirici ortaminda (vcvars64) calistiriyoruz
$vw = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$vcvars = & $vw -products * -find 'VC\Auxiliary\Build\vcvars64.bat' 2>$null | Select-Object -First 1
if (-not $vcvars) { Fail "vcvars64.bat bulunamadi. Visual Studio C++ bilesenleri eksik." }

# Windows SDK (kernel32.lib vb.) kontrolu
$sdk = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\Lib\*\um\x64\kernel32.lib" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $sdk) {
    Say ""; Say "==> Windows SDK bulunamadi. Kurulum baslatiliyor (Evet secenegini secin)..." Yellow
    $p = Start-Process winget -ArgumentList 'install -e --id Microsoft.WindowsSDK.10.0.26100 --accept-package-agreements --accept-source-agreements --silent' -Verb RunAs -Wait -PassThru
    Say "SDK winget kodu: $($p.ExitCode)"
}

$wrap = Join-Path $env:TEMP 'boveya-build.cmd'
@(
 '@echo off',
 "call `"$vcvars`" >nul",
 'if errorlevel 1 exit /b 1',
 'if exist "%CARGO_TARGET_DIR%\release\boveya-audio.exe" del /q "%CARGO_TARGET_DIR%\release\boveya-audio.exe"',
 'cargo clean --release -p boveya-audio --manifest-path src-tauri\Cargo.toml >nul 2>&1',
 'npx tauri build --no-bundle'
) | Set-Content $wrap -Encoding ascii

if (-not (Run "[3/3] Uygulama derleniyor (ilk derleme 5-10 dakika surebilir)" "`"$wrap`"")) { Fail "Rust/Tauri derlemesi basarisiz oldu." }

$exe = Join-Path $env:CARGO_TARGET_DIR 'release\boveya-audio.exe'
if (-not (Test-Path $exe)) { Fail "Derleme tamamlandi ancak calistirilabilir dosya bulunamadi: $exe" }

$dest = Join-Path $PSScriptRoot 'BoveyaAudio.exe'
Copy-Item $exe $dest -Force

$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Boveya Audio.lnk'
$sh = New-Object -ComObject WScript.Shell
$s = $sh.CreateShortcut($lnk)
$s.TargetPath = $dest
$s.WorkingDirectory = $PSScriptRoot
$ico = Join-Path $PSScriptRoot 'BoveyaAudio.ico'
Copy-Item (Join-Path $PSScriptRoot 'src-tauri\icons\icon.ico') $ico -Force
$s.IconLocation = "$ico,0"
$s.Save()
try { & ie4uinit.exe -show } catch {}

Say ""; Say "Kurulum tamamlandi. Masaustunde 'Boveya Audio' kisayolu olusturuldu, uygulama aciliyor." Green
Start-Process $dest
exit 0
