# DeepSeek Guide 插件商店 (`dsh-store-plugin`)

面向 **DeepSeek Harness (DSH)** 的原生可视化插件商店与管理器，由 [DeepSeek Guide](https://deepseek.guide/) 驱动。

## 快速安装

### 方式一：DSH 界面可视化添加（推荐）
在 DSH 左侧点击 **「插件」→「+ 添加插件」**，粘贴：
- npm 发布后直接填：`dsh-store-plugin`
- 或粘贴预构建 `.tgz` 地址：`https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz`

### 方式二：CLI 安装

```bash
# 从 npm 安装（发布后可用）
dsh plugin --profile web add dsh-store-plugin

# 从 GitHub Release 预构建包安装（当前立即可用，124 KB）
dsh plugin --profile web add https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz
```

安装完成后重启一次 `dsh web`，左侧主导航栏「插件」下方即会出现 **「插件商店」** 图标。

## 核心能力
- 实时浏览 **15,700+** DeepSeek Harness 社区插件（支持分类、Stars/下载量排序、收藏、仅 npm 筛选）
- **AI 语义搜索**、**AI 猜你喜欢** 与对话 **`/find-plugin`** 斜杠指令（直接复用 DSH 宿主默认模型，免额外 Key）
- **主题标签页**：接入 `ctx.theme` 免重启互斥切换系统及社区主题
- **装前权限与风险静态扫描**：安装前检测文件读写、网络请求、命令执行与 npm 构建脚本
- **网页端一键唤起安装**：在 [deepseek.guide](https://deepseek.guide/) 任意插件页点击「在本地 DSH 中安装」直达确认框
- **备份恢复与云同步**：支持清单校验回滚、WebDAV / GitHub Private Gist 同步、安全重启与诊断导出

## License
MIT
