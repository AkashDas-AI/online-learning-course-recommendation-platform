[CmdletBinding()]
param(
  [string]$InstructorEmail = "",
  [switch]$Confirm
)

$ErrorActionPreference = "Stop"

try {
  Write-Host ""
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host "  LearnPath - Course Catalog Seeder (MongoDB)" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan

  # ------------------------------------------------------------
  # [1/6] Configuration and Prerequisite Checks
  # ------------------------------------------------------------
  Write-Host "`n[1/6] Checking prerequisites..." -ForegroundColor Yellow

  $repoRoot = $PSScriptRoot
  $serverDir = Join-Path $repoRoot "server"
  $seedScriptPath = Join-Path $serverDir "scripts\seedCatalog.js"
  $serverModulesPath = Join-Path $serverDir "node_modules"

  if (-not (Test-Path $seedScriptPath)) {
    throw "Missing Node.js seed script at: $seedScriptPath"
  }
  if (-not (Test-Path $serverModulesPath)) {
    throw "Missing server dependencies. Run 'npm --prefix server install' first."
  }

  $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $nodeCmd) {
    throw "Node.js is not available in PATH."
  }
  Write-Host "  OK: Node.js and server/scripts/seedCatalog.js found." -ForegroundColor Green

  # ------------------------------------------------------------
  # [2/6] Environment and Database Configuration Checks
  # ------------------------------------------------------------
  Write-Host "`n[2/6] Checking server environment configuration..." -ForegroundColor Yellow

  $envFilePath = Join-Path $serverDir ".env"
  if (-not (Test-Path $envFilePath)) {
    throw "Missing server/.env file. Configure MONGODB_URI in server/.env before seeding."
  }

  $envLines = Get-Content -Path $envFilePath -ErrorAction Stop
  $mongoLine = $envLines | Where-Object { $_ -match '^\s*MONGODB_URI\s*=' } | Select-Object -First 1
  if (-not $mongoLine -or ($mongoLine -replace '^\s*MONGODB_URI\s*=\s*', '').Trim() -eq '') {
    throw "MONGODB_URI is missing or empty in server/.env."
  }

  $nodeEnvLine = $envLines | Where-Object { $_ -match '^\s*NODE_ENV\s*=' } | Select-Object -First 1
  if ($nodeEnvLine) {
    $configuredEnv = ($nodeEnvLine -replace '^\s*NODE_ENV\s*=\s*', '').Trim()
    if ($configuredEnv -ne "development") {
      throw "Seeding is restricted to NODE_ENV=development (found: '$configuredEnv')."
    }
  }
  Write-Host "  OK: server/.env validated (credentials kept confidential)." -ForegroundColor Green

  # ------------------------------------------------------------
  # [3/6] Instructor Selection
  # ------------------------------------------------------------
  Write-Host "`n[3/6] Instructor selection..." -ForegroundColor Yellow

  $selectedEmail = $InstructorEmail.Trim()
  if ($selectedEmail) {
    Write-Host "  Using explicit instructor override: $selectedEmail" -ForegroundColor Cyan
  } else {
    Write-Host "  Using default preferred instructor: instructor.test@example.com" -ForegroundColor Cyan
  }

  # ------------------------------------------------------------
  # [4/6] Confirmation Before Database Writes
  # ------------------------------------------------------------
  Write-Host "`n[4/6] Confirmation before database writes..." -ForegroundColor Yellow
  Write-Host "  This will upsert 4 categories and insert up to 6 published courses (existing courses will be skipped)."

  if (-not $Confirm) {
    $answer = Read-Host "  Type YES to continue"
    if ($answer -ne "YES") {
      Write-Host "`nSeed cancelled by user. No database changes were made." -ForegroundColor Yellow
      exit 0
    }
  }

  # ------------------------------------------------------------
  # [5/6] Execute Node.js Seed Implementation
  # ------------------------------------------------------------
  Write-Host "`n[5/6] Executing server/scripts/seedCatalog.js..." -ForegroundColor Yellow

  $nodeArgs = @($seedScriptPath, "--confirm")
  if ($selectedEmail) {
    $nodeArgs += "--instructor-email=$selectedEmail"
  }

  $rawOutput = & node @nodeArgs
  if ($LASTEXITCODE -ne 0) {
    throw "Node.js seed script exited with code $LASTEXITCODE."
  }

  # ------------------------------------------------------------
  # [6/6] Final Summary
  # ------------------------------------------------------------
  Write-Host "`n[6/6] Seed Summary" -ForegroundColor Green
  $combinedOutput = ($rawOutput | ForEach-Object { "$_" }) -join "`n"
  $summaryMatch = [regex]::Match(
    $combinedOutput,
    '__SEED_SUMMARY_JSON_START__\s*([\s\S]*?)\s*__SEED_SUMMARY_JSON_END__'
  )
  if (-not $summaryMatch.Success -or [string]::IsNullOrWhiteSpace($summaryMatch.Groups[1].Value)) {
    throw "Missing structured seed summary output from server/scripts/seedCatalog.js."
  }

  try {
    $summary = $summaryMatch.Groups[1].Value | ConvertFrom-Json
  } catch {
    throw "Failed to parse seed summary JSON: $($_.Exception.Message)"
  }

  Write-Host "  Instructor:          $($summary.instructor.email)"
  Write-Host "  Categories ensured:  $($summary.categoriesEnsured.Count)"
  Write-Host "  Courses inserted:    $($summary.insertedCourses.Count)"
  Write-Host "  Courses skipped:     $($summary.skippedCourses.Count)"

  if ($summary.insertedCourses.Count -gt 0) {
    Write-Host "`n  Inserted courses:" -ForegroundColor Green
    foreach ($c in $summary.insertedCourses) {
      Write-Host "    + $($c.title) [$($c.slug)]"
    }
  }

  if ($summary.skippedCourses.Count -gt 0) {
    Write-Host "`n  Skipped existing courses:" -ForegroundColor DarkYellow
    foreach ($c in $summary.skippedCourses) {
      Write-Host "    - $($c.slug): $($c.reason)"
    }
  }

  Write-Host "`nCatalog seeding completed successfully." -ForegroundColor Green
  exit 0
} catch {
  Write-Host "`nERROR: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
