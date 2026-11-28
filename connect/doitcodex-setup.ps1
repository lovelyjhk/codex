#requires -Version 5.1
<#
.SYNOPSIS
    Windows의 Codex에서 책 구매자용 doitcodex MCP를 등록합니다.
.EXAMPLE
    .\doitcodex-setup.ps1 -Plan -InstallVSCodeExtension -InstallCli -Remember
.EXAMPLE
    .\doitcodex-setup.ps1 -InstallVSCodeExtension -InstallCli -Remember
#>
[CmdletBinding()]
param(
    [switch] $InstallVSCodeExtension,
    [switch] $InstallCli,
    [switch] $Remember,
    [Alias('DryRun')]
    [switch] $Plan
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$serverName = 'doitcodex'
$serverUrl = 'https://doit-codex-reader-mcp.deareft14.chatgpt.site/reader-mcp'
$tokenName = 'DOIT_CODEX_MCP_TOKEN'
$extensionId = 'openai.chatgpt'

if ($Plan) {
    'doitcodex 설치 계획'
    if ($InstallCli) { 'Codex CLI가 없으면 npm으로 사용자 폴더에 @openai/codex 설치' }
    if ($InstallVSCodeExtension) { 'VS Code 확장이 없으면 공식 openai.chatgpt 설치' }
    "등록 확인 후 필요할 때만 실행: codex mcp add $serverName --url $serverUrl --bearer-token-env-var $tokenName"
    if ($Remember) { '구매자 토큰 저장 범위: Windows 사용자 환경 변수' }
    else { '구매자 토큰 저장 범위: 현재 PowerShell 프로세스' }
    return
}

if ($env:OS -ne 'Windows_NT') { throw 'Windows PowerShell에서 실행해 주세요.' }

function Find-SetupApplication {
    param([string[]] $Names)
    foreach ($applicationName in $Names) {
        $application = Get-Command -Name $applicationName -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($application) { return $application.Source }
    }
    return $null
}

function Read-SetupCodexJson {
    param([string] $Application, [string[]] $CommandArguments)
    $output = & $Application @CommandArguments 2>$null
    if ($LASTEXITCODE -ne 0) { throw 'Codex MCP 설정을 확인할 수 없습니다. 최신 Codex CLI를 사용해 주세요.' }
    try {
        ConvertFrom-Json -InputObject ($output -join "`n") -ErrorAction Stop
    } catch {
        throw 'Codex MCP 설정을 읽을 수 없습니다. Codex CLI와 사용자 설정을 확인해 주세요.'
    }
}

function Test-SetupEmptyMap {
    param($Map)
    return ($null -eq $Map -or ($Map -is [pscustomobject] -and @($Map.PSObject.Properties).Count -eq 0))
}

function Test-SetupMcpEntry {
    param($Entry)
    $transport = $Entry.transport
    return (
        $Entry.name -ceq $serverName -and $Entry.enabled -eq $true -and
        $transport.type -ceq 'streamable_http' -and $transport.url -ceq $serverUrl -and
        $transport.bearer_token_env_var -ceq $tokenName -and
        (Test-SetupEmptyMap $transport.http_headers) -and
        (Test-SetupEmptyMap $transport.env_http_headers) -and
        -not $transport.http_headers_helper -and -not $transport.oauth_client_id -and -not $transport.oauth_resource -and
        (-not $transport.auth -or $transport.auth -ceq 'oauth') -and
        $null -eq $Entry.enabled_tools -and $null -eq $Entry.disabled_tools
    )
}

$npmPrefix = Join-Path ([Environment]::GetFolderPath('ApplicationData')) 'npm'
$cli = Find-SetupApplication @('codex.exe', 'codex.cmd', (Join-Path $npmPrefix 'codex.cmd'))
$code = $null
if ($InstallVSCodeExtension) {
    $codeBin = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Programs\Microsoft VS Code\bin\code.cmd'
    $code = Find-SetupApplication @('code.cmd', $codeBin)
    if (-not $code) {
        throw 'VS Code를 먼저 설치하고 PowerShell을 다시 여세요. https://code.visualstudio.com/Download'
    }
}
if (-not $cli -and -not $InstallCli) {
    throw 'Codex CLI가 필요합니다. Node.js와 npm이 설치된 Windows에서 -InstallCli를 붙여 다시 실행하세요.'
}

# 설치 도구와 설정 확인 단계에 기존 책 토큰을 전달하지 않습니다.
$previousProcessToken = [Environment]::GetEnvironmentVariable($tokenName, 'Process')
$token = $null
$secureToken = $null
$pointer = [IntPtr]::Zero
$registered = $false
Push-Location -LiteralPath ([Environment]::GetFolderPath('LocalApplicationData'))
try {
    [Environment]::SetEnvironmentVariable($tokenName, $null, 'Process')
    if (-not $cli) {
        $npm = Find-SetupApplication @('npm.cmd')
        if (-not $npm) { throw 'Node.js와 npm을 설치하고 PowerShell을 다시 여세요. https://nodejs.org/' }
        & $npm install --global --prefix $npmPrefix '@openai/codex' *> $null
        if ($LASTEXITCODE -ne 0) { throw 'Codex CLI를 설치하지 못했습니다. npm과 네트워크 연결을 확인해 주세요.' }
        $cli = Find-SetupApplication @((Join-Path $npmPrefix 'codex.cmd'))
        if (-not $cli) { throw '설치된 Codex CLI를 열 수 없습니다. PowerShell을 다시 열어 확인해 주세요.' }
    }

    $entries = Read-SetupCodexJson $cli @('mcp', 'list', '--json')
    $existing = @($entries | Where-Object { $_.name -ieq $serverName })
    if ($existing.Count -gt 0) {
        $entry = Read-SetupCodexJson $cli @('mcp', 'get', $existing[0].name, '--json')
        if ($existing.Count -ne 1 -or -not (Test-SetupMcpEntry $entry)) {
            throw 'doitcodex 이름에 다른 설정이 있습니다. codex mcp get doitcodex로 확인한 다음 기존 설정을 정리하고 다시 실행하세요.'
        }
        $registered = $true
    }

    if ($InstallVSCodeExtension) {
        $installedExtensions = & $code --list-extensions 2>$null
        if ($LASTEXITCODE -ne 0) { throw 'VS Code 확장 목록을 읽지 못했습니다.' }
        if ($installedExtensions -inotcontains $extensionId) {
            & $code --install-extension $extensionId *> $null
            if ($LASTEXITCODE -ne 0) { throw '공식 Codex 확장을 설치하지 못했습니다. VS Code 확장에서 OpenAI Codex를 검색하세요.' }
        }
    }

    if ($Remember) { Write-Host '토큰은 이 Windows 사용자 계정의 환경 변수에 평문으로 저장됩니다.' }
    $secureToken = Read-Host '구매자 인증 화면에서 받은 rd_ 토큰을 붙여 넣으세요' -AsSecureString
    if ($null -eq $secureToken -or $secureToken.Length -eq 0) { throw '구매자 토큰 입력이 취소됐습니다.' }
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
    $token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer).Trim()
    if ($token -cnotmatch '^rd_[A-Za-z0-9_-]{32}$') { throw '구매자 인증 화면의 rd_ 연결 토큰을 확인하세요.' }

    if (-not $registered) {
        & $cli mcp add $serverName --url $serverUrl --bearer-token-env-var $tokenName *> $null
        if ($LASTEXITCODE -ne 0) { throw 'doitcodex 등록을 완료하지 못했습니다. Codex CLI 버전과 사용자 설정을 확인하세요.' }
        $entry = Read-SetupCodexJson $cli @('mcp', 'get', $serverName, '--json')
        if (-not (Test-SetupMcpEntry $entry)) { throw '저장된 doitcodex 설정을 확인할 수 없습니다. codex mcp get doitcodex를 실행해 보세요.' }
    }
    if ($Remember) { [Environment]::SetEnvironmentVariable($tokenName, $token, 'User') }
    [Environment]::SetEnvironmentVariable($tokenName, $token, 'Process')
    $previousProcessToken = $token
    if ((Split-Path -Parent $cli) -ieq $npmPrefix -and ($env:Path -split ';') -inotcontains $npmPrefix) {
        $env:Path = "$npmPrefix;$env:Path"
    }
    Write-Host 'doitcodex 설정이 준비됐습니다. 이 PowerShell에서 codex를 열고 /mcp를 확인하세요.'
    if ($Remember) { Write-Host 'VS Code를 사용한다면 모든 창을 닫았다가 다시 열어 주세요.' }
    else { Write-Host '이 토큰은 현재 PowerShell에 적용됩니다. VS Code에 계속 사용하려면 -Remember로 실행하세요.' }
} finally {
    [Environment]::SetEnvironmentVariable($tokenName, $previousProcessToken, 'Process')
    if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
    if ($null -ne $secureToken) { $secureToken.Dispose() }
    $previousProcessToken = $null
    $token = $null
    Pop-Location
}
