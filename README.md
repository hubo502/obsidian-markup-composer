# Obsidian Payload Helper

这是一个用于连接 Obsidian 与 Payload CMS 3.x+ 的双向同步插件。它支持 Markdown 文章的双向同步、图片资源的自动处理以及多站点管理。

## 核心功能

- **双向同步**：
  - **Push**: 将本地 Markdown 文章推送到 Payload CMS，自动处理图片上传和链接转换。
  - **Pull**: 从 Payload CMS 拉取文章更新，自动下载图片并还原 Markdown 链接格式。
- **多媒体管理**：
  - 自动识别文章中的 `![[image.png]]` 引用。
  - 基于 SHA-256 Hash 实现增量上传/下载，避免重复传输。
  - 按站点隔离存储资源文件（如 `80_Assets/SiteName/`）。
- **链接转换**：
  - Obsidian WikiLink `[[slug]]` <-> Payload Internal Link `[Title](/articles/id)` 自动互转。
- **多站点支持**：可配置多个 Payload CMS 实例（开发环境、生产环境等）。

## 配置指南

1.  **安装插件**：启用插件后，进入设置页面。
2.  **添加 App**：
    - 点击 "Add App"。
    - **App Name**: 给站点起个名字（如 `My Blog`）。
    - **API Key**: Payload CMS 提供的 API Key (需要启用 API Key Auth)。
    - **URL**: Payload CMS 的根地址（如 `http://localhost:3000`）。
    - **Local Path**: 文章 Pull 下来后的默认存放目录（如 `40_Output/MyBlog`）。
3.  **连接测试**：
    - 点击 "Test" 按钮。插件会尝试连接 Payload 并获取 Collections 列表。
    - 成功后，在 **Media Collection** 和 **Articles Collection** 下拉框中选择对应的集合（通常是 `media` 和 `articles`）。

## 使用指南

### 1. 推送文章 (Push)

- 打开一篇 Markdown 文章。
- **前置要求**：文章头部必须包含 `frontmatter`，且必须有 `slug` 字段。
  ```yaml
  ---
  slug: my-awesome-post
  title: 我的文章标题
  ---
  ```
- **操作**：
  - 打开命令面板 (`Ctrl/Cmd + P`)。
  - 搜索并运行 `Push current file to Payload`。
  - 选择目标 App。
- **效果**：
  - 插件会扫描文中的图片，上传未同步的图片。
  - 将 Markdown 内容转换为 Payload 兼容格式并上传。
  - 上传成功后，会自动在 frontmatter 中回写 `payload_id` 和 `last_synced` 时间。

### 2. 拉取文章 (Pull)

#### 单文件拉取

- 打开本地已有的文章（需包含 `slug`）。
- **操作**：
  - 打开命令面板。
  - 搜索并运行 `Pull current file from Payload`。
  - 选择目标 App。
- **效果**：
  - 插件根据 `slug` 从服务器获取最新内容。
  - 自动下载缺失的图片到 `80_Assets/{AppName}/` 目录。
  - 更新本地文件内容。

#### 批量拉取 (全量)

- 进入插件设置页面。
- 在对应 App 的配置卡片中，点击 **Sync** 按钮。
- 插件将获取服务器上的前 100 篇文章（目前限制），并根据 `slug` 匹配本地文件进行更新或创建新文件。

### 3. 测试与调试

- 插件内置了集成测试命令。
- 在命令面板运行 `Run Payload Sync Tests`。
- 查看开发者工具控制台 (Console) 获取详细的测试报告。

## 开发说明

- **技术栈**：TypeScript, Obsidian API.
- **核心逻辑**：
  - `src/utils/sync-engine.ts`: 同步核心引擎。
  - `src/utils/payload-client.ts`: Payload API 客户端。
  - `src/utils/cache.ts`: 本地缓存管理 (`sync-cache.json`)。
