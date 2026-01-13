我将按照以下步骤完善插件功能并添加测试：

## 1. 基础架构搭建
- **创建类型定义 (`src/types.ts`)**
  - 定义 `SyncCache`, `PayloadMedia`, `PayloadArticle` 等核心接口。
- **实现缓存管理 (`src/utils/cache.ts`)**
  - 创建 `CacheManager` 类，负责 `sync-cache.json` 的读取、写入和原子更新。
  - 实现按 `app_name` 隔离的缓存存取逻辑。
- **实现哈希工具 (`src/utils/hash.ts`)**
  - 利用 Web Crypto API 实现文件内容的 MD5/SHA256 计算，用于增量同步检测。

## 2. Payload 客户端封装 (`src/utils/payload-client.ts`)
- 创建 `PayloadClient` 类，封装 `requestUrl`。
- 实现核心 API 方法：
  - `uploadMedia`: 处理 `multipart/form-data` 上传。
  - `findMedia`: 根据 Hash 或 Filename 查找媒体。
  - `getArticles`, `getArticleBySlug`, `createArticle`, `updateArticle`: 文章的增删改查。

## 3. 同步引擎核心逻辑 (`src/utils/sync-engine.ts`)
- **资源预处理**
  - 扫描 Markdown 中的 `![[image.png]]`。
  - 计算本地文件 Hash，对比缓存与远程，执行差量上传。
- **Obsidian -> Payload 推送**
  - 解析 Frontmatter 获取 `slug`。
  - 将 Obsidian 风格的 Wikilink (`[[note]]`) 转换为 Payload 可识别的链接。
  - 将图片引用转换为标准 Markdown 图片语法 (`![alt](url/id)`)。
  - 调用 `PayloadClient` 推送文章内容。
- **Payload -> Obsidian 拉取**
  - 获取远程文章列表。
  - 解析远程内容中的图片链接，下载缺失图片到指定目录（如 `80_Assets`）。
  - 将远程链接反向映射回 Obsidian Wikilink。
  - 更新/创建本地 Markdown 文件，并回写 Frontmatter（更新 `payload_id` 等）。

## 4. 测试与验证 (`src/tests/`)
- **创建 Mock 环境 (`src/tests/mocks.ts`)**
  - 模拟 `PayloadClient` 的响应（成功、失败、冲突）。
  - 模拟 Obsidian `App` 和 `Vault` 的文件操作。
- **编写测试用例 (`src/tests/sync_test.ts`)**
  - **Case 1**: 验证图片 Hash 计算与缓存命中逻辑。
  - **Case 2**: 测试文章推送时的链接转换（WikiLink -> Standard -> Payload ID）。
  - **Case 3**: 模拟 Payload 返回新文章，验证本地文件创建与图片下载流程。
- **集成测试命令**
  - 在 `main.ts` 中注册 `test-payload-sync` 命令，在控制台输出测试报告，方便调试。

## 5. UI 集成
- 更新 `src/settings/index.ts`，使 "Sync" 按钮触发拉取逻辑。
- 在 `main.ts` 添加 "Push current file to Payload" 命令。
