param(
 [Parameter(Mandatory)][ValidateSet('Initialize','Start','Account','Stop')][string]$Action,
 [string]$Login,[ValidateSet('fundador','analista','revisor')][string]$Role='fundador'
)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$bin=Join-Path (Get-Location) '.local/pg17/pgsql/bin'
$data=Join-Path (Get-Location) '.local/institution'
$env:PGHOST='127.0.0.1'
$env:PGPORT='55438'
$env:PGDATABASE='bernardoai'
$env:NEXT_TELEMETRY_DISABLED='1'
function Run($exe,[string[]]$argv) {
 & $exe @argv
 if($LASTEXITCODE -ne 0){throw "Falha em $exe. Consulte o erro local antes de retomar."}
}
function DbPassword($user) {
 $env:PGUSER=$user
 $secret=Read-Host "Senha PostgreSQL de $user" -AsSecureString
 $env:PGPASSWORD=[Net.NetworkCredential]::new('', $secret).Password
}
function StartDb {
 & "$bin/pg_ctl.exe" status -D $data *> $null
 if($LASTEXITCODE -ne 0){Run "$bin/pg_ctl.exe" @('start','-w','-D',$data,'-l',"$data/server.log",'-o','-h 127.0.0.1 -p 55438')}
}
try {
 if($Action -eq 'Stop'){Run "$bin/pg_ctl.exe" @('stop','-w','-m','fast','-D',$data); return}
 if($Action -eq 'Initialize'){
  if(Test-Path $data){throw 'O diretório institucional já existe. Preserve-o e consulte o procedimento de retomada.'}
  Run "$bin/initdb.exe" @('-D',$data,'-U','bai_owner','-W','--auth=scram-sha-256','--encoding=UTF8','--locale=C')
  StartDb
  DbPassword 'bai_owner'
  Run "$bin/createdb.exe" @('bernardoai')
  Run "$bin/createuser.exe" @('-P','--no-superuser','--no-createdb','--no-createrole','bai_app')
  Run 'node' @('scripts/migrate.mjs')
  Run "$bin/psql.exe" @('-X','-v','ON_ERROR_STOP=1','-f','db/runtime-grants.sql')
  return
 }
 StartDb
 if($Action -eq 'Account'){
  if(!$Login){throw 'Informe -Login e -Role.'}
  DbPassword 'bai_owner'
  Run 'node' @('scripts/account.mjs',$Login,$Role)
 }else{
  DbPassword 'bai_app'
  Run 'node' @('node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3000')
 }
}finally{Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue}
