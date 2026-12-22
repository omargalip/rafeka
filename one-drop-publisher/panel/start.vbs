Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
sh.Run "node panel\panel.js", 0, False
WScript.Sleep 1500
sh.Run "msedge --app=http://localhost:4717 --window-size=1150,920", 1, False
