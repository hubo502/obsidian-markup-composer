import { Plugin, Notice, MarkdownPostProcessorContext, TFile } from "obsidian";
import { parseMarkup } from "./src/utils/parser";
import * as React from "react";
import * as ReactDOMClient from "react-dom/client";
import { TagView } from "./src/ui/TagView";
import { RelationshipBlock } from "./src/ui/RelationshipBlock";
import { PayloadBlock } from "./src/ui/PayloadBlock";
import { PayloadHelperSettings, DEFAULT_SETTINGS, PayloadHelperSettingsTab, PayloadApp } from "./src/settings";
import { SelectAppModal } from "./src/modals/SelectAppModal";
import { CacheManager } from "./src/utils/cache";
import { SyncEngine } from "./src/utils/sync-engine";
import { SyncTestRunner } from "./src/tests/sync_test";
import { enhanceMarkdownExtension } from "./src/editor/LivePreviewExtension";

/**
 * 插件主类
 * Main Plugin Class
 */
export default class PayloadHelperPlugin extends Plugin {
  settings: PayloadHelperSettings;
  cacheManager: CacheManager;
  syncEngine: SyncEngine;

  /**
   * 插件加载时调用
   * Called when the plugin is loaded
   */
  async onload() {
    await this.loadSettings();

    this.cacheManager = new CacheManager(this.app, this.manifest.dir);
    await this.cacheManager.load();
    this.syncEngine = new SyncEngine(this.app, this.settings, this.cacheManager);

    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        if (file instanceof TFile) {
          this.syncEngine.handleRename(file, oldPath);
        }
      })
    );

    // 注册 Editor Extension (Live Preview 支持)
    // Register Editor Extension (Live Preview support)
    this.registerEditorExtension(enhanceMarkdownExtension(this));

    this.registerMarkdownCodeBlockProcessor("relationship", (source, el, ctx) => {
      this.renderBlock(source, el, ctx, "relationship");
    });
    this.registerMarkdownCodeBlockProcessor("block", (source, el, ctx) => {
      this.renderContentBlock(source, el, ctx);
    });

    // Add Settings Tab
    this.addSettingTab(new PayloadHelperSettingsTab(this.app, this));

    this.addCommand({
      id: "pull-docs-from-payload",
      name: "Pull docs from Payload",
      callback: () => {
        new SelectAppModal(this.app, this.settings.apps, (app) => {
          this.fetchPayloadData(app);
        }).open();
      },
    });

    this.addCommand({
      id: "push-current-file-to-payload",
      name: "Push current file to Payload",
      checkCallback: (checking: boolean) => {
        const file = this.app.workspace.getActiveFile();
        if (file) {
          if (!checking) {
            this.syncEngine.pushDocument(file);
          }
          return true;
        }
        return false;
      },
    });

    this.addCommand({
      id: "pull-current-file-from-payload",
      name: "Pull current file from Payload",
      checkCallback: (checking: boolean) => {
        const file = this.app.workspace.getActiveFile();
        if (file) {
          if (!checking) {
            this.syncEngine.pullDocument(file);
          }
          return true;
        }
        return false;
      },
    });

    this.addCommand({
      id: "run-payload-sync-tests",
      name: "Run Payload Sync Tests",
      callback: () => {
        new SyncTestRunner(this.app, this.manifest.dir).runTests();
      },
    });
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  renderBlock(source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext, type: string) {
    el.empty();

    // Check if we are in Reading View (Read-only)
    // .markdown-preview-view indicates Reading View
    const isReadingView = !!el.closest(".markdown-preview-view");
    const readOnly = isReadingView;

    // Use React Component for relationship/block types
    const root = ReactDOMClient.createRoot(el);

    const handleUpdate = async (newData: any) => {
      const section = ctx.getSectionInfo(el);
      if (!section) {
        new Notice("Could not find block location. Try closing and reopening the file.");
        return;
      }

      const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
      if (!(file instanceof TFile)) return;

      const content = await this.app.vault.read(file);
      const lines = content.split("\n");

      // Reconstruct the block
      // section.lineStart is the fence start line
      // section.lineEnd is the fence end line

      const newJson = JSON.stringify(newData, null, 2);
      const newBlock = `\`\`\`relationship\n${newJson}\n\`\`\``;

      // Replace lines
      lines.splice(section.lineStart, section.lineEnd - section.lineStart + 1, newBlock);

      const newContent = lines.join("\n");
      await this.app.vault.modify(file, newContent);
    };

    const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
    let payloadApp: PayloadApp | undefined;
    if (file instanceof TFile) {
      payloadApp = this.syncEngine.findAppForFile(file) || undefined;
    }

    root.render(
      React.createElement(RelationshipBlock, {
        source: source,
        onUpdate: handleUpdate,
        readOnly: readOnly,
        payloadApp: payloadApp,
      })
    );
  }

  async renderContentBlock(source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
    el.empty();
    const isReadingView = !!el.closest(".markdown-preview-view");
    const readOnly = isReadingView;

    const root = ReactDOMClient.createRoot(el);
    let blockType = "Unknown";

    // We need to parse the header to get blockType
    const section = ctx.getSectionInfo(el);

    if (section) {
      const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
      if (file instanceof TFile) {
        // We need to read the file to get the header line
        // Since this is async, we render with initial state and then update if needed
        // Or we can just wait. Since this is a code block processor, it's okay to be async
        try {
          const content = await this.app.vault.read(file);
          const lines = content.split("\n");
          const headerLine = lines[section.lineStart];
          // Match ```block [blockType]{jsonConfig}
          // Regex: ```block\s+\[(.*?)\]
          const match = headerLine.match(/```block\s+\[(.*?)\]/);
          if (match && match[1]) {
            blockType = match[1];
          }
        } catch (e) {
          console.error("Failed to read file for block type", e);
        }
      }
    }

    const handleUpdate = async (newContent: string) => {
      const section = ctx.getSectionInfo(el);
      if (!section) {
        new Notice("Could not find block location. Try closing and reopening the file.");
        return;
      }

      const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
      if (!(file instanceof TFile)) return;

      const content = await this.app.vault.read(file);
      const lines = content.split("\n");

      // Keep the header line
      const headerLine = lines[section.lineStart];

      // Reconstruct: header + newContent + footer
      const newBlock = `${headerLine}\n${newContent}\n\`\`\``;

      lines.splice(section.lineStart, section.lineEnd - section.lineStart + 1, newBlock);

      await this.app.vault.modify(file, lines.join("\n"));
    };

    root.render(
      React.createElement(PayloadBlock, {
        content: source,
        blockType: blockType,
        onUpdate: handleUpdate,
        readOnly: readOnly,
      })
    );
  }

  processInlineElements(element: HTMLElement) {
    // 高级替换策略：处理可能包含 HTML 标签的内联元素
    // Advanced replacement strategy: Handle inline elements that may contain HTML tags

    // 1. 获取所有文本节点及其偏移量
    const textNodes = this.getTextNodes(element);
    if (textNodes.length === 0) return;

    const fullText = textNodes.map((t) => t.text).join("");

    // 3. 解析 Markup
    const elements = parseMarkup(fullText);
    const inlineElements = elements.filter((e) => e.type === "inline");

    if (inlineElements.length === 0) return;

    // 4. 反向替换
    // 我们需要从后往前替换，以免破坏前面的索引
    for (let i = inlineElements.length - 1; i >= 0; i--) {
      const el = inlineElements[i];

      // 找到对应的 DOM 范围
      const range = document.createRange();

      const startNodeInfo = this.findNodeAtOffset(textNodes, el.start);
      const endNodeInfo = this.findNodeAtOffset(textNodes, el.end);

      if (startNodeInfo && endNodeInfo) {
        range.setStart(startNodeInfo.node, startNodeInfo.offset);
        range.setEnd(endNodeInfo.node, endNodeInfo.offset);

        // 删除原始内容
        range.deleteContents();

        // 创建 React 组件容器
        const container = document.createElement("span");
        container.className = "x-inline-widget";
        const root = ReactDOMClient.createRoot(container);
        root.render(
          React.createElement(TagView, {
            element: el,
          })
        );

        range.insertNode(container);

        // 清理可能残留的空链接标签
        // Clean up potentially remaining empty anchor tags
        this.cleanupEmptyLinks(container);
      }
    }
  }

  cleanupEmptyLinks(container: HTMLElement) {
    // 检查容器后面是否紧跟着空的 <a> 标签
    let next = container.nextSibling;
    while (next) {
      if (next.nodeType === Node.ELEMENT_NODE && (next as HTMLElement).tagName === "A") {
        const anchor = next as HTMLElement;
        if (anchor.innerText.trim() === "" || anchor.innerText === "}" || anchor.innerText === '"}' || anchor.innerText === '"}') {
          // 如果链接为空或只包含残留的符号，移除它
          anchor.remove();
        }
        break; // 只处理紧邻的一个链接
      } else if (next.nodeType === Node.TEXT_NODE && next.textContent?.trim() === "") {
        // 跳过空文本节点
        next = next.nextSibling;
      } else {
        // 遇到其他内容，停止检查
        break;
      }
    }

    // 也要检查父节点是否变为空链接（如果 container 被插入到了链接内部，虽然逻辑上不应该，但防止万一）
    // 实际上 container 是插入在 range start，如果 start 在链接前，container 就在链接前。
  }

  getTextNodes(element: Node): { node: Node; start: number; end: number; text: string }[] {
    const nodes: { node: Node; start: number; end: number; text: string }[] = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null);
    let node: Node | null;
    let offset = 0;

    while ((node = walker.nextNode())) {
      const text = node.nodeValue || "";
      nodes.push({ node, start: offset, end: offset + text.length, text });
      offset += text.length;
    }
    return nodes;
  }

  findNodeAtOffset(nodes: { node: Node; start: number; end: number; text: string }[], targetOffset: number) {
    for (const item of nodes) {
      if (targetOffset >= item.start && targetOffset <= item.end) {
        return { node: item.node, offset: targetOffset - item.start };
      }
    }
    // 如果正好在最后，可能需要返回最后一个节点的末尾
    if (nodes.length > 0 && targetOffset === nodes[nodes.length - 1].end) {
      const last = nodes[nodes.length - 1];
      return { node: last.node, offset: last.text.length };
    }
    return null;
  }

  async fetchPayloadData(app: PayloadApp) {
    await this.syncEngine.pullDocuments(app);
  }

  onunload() {}
}
