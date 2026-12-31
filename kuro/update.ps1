$ErrorActionPreference = 'Stop'
function Invoke-CheckedCommand($Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program $Arguments failed ($LASTEXITCODE)" }
}

Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    if ((git branch --show-current) -ne 'kuro' -or (git status --porcelain)) {
        throw 'Switch to kuro and commit or stash local changes before updating.'
    }
    $source = 'https://github.com/fansanqiu/eagle-video-downloader.git'
    if ((git remote) -notcontains 'upstream') {
        Invoke-CheckedCommand git @('remote','add','upstream',$source)
    }
    if ((git remote get-url upstream) -ne $source) { throw 'Unexpected upstream URL' }
    Invoke-CheckedCommand git @('fetch','upstream','refs/heads/master:refs/remotes/upstream/master')
    Invoke-CheckedCommand git @('merge','--no-edit','upstream/master')
    Invoke-CheckedCommand npm.cmd @('ci','--no-audit','--no-fund')
    Invoke-CheckedCommand npm.cmd @('test')
    Invoke-CheckedCommand node @('kuro/build.cjs')
} finally {
    Pop-Location
}
