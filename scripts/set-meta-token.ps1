# Asks for the Meta token (paste it, nothing is shown), saves it in .env,
# then copies the settings to Azure and restarts the bot.
$envFile = Join-Path $PSScriptRoot '..\.env'
$secure = Read-Host 'Paste the Meta token' -AsSecureString
$token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)).Trim()
if ($token.Length -lt 50) { Write-Host 'That does not look like a token. Nothing changed.'; exit 1 }

$lines = [IO.File]::ReadAllLines($envFile) | ForEach-Object {
  if ($_ -like 'META_PAGE_ACCESS_TOKEN=*') { "META_PAGE_ACCESS_TOKEN=$token" } else { $_ }
}
[IO.File]::WriteAllLines($envFile, $lines)
Write-Host "Saved ($($token.Length) characters). Copying settings to Azure..."
& (Join-Path $PSScriptRoot 'azure-settings.ps1')
Write-Host 'Done.'
