# يعبّي نافذة "فتح ملف" تبع ويندوز (اللي بيفتحها كروم) بمسار الملف وبيضغط فتح.
param([Parameter(Mandatory=$true)][string]$Path, [int]$TimeoutSec = 25)
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public class FD {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr c, string cls, string t);
  [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr h, int id);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, string l);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  public static IntPtr Find() {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => {
      var sb = new StringBuilder(64); GetClassName(h, sb, 64);
      if (sb.ToString() == "#32770" && IsWindowVisible(h)) {
        uint pid; GetWindowThreadProcessId(h, out pid);
        try { var n = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName.ToLower(); if (n == "chrome") { found = h; return false; } } catch {}
      }
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@
if (-not (Test-Path -LiteralPath $Path)) { Write-Output "NO_FILE"; exit 2 }
$deadline = (Get-Date).AddSeconds($TimeoutSec); $h = [IntPtr]::Zero
while ((Get-Date) -lt $deadline) { $h = [FD]::Find(); if ($h -ne [IntPtr]::Zero) { break }; Start-Sleep -Milliseconds 400 }
if ($h -eq [IntPtr]::Zero) { Write-Output "NO_DIALOG"; exit 1 }
Start-Sleep -Milliseconds 700
[FD]::SetForegroundWindow($h) | Out-Null
$cbx = [FD]::FindWindowEx($h, [IntPtr]::Zero, "ComboBoxEx32", $null)
$cb  = [FD]::FindWindowEx($cbx, [IntPtr]::Zero, "ComboBox", $null)
$ed  = [FD]::FindWindowEx($cb, [IntPtr]::Zero, "Edit", $null)
if ($ed -eq [IntPtr]::Zero) { Write-Output "NO_EDIT"; exit 3 }
[FD]::SendMessage($ed, 0x000C, [IntPtr]::Zero, $Path) | Out-Null   # WM_SETTEXT
Start-Sleep -Milliseconds 400
$ok = [FD]::GetDlgItem($h, 1)                                       # IDOK = فتح
[FD]::SendMessage($ok, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null  # BM_CLICK
Start-Sleep -Milliseconds 800
if ([FD]::Find() -eq [IntPtr]::Zero) { Write-Output "OK"; exit 0 } else { Write-Output "STILL_OPEN"; exit 4 }
