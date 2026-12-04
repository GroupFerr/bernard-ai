param(
 [Parameter(Mandatory)][ValidateSet('Initialize','SecureInitialize','Start','Account','Stop')][string]$Action,
 [string]$Login,[ValidateSet('fundador','analista','revisor')][string]$Role='fundador'
)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$bin=Join-Path (Get-Location) '.local/pg17/pgsql/bin'
$data=Join-Path (Get-Location) '.local/institution'
$dataDirectory=Join-Path (Get-Location) '.local/institution-keys'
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
  $key=Join-Path $dataDirectory "$user.dpapi"
 if(Test-Path -LiteralPath $key){
   $secret=(Get-Content -LiteralPath $key -Raw).Trim() | ConvertTo-SecureString
 }else{
   $secret=Read-Host "Senha PostgreSQL de $user" -AsSecureString
 }
 $env:PGPASSWORD=[Net.NetworkCredential]::new('', $secret).Password
}
function StartDb {
 & "$bin/pg_ctl.exe" status -D $data *> $null
 if($LASTEXITCODE -ne 0){Run "$bin/pg_ctl.exe" @('start','-w','-D',$data,'-l',"$data/server.log",'-o','-h 127.0.0.1 -p 55438')}
}
try {
 if($Action -eq 'Stop'){Run "$bin/pg_ctl.exe" @('stop','-w','-m','fast','-D',$data); return}
 if($Action -eq 'SecureInitialize'){
  if(Test-Path $data){throw 'Configuracao existente. Preserve os arquivos e consulte o guia.'}
  if(!(Test-Path $dataDirectory)){$null=New-Item -ItemType Directory -Path $dataDirectory}
  foreach($user in 'bai_owner','bai_app'){
   if(Test-Path (Join-Path $dataDirectory "$user.dpapi")){continue}
   $bytes=New-Object byte[] 32
   $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
   try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
   $secure=ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
   $secure | ConvertFrom-SecureString | Set-Content -LiteralPath (Join-Path $dataDirectory "$user.dpapi")
  }
  DbPassword 'bai_owner'
  $tempKey=Join-Path $dataDirectory ([guid]::NewGuid().ToString()+'.tmp')
  $null=New-Item -ItemType File -Path $tempKey
  try {
   $acl=Get-Acl $tempKey
   $acl.SetAccessRuleProtection($true,$false)
   $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.WindowsIdentity]::GetCurrent().User,'FullControl','Allow'))
   Set-Acl -LiteralPath $tempKey -AclObject $acl
   [IO.File]::WriteAllText($tempKey,$env:PGPASSWORD)
   Run "$bin/initdb.exe" @('-D',$data,'-U','bai_owner',"--pwfile=$tempKey",'--auth=scram-sha-256','--encoding=UTF8','--locale=C')
  } finally {Remove-Item -LiteralPath $tempKey}
  StartDb
  Run "$bin/createdb.exe" @('bernardoai')
  $env:BAI_NEW_PG_PASS=[Net.NetworkCredential]::new('',((Get-Content (Join-Path $dataDirectory 'bai_app.dpapi') -Raw).Trim() | ConvertTo-SecureString)).Password
  try {Run 'node' @('scripts/create-runtime-role.mjs')} finally {Remove-Item Env:BAI_NEW_PG_PASS}
  Run 'node' @('scripts/migrate.mjs')
  Run "$bin/psql.exe" @('-X','-v','ON_ERROR_STOP=1','-f','db/runtime-grants.sql')
  return
 }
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
  Run 'node' @('node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3100')
 }
}finally{Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue}
