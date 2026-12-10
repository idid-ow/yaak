# Yaak 简体中文版

基于上游 [Yaak 2026.9.1](https://github.com/mountain-loop/yaak/releases/tag/v2026.9.1) 构建的社区版本。

首版覆盖设置、侧边栏和常用菜单、请求与响应界面、认证、环境管理以及导入导出。协议名、请求内容、环境变量和响应数据沿用原值。少数动态提示、系统菜单和第三方插件仍可能显示英文。

第 2 版补齐请求编辑、内置认证、编辑器查找替换、响应查看和筛选中的常用文案。第 2 版安装包文件名含 `r2`，应用版本继续对应上游 2026.9.1。

Windows x64 安装包使用独立的应用标识和数据目录，可以与官方版并行安装。若要迁移现有工作区，可在官方版导出，再在本版导入。导出前可按需勾选「包含私有环境」。

## 构建

到本仓库 [Actions](https://github.com/idid-ow/yaak/actions/workflows/windows-zh-cn.yml) 下载对应运行的制品。制品中包含 NSIS 安装包和 SHA-256 校验值。安装包使用社区构建，未使用上游的代码签名。

本地构建需要 Windows x64、Node.js 24.22.2 或更高的 24.x 版本、Rust、Visual Studio C++ 构建工具以及 protoc。在仓库根目录使用 PowerShell：

```powershell
npm ci
$env:SKIP_WASM_BUILD = '1'
$env:YAAK_TARGET_ARCH = 'x64'
npm run client:build -- --config crates-tauri/yaak-app-client/tauri.zh-cn.conf.json --bundles nsis --no-sign
```

简体中文译文集中在 `apps/yaak-client/locales/zh-cn.ts`。项目沿用上游 MIT 许可证。
