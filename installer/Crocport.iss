; Crocport installer — dark artwork, per-user or all-users, replaces the old Python CrocDrop cleanly.
#define MyAppName "Crocport"
#define MyAppVersion "2.0.0"
#define MyAppPublisher "B1progame"
#define MyAppURL "https://github.com/B1progame/crocport"
#define MyAppExeName "crocport.exe"
#ifndef SourceExe
  #define SourceExe "..\target\release\crocport.exe"
#endif
#define OldAppId "{B860A8B0-37A5-4E9E-BEB6-2D73D86D6D24}_is1"

[Setup]
AppId={{7C1F0E52-4B6A-4D1B-9C57-C20C70727401}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}/issues
AppUpdatesURL={#MyAppURL}/releases
VersionInfoVersion={#MyAppVersion}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
LicenseFile=..\LICENSE
SetupIconFile=..\icons\icon.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName}
OutputDir=..\installer_output
OutputBaseFilename=Crocport-Setup-{#MyAppVersion}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
WizardImageFile=wizard_164.bmp,wizard_246.bmp,wizard_328.bmp
WizardSmallImageFile=small_55.bmp,small_83.bmp,small_110.bmp
WizardImageAlphaFormat=defined
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
RestartApplications=no
ShowLanguageDialog=no
DisableWelcomePage=no
SetupMutex=CrocportSetupMutex

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Messages]
WelcomeLabel1=Welcome to Crocport
WelcomeLabel2=Fast, private file transfer with a beautiful desktop app.%n%nCrocport is lightweight, runs natively and keeps your profiles and history on your own PC. This will install Crocport {#MyAppVersion}.
FinishedHeadingLabel=You are all set
FinishedLabel=Crocport is installed. Drop a file into the window to get your first transfer code.

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut"; GroupDescription: "Shortcuts:"; Flags: unchecked

[Files]
Source: "{#SourceExe}"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Launch {#MyAppName}"; Flags: nowait postinstall skipifsilent


[UninstallDelete]
Type: filesandordirs; Name: "{localappdata}\Crocport"

[Code]
function WebView2Present(): Boolean;
var v: String;
begin
  Result := RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', v)
         or RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', v)
         or RegQueryStringValue(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', v);
  if Result then Result := (v <> '') and (v <> '0.0.0.0');
end;

function InitializeSetup(): Boolean;
var code: Integer;
begin
  Result := True;
  if not WebView2Present() then
    if MsgBox('Crocport needs the Microsoft Edge WebView2 runtime, which was not found on this PC.' + #13#10 + #13#10 +
              'It is built into Windows 11 and free to install. Open the download page now?', mbConfirmation, MB_YESNO) = IDYES then
    begin
      ShellExec('open', 'https://developer.microsoft.com/microsoft-edge/webview2/', '', '', SW_SHOWNORMAL, ewNoWait, code);
    end;
end;

function OldUninstallString(): String;
var s: String;
begin
  s := '';
  if not RegQueryStringValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{#OldAppId}', 'UninstallString', s) then
    RegQueryStringValue(HKLM, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{#OldAppId}', 'UninstallString', s);
  Result := RemoveQuotes(s);
end;

procedure RemoveOldFolder(dir: String);
var code: Integer;
begin
  if not FileExists(dir + '\CrocDrop.exe') then Exit;
  DelTree(dir, True, True, True);
  if FileExists(dir + '\CrocDrop.exe') then
    ShellExec('runas', ExpandConstant('{cmd}'), '/c rmdir /s /q "' + dir + '"', '', SW_HIDE, ewWaitUntilTerminated, code);
end;

procedure RemoveOldCrocDrop();
var u: String; code: Integer;
begin
  u := OldUninstallString();
  if u <> '' then
    ShellExec('runas', u, '/VERYSILENT /NORESTART', '', SW_HIDE, ewWaitUntilTerminated, code);
  { The old app may be a plain copy with no uninstaller, so remove known folders too. }
  RemoveOldFolder(ExpandConstant('{commonpf}\CrocDrop'));
  RemoveOldFolder(ExpandConstant('{commonpf32}\CrocDrop'));
  RemoveOldFolder(ExpandConstant('{localappdata}\Programs\CrocDrop'));
end;

function OldAppPresent(): Boolean;
begin
  Result := (OldUninstallString() <> '')
    or FileExists(ExpandConstant('{commonpf}\CrocDrop\CrocDrop.exe'))
    or FileExists(ExpandConstant('{commonpf32}\CrocDrop\CrocDrop.exe'))
    or FileExists(ExpandConstant('{localappdata}\Programs\CrocDrop\CrocDrop.exe'));
end;

procedure CurStepChanged(CurStep: TSetupStep);
var code: Integer;
begin
  if CurStep = ssPostInstall then
  begin
    if WizardSilent then
    begin
      { Started by the old CrocDrop updater: replace it, then open Crocport. }
      RemoveOldCrocDrop();
      Exec(ExpandConstant('{app}\{#MyAppExeName}'), '', ExpandConstant('{app}'), SW_SHOWNORMAL, ewNoWait, code);
    end
    else if OldAppPresent() then
      if MsgBox('The old Python-based CrocDrop is still installed. Crocport replaces it.' + #13#10 + #13#10 +
                'Remove CrocDrop now? Your profiles and history are kept and can be imported from Crocport > Profile.', mbConfirmation, MB_YESNO) = IDYES then
        RemoveOldCrocDrop();
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usPostUninstall then
    if not UninstallSilent then
      if MsgBox('Also delete your Crocport profiles, history and settings?', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
        DelTree(ExpandConstant('{userappdata}\Crocport'), True, True, True);
end;

