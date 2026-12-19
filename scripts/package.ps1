# Run from a reviewed Git checkout. Only staged content enters the ZIP.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path -Parent $PSScriptRoot
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("Nexora-release-" + [guid]::NewGuid().ToString("N"))
$assets = Join-Path $root 'publish'
$source = Join-Path $work 'source'
$output = Join-Path $work 'output'
$zip = Join-Path $work 'Nexora-source.zip'
$exe = Join-Path $work 'Nexora.exe'
Push-Location -LiteralPath $root
try {
    git diff --quiet
    if ($LASTEXITCODE -ne 0) { throw 'Review unstaged changes first.' }
    $tree = git write-tree
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read the Git index.' }
    $files = @(git ls-tree -r --name-only $tree)
    if ($LASTEXITCODE -ne 0 -or $files -notcontains 'Nexora.csproj') { throw 'Project is missing from the index.' }
    $unexpected = @($files | Where-Object {
        $_ -notmatch '^(\.gitignore|\.gitattributes|LICENSE|global\.json|packages\.lock\.json|Nexora\.csproj|[\w-]+\.(cs|md)|docs/[\w-]+\.md|docs/images/[\w-]+\.jpg|licenses/[\w-]+\.txt|scripts/[\w-]+\.ps1|ui/[\w-]+\.(css|js|html|jpg|ico|ttf|txt)|filters/(build\.cjs|easylist\.txt|ruadlist\.txt|hide\.css|NOTICE\.md|rules\.gz|summary\.json))$'
    })
    if ($unexpected.Count) { throw ("Review unexpected files: " + ($unexpected -join ', ')) }
    [void](New-Item -ItemType Directory -Path $work)
    git archive --format=zip --prefix=Nexora/ "--output=$zip" $tree
    if ($LASTEXITCODE -ne 0) { throw 'Archive failed.' }
    Expand-Archive -LiteralPath $zip -DestinationPath $source
    Push-Location -LiteralPath (Join-Path $source 'Nexora')
    try {
        dotnet restore Nexora.csproj -r win-x64 --locked-mode
        if ($LASTEXITCODE -ne 0) { throw 'Restore failed.' }
        dotnet publish Nexora.csproj -c Release -r win-x64 --self-contained true --no-restore -warnaserror -o $output
        if ($LASTEXITCODE -ne 0) { throw 'Publish failed.' }
        $binaries = @(Get-ChildItem -LiteralPath $output -Filter '*.exe' -File)
        if ($binaries.Count -ne 1) { throw 'Expected one executable.' }
        Copy-Item -LiteralPath $binaries[0].FullName -Destination $exe
    } finally { Pop-Location }

    $sums = foreach ($asset in @($exe, $zip)) {
        $hash = (Get-FileHash -LiteralPath $asset -Algorithm SHA256).Hash.ToLowerInvariant()
        $hash + '  ' + [IO.Path]::GetFileName($asset)
    }
    $manifest = Join-Path $work 'SHA256SUMS.txt'
    Set-Content -LiteralPath $manifest -Value $sums -Encoding Ascii
    [void](New-Item -ItemType Directory -Path $assets -Force)
    Copy-Item -LiteralPath $exe,$zip,$manifest -Destination $assets -Force
    Write-Output "Git tree $tree"
    Write-Output "Release files in $assets"
    Write-Output "Temporary build in $work"
    Write-Output $sums
} finally { Pop-Location }
