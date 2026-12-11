# PowerShell script to convert Overpass Turbo GeoJSON to streets.js
# Run: powershell -ExecutionPolicy Bypass -File scripts\convert.ps1

$ErrorActionPreference = "Stop"

$geojsonPath = "C:\Users\User\.gigacode-desktop\uploads\1795350216126-export.geojson"
$outputPath = "C:\Users\User\streets-quiz\src\data\streets.js"

$targetStreets = @(
    "Газовая улица",
    "Петрозаводская улица",
    "Кронверкский проспект",
    "улица Мира",
    "улица Академика Павлова"
)

$EPSILON = 0.00001

function Points-Match($a, $b) {
    return ([Math]::Abs($a[0] - $b[0]) -lt $EPSILON) -and ([Math]::Abs($a[1] - $b[1]) -lt $EPSILON)
}

# Read GeoJSON
$jsonRaw = Get-Content $geojsonPath -Raw
$data = $jsonRaw | ConvertFrom-Json
$features = $data.features

Write-Host "Total features: $($features.Count)"

# Group by name (only target streets)
$byName = @{}
foreach ($feat in $features) {
    $name = $feat.properties.name
    if ($null -eq $name) { continue }
    if ($targetStreets -notcontains $name) { continue }
    
    if (-not $byName.ContainsKey($name)) { $byName[$name] = @() }
    
    # GeoJSON: [lon, lat] -> Leaflet: [lat, lon]
    $coords = @()
    foreach ($coord in $feat.geometry.coordinates) {
        $coords += ,@($coord[1], $coord[0])
    }
    $byName[$name] += ,[@{ id = $feat.id; coords = $coords }]
}

# Remove exact duplicate geometries
function Remove-Duplicates($ways) {
    $unique = @()
    $seen = @{}
    foreach ($way in $ways) {
        $key = ($way.coords | ConvertTo-Json -Depth 10)
        if (-not $seen.ContainsKey($key)) {
            $seen[$key] = $true
            $unique += $way
        }
    }
    return $unique
}

# Connect two Ways
function Connect-Ways($a, $b) {
    $aEnd = $a.coords[$a.coords.Count - 1]
    $aStart = $a.coords[0]
    $bEnd = $b.coords[$b.coords.Count - 1]
    $bStart = $b.coords[0]
    
    if (Points-Match $aEnd $bStart) { return ($a.coords + $b.coords) }
    if (Points-Match $aEnd $bEnd) { return ($a.coords + ($b.coords | Sort-Object { $_[0] + $_[1] } | Select-Object -Last ($b.coords.Count))) }
    
    # Check reverse b
    $bRev = @()
    for ($i = $b.coords.Count - 1; $i -ge 0; $i--) { $bRev += $b.coords[$i] }
    if (Points-Match $aEnd $bRev[0]) { return ($a.coords + $bRev) }
    if (Points-Match $aEnd $bRev[$bRev.Count - 1]) { return ($a.coords + $bRev | Sort-Object { -($_[0] + $_[1]) } | Select-Object -Last ($a.coords.Count + $b.coords.Count)) }
    
    return $null
}

