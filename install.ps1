# Installs the skill for the current user. Pass -Uninstall to remove it.
[CmdletBinding()]
param([switch]$Uninstall)
$ErrorActionPreference = 'Stop'

$src = Join-Path $PSScriptRoot 'skills\swarm-it'
$config = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $env:USERPROFILE '.claude' }
$skills = Join-Path $config 'skills'
$dest = Join-Path $skills 'swarm-it'

# Only ever replace or remove our own skill.
$old = Get-Item -LiteralPath $dest -Force -ErrorAction SilentlyContinue
if ($old) {
  $isLink = $old.Attributes -band [IO.FileAttributes]::ReparsePoint
  if ($isLink -or -not (Test-Path -LiteralPath (Join-Path $dest 'engine\swarm.js') -PathType Leaf)) {
    [Console]::Error.WriteLine("$dest exists and was not made by this installer. Move it and try again.")
    exit 1
  }
}

if ($Uninstall) {
  if ($old) { Remove-Item -LiteralPath $dest -Recurse -Force }
  Write-Output "Removed $dest"
  exit 0
}

New-Item -ItemType Directory -Force -Path $skills | Out-Null
$tmp = Join-Path $skills ('.swarm-it.' + [IO.Path]::GetRandomFileName())
try {
  Copy-Item -LiteralPath $src -Destination $tmp -Recurse
  if ($old) { Remove-Item -LiteralPath $dest -Recurse -Force }
  Move-Item -LiteralPath $tmp -Destination $dest
} finally {
  if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
}
Write-Output "Installed to $dest"
Write-Output 'Start a new Claude Code session and type /swarm-it'
