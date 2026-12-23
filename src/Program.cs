using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
[assembly: AssemblyTitle("MobiNote WebView2")]
[assembly: AssemblyProduct("MobiNote")]
[assembly: AssemblyCompany("Troll_Kim")]
[assembly: AssemblyCopyright("Copyright (c) 2026 Troll_Kim")]
[assembly: AssemblyVersion("0.9.13.0")]
[assembly: AssemblyFileVersion("0.9.13.0")]
[assembly: AssemblyInformationalVersion("0.9.13")]
namespace MobiNote {
 internal static class Program {
  [STAThread] private static void Main() {
   string root=AppDomain.CurrentDomain.BaseDirectory,identity;
   using(var sha=SHA256.Create())identity=BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(root.ToUpperInvariant()))).Replace("-","");
   bool first;using(var mutex=new Mutex(true,"Local\\MobiNote-WebView2-"+identity,out first)){
    if(!first){MessageBox.Show("이 폴더의 모비노트가 이미 실행 중이에요.","모비노트");return;}
    try{
     PortablePaths.Prepare(root);
     string runtimeDirectory=Path.Combine(root,"app");
     var setup=new AppDomainSetup{
      ApplicationBase=root,
      PrivateBinPath="app",
      ConfigurationFile=Path.Combine(runtimeDirectory,"MobiNote.exe.config")
     };
     var domain=AppDomain.CreateDomain("MobiNote",null,setup);
     var startup=(AppStartup)domain.CreateInstanceFromAndUnwrap(typeof(Program).Assembly.Location,typeof(AppStartup).FullName);
     startup.Run(root,runtimeDirectory);
    }catch(Exception error){
     PortablePaths.LogError(root,error);
     MessageBox.Show("앱을 시작하지 못했어요.\n"+error.Message,"모비노트",MessageBoxButtons.OK,MessageBoxIcon.Error);
    }
   }
  }
 }

 public sealed class AppStartup : MarshalByRefObject {
  private const uint LoadWithAlteredSearchPath=0x00000008;
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
  private static extern IntPtr LoadLibraryEx(string file,IntPtr reserved,uint flags);

  public void Run(string root,string runtimeDirectory){
   string loader=Path.Combine(runtimeDirectory,"WebView2Loader.dll");
   if(LoadLibraryEx(loader,IntPtr.Zero,LoadWithAlteredSearchPath)==IntPtr.Zero)
    throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
   Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
   Application.ThreadException+=(sender,e)=>PortablePaths.LogError(root,e.Exception);
   Application.Run(new AppHost(root));
  }
 }

 internal static class PortablePaths {
  internal static string Data(string root){return Path.Combine(root,"data");}
  internal static string Logs(string root){return Path.Combine(root,"logs");}

  internal static void Prepare(string root){
   Directory.CreateDirectory(Data(root));
   Directory.CreateDirectory(Logs(root));
   MoveLegacyFile(root,Data(root),"settings.json");
   MoveLegacyFile(root,Data(root),"settings.json.before-import.json");
   foreach(string file in new[]{"errors.log","diagnostics.log","webview-preview.png","agent-preview.png"})
    MoveLegacyFile(root,Logs(root),file);
   foreach(string file in Directory.EnumerateFiles(root,"agent-trace-*.jsonl"))
    MoveLegacyFile(root,Logs(root),Path.GetFileName(file));
  }

  private static void MoveLegacyFile(string root,string destination,string name){
   string oldFile=Path.Combine(root,name),newFile=Path.Combine(destination,name);
   if(File.Exists(oldFile)&&!File.Exists(newFile))File.Move(oldFile,newFile);
  }

  internal static void LogError(string root,Exception error){
   try{
    Directory.CreateDirectory(Logs(root));
    File.AppendAllText(Path.Combine(Logs(root),"errors.log"),DateTime.UtcNow.ToString("o")+" "+error+Environment.NewLine);
   }catch(IOException){}catch(UnauthorizedAccessException){}
  }
 }
}