# Simpler chain algorithm
function Chain-Ways($ways) {
    if ($ways.Count -eq 0) { return @() }
    
    $remaining = $ways | ForEach-Object { @{ id = $_.id; coords = $_.coords } }
    $chains = @()
    
    while ($remaining.Count -gt 0) {
        $chain = @($remaining[0])
        $remaining = $remaining | Select-Object -Skip 1
        
        $progress = $true
        while ($progress) {
            $progress = $false
            for ($i = 0; $i -lt $chain.Count -and -not $progress; $i++) {
                for ($j = 0; $j -lt $remaining.Count -and -not $progress; $j++) {
                    $a = $chain[$i]
                    $b = $remaining[$j]
                    
                    $aEnd = $a.coords[$a.coords.Count - 1]
                    $aStart = $a.coords[0]
                    $bEnd = $b.coords[$b.coords.Count - 1]
                    $bStart = $b.coords[0]
                    
                    $merged = $null
                    
                    # a... -> b...
                    if (Points-Match $aEnd $bStart) {
                        $merged = $a.coords + $b.coords
                    }
                    # a... -> rev(b...)
                    elseif (Points-Match $aEnd $bEnd) {
                        $bRev = @()
                        for ($k = $b.coords.Count - 1; $k -ge 0; $k--) { $bRev += $b.coords[$k] }
                        $merged = $a.coords + $bRev
                    }
                    # rev(a...) -> b...
                    elseif (Points-Match $aStart $bEnd) {
                        $aRev = @()
                        for ($k = $a.coords.Count - 1; $k -ge 0; $k--) { $aRev += $a.coords[$k] }
                        $merged = $aRev + $b.coords
                    }
                    # rev(a...) -> rev(b...)
                    elseif (Points-Match $aStart $bStart) {
                        $aRev = @()
                        for ($k = $a.coords.Count - 1; $k -ge 0; $k--) { $aRev += $a.coords[$k] }
                        $bRev = @()
                        for ($k = $b.coords.Count - 1; $k -ge 0; $k--) { $bRev += $b.coords[$k] }
                        $merged = $aRev + $bRev
                    }
                    
                    if ($null -ne $merged) {
                        $chain[$i] = @{ id = $a.id; coords = $merged }
                        $remaining = @($remaining[0..($j-1)]) + @($remaining[($j+1)..($remaining.Count-1)])
                        $progress = $true
                    }
                }
            }
        }
        
        foreach ($c in $chain) { $chains += $c }
    }
    
    return $chains
}

# Build output
$streets = @()
foreach ($name in $targetStreets) {
    $ways = $byName[$name]
    Write-Host "`n=== $name ==="
    Write-Host "  Original Ways: $($ways.Count)"
    
    $ways = Remove-Duplicates $ways
    Write-Host "  After dedup: $($ways.Count)"
    
    $ways = @($ways | Where-Object { $_.coords.Count -ge 2 })
    Write-Host "  Valid (>=2 pts): $($ways.Count)"
    
    $chains = Chain-Ways $ways
    Write-Host "  Chains (fragments): $($chains.Count)"
    
    $fragments = @()
    foreach ($c in $chains) {
        $fragments += , $c.coords
    }
    $streets += @{ name = $name; coords = $fragments }
    
    for ($i = 0; $i -lt $fragments.Count; $i++) {
        Write-Host "    Fragment $(( $i + 1 )): $($fragments[$i].Count) points"
    }
}

# Format as JS code - build the JSON manually for proper formatting
$jsonStr = $streets | ConvertTo-Json -Depth 10
$jsonStr = $jsonStr -replace '`u000a', "`n"
$jsonStr = $jsonStr -replace '`u000d', ""

$header = @'
/**
 * Data for streets of Petrograd District, Saint Petersburg.
 * Coordinates: [latitude, longitude] - Leaflet format.
 * 
 * Source: Overpass Turbo, exported 20.11.2026.
 * Each street may contain multiple fragments (array of arrays)
 * if the street was split in the original data.
 */

export const streets = 
'@

$finalCode = $header + $jsonStr.Trim() + ";`n"

# Pretty print the JSON part
$prettyJson = $jsonStr | ConvertFrom-Json | ConvertTo-Json -Depth 10 -Compress
$prettyJson = $prettyJson -replace '\]','' -replace '\}',''

Write-Host "`nWriting: $outputPath"
Set-Content -Path $outputPath -Value $finalCode -Encoding UTF8

Write-Host "`n=== SUMMARY ==="
foreach ($s in $streets) {
    $total = ($s.coords | ForEach-Object { $_.Count }) | Measure-Object -Sum | Select-Object -ExpandProperty Sum
    Write-Host "  $($s.name): $($s.coords.Count) fragment(s), $total total points"
}

Write-Host "`nDone!"
