param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('dev', 'build')]
  [string]$Mode
)

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$localCargoHome = Join-Path $repositoryRoot '.tools\cargo'
$localRustupHome = Join-Path $repositoryRoot '.tools\rustup'
$localCargoBinary = Join-Path $localCargoHome 'bin\cargo.exe'

if (Test-Path -LiteralPath $localCargoBinary) {
  $env:CARGO_HOME = $localCargoHome
  $env:RUSTUP_HOME = $localRustupHome
  $env:PATH = "$(Join-Path $localCargoHome 'bin');$env:PATH"
}

& pnpm --filter @ecu-bench/desktop tauri $Mode
exit $LASTEXITCODE
