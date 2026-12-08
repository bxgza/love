# 小莓 APK 打包进度记录

> 最后更新：2026-12-08

## 目标
在 `D:\love` 把「小莓」——一个连接电脑端 OpenCode Server 的可爱风手机 AI 聊天 App
（Expo + React Native + TypeScript + Expo Router + @opencode-ai/sdk）——打包成可安装的 Android APK。

## 已完成
- App 代码完整：首页 / 聊天 / 设置 / 服务器 四个页面 + 组件 + SDK 集成。
- 校验通过：`npx tsc --noEmit`、`npx expo lint`、`npx expo export --platform android` 均成功。
- `npx expo prebuild --platform android` 已生成 `android/` 原生工程。
- 注入了 `android/local.properties`：`sdk.dir=D:/Android/Sdk`

## 环境
- Windows 11，Node v24.9.0，JDK 17（`D:\JDK`）
- OpenCode 1.19.3
- Android SDK 安装于 `D:\Android\Sdk`，已装：
  - cmdline-tools/latest（注意：新 CLI 用 `/` 分隔包名，如 `platforms/android-37.0`）
  - platform-tools、platforms/android-37.0、build-tools/37.0.0
  - cmake/3.22.1、cmake/3.31.6、ndk/27.1.12297006
- Gradle 9.4.1：官方源被墙，已从腾讯镜像下载并解压到 `D:\gradle\gradle-9.4.1`
- Maven 镜像：`C:\Users\bxgz\.gradle\init.gradle`（阿里云 google/central/public/gradle-plugin）
- `D:\Android\Sdk\cmake\3.22.1\bin\ninja.exe` 已用 3.31.6 的 **ninja 1.12.1** 替换（原文件备份为 `ninja.exe.bak`）

## 构建命令
```
set ANDROID_HOME=D:\Android\Sdk
set ANDROID_SDK_ROOT=D:\Android\Sdk
set JAVA_HOME=D:\JDK
D:\gradle\gradle-9.4.1\bin\gradle.bat assembleRelease -PreactNativeArchitectures=arm64-v8a --console=plain
```
（在 `D:\love\android` 目录下执行）

## 当前卡点：Windows 长路径
报错：
```
ninja: error: mkdir(.../rngesturehandler_codegen_autolinked_build/.../rngesturehandler_codegen): No such file or directory
```
- 该路径长度 **274 > 260**（Windows MAX_PATH 限制）。
- 已确认：`\\?\` 扩展路径可以创建该目录；已**手动创建**该目录。
- 已确认：NDK clang 能往 285 字符长的路径写 .o 文件（通过 `\\?\` 访问可见）。
- ninja 1.12.1 仍会在此路径 mkdir 失败，但目录已存在时可能跳过。
- 注册表 `LongPathsEnabled=0`（开启需管理员权限，可作备选）。

## 下一步
1. 重新执行上面的 assembleRelease（目录已手动建好，观察是否继续往下走）。
2. 若其他 codegen 目录也报长路径，用同样 `\\?\` 方式预先创建。
3. 若仍不行：开启 Windows 长路径（管理员）或把项目移到更短路径 / 用 junction 缩短 node_modules。
4. 成功后 APK 预计在：
   `D:\love\android\app\build\outputs\apk\release\app-release.apk`

## 附：OpenCode 服务器（供 App 连接）
- 已后台启动：`opencode serve --hostname 0.0.0.0 --port 4096`（无密码）
- 电脑局域网 IP：`192.168.69.251`
- App 内填：地址 `192.168.69.251:4096`，用户名 `opencode`，密码留空
