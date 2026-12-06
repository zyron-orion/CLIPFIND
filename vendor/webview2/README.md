# WebView2Loader.dll (redistributable)

`WebView2Loader.dll` is the official x64 loader shipped in Microsoft's
[`Microsoft.Web.WebView2`](https://www.nuget.org/packages/Microsoft.Web.WebView2)
NuGet package (version `1.0.2903.40`). It is redistributable under the WebView2
license terms.

## Why it is committed

* `tauri.conf.json` lists it as a bundle resource, so the NSIS installer always
  ships it next to `CLIPFIND.exe`.
* The MinGW (`x86_64-pc-windows-gnu`) build links the WebView2 loader
  dynamically and needs the DLL at runtime.
* MSVC builds link the loader statically and do not need it, but shipping it is
  harmless and keeps the two builds interchangeable.

## How to refresh it

1. Download `https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/<version>`
   (a `.nupkg` is a zip).
2. Extract `build/native/x64/WebView2Loader.dll`.
3. Replace this file and `src-tauri/WebView2Loader.dll`, then rebuild.

The runtime itself is installed by the app's installer when missing, and can be
updated from <https://developer.microsoft.com/microsoft-edge/webview2/>.
