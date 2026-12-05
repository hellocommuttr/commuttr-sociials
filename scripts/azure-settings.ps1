# Copies the values in .env to the Azure web app's settings, then restarts it.
# Run after changing .env (e.g. adding the Discord token or a platform's keys):
#   powershell -ExecutionPolicy Bypass -File scripts\azure-settings.ps1
param(
  [string]$ResourceGroup = 'commuttr-socials-rg',
  [string]$App = 'commuttr-socials-bot'
)

$envFile = Join-Path $PSScriptRoot '..\.env'
$settings = @()
foreach ($line in [IO.File]::ReadAllLines($envFile)) {
  if ($line -match '^\s*#' -or $line -notmatch '=') { continue }
  $name, $value = $line -split '=', 2
  $name = $name.Trim(); $value = $value.Trim()
  if (-not $value) { continue }                 # unset: leave Azure's value alone
  if ($name -eq 'DB_PATH' -or $name -eq 'OUT_DIR') { continue }
  $settings += "$name=$value"
}
# Where the database and photos live on App Service: /home survives restarts and redeploys.
$settings += 'DB_PATH=/home/data/socials.db', 'OUT_DIR=/home/out', 'WEBSITES_ENABLE_APP_SERVICE_STORAGE=true', 'WEBSITES_PORT=8080'

$tmp = New-TemporaryFile
try {
  # A file, so no value is ever on a command line or in shell history.
  $json = '{' + (($settings | ForEach-Object { $n, $v = $_ -split '=', 2; '"' + $n + '":' + (ConvertTo-Json $v) }) -join ',') + '}'
  [IO.File]::WriteAllText($tmp.FullName, $json)
  az webapp config appsettings set -g $ResourceGroup -n $App --settings "@$($tmp.FullName)" --output none
  if ($LASTEXITCODE -ne 0) { throw 'az could not set the app settings' }
  Write-Host "Set $($settings.Count) settings on ${App}:" (($settings | ForEach-Object { ($_ -split '=', 2)[0] }) -join ', ')
  az webapp restart -g $ResourceGroup -n $App --output none
  Write-Host 'Restarted.'
} finally {
  Remove-Item $tmp.FullName -ErrorAction SilentlyContinue
}
