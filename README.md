# Obsidian Markup Composer

Markup Composer 是一个为 [Obsidian](https://obsidian.md/) 设计的插件，旨在提供一个图形化界面（UI）来辅助编辑 HTML/XML 标签。它特别适合处理复杂的自定义标签结构，让你无需在源代码中手动处理繁琐的尖括号和属性格式。

## ✨ 特性

- **可视化编辑器**: 提供直观的表单界面来修改标签名、属性、子标签和内容。
- **智能识别**: 在编辑模式下，自动识别光标所在位置的标签结构。
- **阅读模式增强**: 在阅读模式下，自动将自定义标签（非标准 HTML 标签）渲染为美观的 UI 组件。
- **点击即编**: 在阅读模式下，点击渲染后的标签头部即可直接唤起编辑器进行修改。
- **结构化编辑**: 支持添加、删除和修改嵌套的子标签（如 `<attribute>` 标签）。

## 🚀 安装

### 通过 BRAT 安装 (推荐用于测试版)

1. 安装 **Obsidian 42 - BRAT** 插件。
2. 打开命令面板，运行 `BRAT: Add a beta plugin for testing`。
3. 输入本仓库的 URL。
4. 在设置中启用 **Markup Composer** 插件。

### 手动安装

1. 下载最新发布的 `main.js`, `manifest.json`, `styles.css` 文件。
2. 将文件放入你的仓库目录 `.obsidian/plugins/obsidian-markup-composer/` 中。
3. 重启 Obsidian 并在设置中启用插件。

## 📖 使用指南

### 编辑标签

1. **在编辑模式下**:
   - 将光标放置在你想要编辑的 HTML/XML 标签上。
   - 打开命令面板 (Ctrl/Cmd + P)。
   - 运行命令: `Edit Markup Tag`。
   - 在弹出的窗口中进行编辑，完成后点击 "Save"。

2. **在阅读模式下**:
   - 插件会自动识别并美化自定义标签。
   - 点击标签的标题栏（显示标签名和属性的部分）。
   - 编辑器窗口将自动弹出。

### 编辑器界面说明

编辑器界面分为以下几个部分：
- **Tag Name**: 修改主标签的名称。
- **Attributes**: 添加、删除或修改主标签的属性（Key-Value 对）。
- **Child Tags**: 管理嵌套的子标签（例如 `<custom-tag><child attr="val" /></custom-tag>`）。支持多层级结构。
- **Content**: 编辑标签内部的文本内容（不包含被识别为子标签的部分）。

## 🛠️ 开发

如果你想对本项目进行贡献或自行构建：

1. 克隆仓库:
   ```bash
   git clone https://github.com/yourusername/obsidian-markup-composer.git
   cd obsidian-markup-composer
   ```

2. 安装依赖:
   ```bash
   npm install
   ```

3. 启动开发模式 (监听文件变化并自动构建):
   ```bash
   npm run dev
   ```

4. 构建生产版本:
   ```bash
   npm run build
   ```

## 📄 许可证

MIT License
