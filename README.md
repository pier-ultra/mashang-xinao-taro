# 马上小信奥 · C++ 试跑器（Taro 跨端版）

一个**纯前端**的 C++ 解释器练习环境，基于 Taro 打包为**微信小程序**（同构代码亦可构建 H5）。打开即写、点「运行」、几秒出结果——不需要装任何编译器，代码也不会离开你的设备。

面向信息学奥赛（信奥）入门学习：变量、运算、判断、循环、函数、数组排序都可以直接跑；常见报错配有中文提示，新手不容易被劝退。

## 功能特性

- **内置示例下拉选择**：6 个由易到难的示例（Hello World、买铅笔找零、分糖果、存钱买玩具、九九乘法表、鸡兔同笼），每个带一句话说明，点击即载入
- **运行 + 单步调试**：支持断点、逐步执行、变量实时查看
- **报错中文提示**：漏分号、`cout` 拼错、缺 `#include`、死循环等常见错误，在原始报错之外追加一句人话提示
- **新手引导**：首次打开的欢迎弹层（三步跑起来）+ 页面底部可折叠的「使用须知」
- **纯前端运行**：C++ 由内嵌的 JSCPP 引擎在本地解释执行，无后端、无网络上传

### 能跑什么，不能跑什么

✅ 变量与运算、`if/else`、`while/for`、函数、数组、排序、`cin/cout`

❌ `string` 类型、类与对象、复杂模板、文件 IO（推荐这些需求使用「小熊猫 C++」等本地 IDE）

## 技术栈

- **Taro 4 + React**：一套代码构建微信小程序 / H5
- **JSCPP 引擎**（`engine/` 目录内嵌 fork，基于 [JSCPP 2.0.9](https://github.com/felixhao28/JSCPP) 修改，MIT）：
  - 解析器由 PEG.js 0.9 生成（`npm run regen:parser`），语法文件在 `engine/pegjs/`
  - 转义处理去除了 `eval` 依赖，兼容小程序环境
  - 修复了字符串字面量内 `\n` 转义不被上游支持的问题

## 快速开始

环境要求：Node.js ≥ 16，微信开发者工具（构建小程序时）。

```bash
# 1. 安装依赖
npm install

# 2. 构建引擎（tsc 编译 engine/ -> engine/lib/）
npm run build:engine

# 3. 开发模式（微信小程序，监听文件变化）
npm run dev:weapp

# 4. 用微信开发者工具「导入项目」，选择本仓库根目录即可预览
#    （project.config.json 中的 appid 请替换为你自己的）

# 发布构建
npm run build:weapp
```

> 注意：`build:weapp` 与 `build:h5` 共用 `dist/` 输出目录，切换平台构建后，另一端需要重新构建。

其他脚本：

| 命令 | 作用 |
| --- | --- |
| `npm run regen:parser` | 修改 `engine/pegjs/*.pegjs` 后重新生成解析器 |
| `npm run test:engine` | 运行引擎测试（mocha） |

## 目录结构

```
engine/            JSCPP 引擎（TypeScript fork）
  pegjs/           PEG.js 语法：ast.pegjs / prepast.pegjs
  src/             引擎源码（ast.js、prepast.js 为生成产物，不入库）
  lib/             tsc 编译输出（不入库）
src/
  examples.ts      内置示例（名称 / 说明 / 预填输入 / 代码）
  pages/index/     主页面：示例下拉、代码编辑器、运行 / 调试、使用须知
config/            Taro 构建配置
```

## 致谢与许可

- 引擎基于 [JSCPP](https://github.com/felixhao28/JSCPP)（MIT，Copyright (c) 2015 Felix Hao）修改而来，完整协议见 [LICENSE](LICENSE)
- 本项目其余部分以 [MIT 协议](LICENSE)开源

---

学习资料与更多练习：微信公众号「**马上信奥**」。
