import { Editor, MarkdownView, Notice, Plugin } from "obsidian";
import { findTagAtCursor } from "./src/utils/parser";
import { markupExtension } from "./src/editor/LivePreviewExtension";
import { MarkupComposerModal } from "./src/ui/MarkupComposerModal";
/**
 * 插件主类
 * Main Plugin Class
 */
export default class MarkupComposerPlugin extends Plugin {
  /**
   * 插件加载时调用
   * Called when the plugin is loaded
   */
  async onload() {
    // 注册编辑命令
    // Register edit command
    this.addCommand({
      id: "edit-markup-tag",
      name: "Edit Markup Tag",
      editorCallback: (editor: Editor, view: MarkdownView) => {
        const cursor = editor.getCursor();
        const offset = editor.posToOffset(cursor);
        const text = editor.getValue();

        // 查找光标处的标签
        // Find tag at cursor
        const tagInfo = findTagAtCursor(text, offset);

        if (!tagInfo) {
          new Notice("No markup tag found at cursor.");
          return;
        }

        // 打开编辑模态框
        // Open edit modal
        new MarkupComposerModal(this.app, editor, tagInfo).open();
      },
    });

    // 注册 Editor Extension (Live Preview 支持)
    // Register Editor Extension (Live Preview support)
    this.registerEditorExtension(markupExtension(this));

    // 已移除 Markdown Post Processor，因为功能已迁移到 Live Preview
    // Removed Markdown Post Processor as functionality moved to Live Preview
  }

  onunload() {}
}
