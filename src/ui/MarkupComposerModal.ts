import { App, Editor, Modal } from "obsidian";
import * as React from "react";
import * as ReactDOMClient from "react-dom/client";
import { MarkupEditor } from "./MarkupEditor";
import { TagInfo, TagAttribute } from "../utils/parser";

/**
 * 编辑器模态框
 * Editor Modal
 */
export class MarkupComposerModal extends Modal {
  editor: Editor;
  tagInfo: TagInfo;
  root: ReactDOMClient.Root | null = null;

  constructor(app: App, editor: Editor, tagInfo: TagInfo) {
    super(app);
    this.editor = editor;
    this.tagInfo = tagInfo;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();

    this.root = ReactDOMClient.createRoot(contentEl);
    this.root.render(
      React.createElement(MarkupEditor, {
        initialTag: this.tagInfo,
        onSave: (newTagName, newAttributes, newContent, childTags) => {
          this.saveChanges(newTagName, newAttributes, newContent, childTags);
          this.close();
        },
        onCancel: () => {
          this.close();
        },
      })
    );
  }

  /**
   * 保存更改回文档
   * Save changes back to document
   */
  saveChanges(tagName: string, attributes: TagAttribute[], content: string | null, childTags: TagInfo[] = []) {
    // 重构 HTML 字符串
    // Reconstruct the HTML
    let newHTML = `<${tagName}`;

    attributes.forEach((attr) => {
      if (attr.name.trim()) {
        newHTML += ` ${attr.name}="${attr.value}"`;
      }
    });

    if (!content && childTags.length === 0) {
      newHTML += " />";
    } else {
      newHTML += ">";

      if (childTags.length > 0) {
        newHTML += "\n";
        childTags.forEach((tag) => {
          newHTML += `  <${tag.tagName}`;
          tag.attributes.forEach((attr) => {
            if (attr.name.trim()) {
              newHTML += ` ${attr.name}="${attr.value}"`;
            }
          });

          if (tag.selfClosing && !tag.innerHTML && tag.childTags.length === 0) {
            newHTML += " />\n";
          } else {
            newHTML += ">";
            newHTML += tag.innerHTML;
            newHTML += `</${tag.tagName}>\n`;
          }
        });
      }

      if (content) {
        newHTML += content;
      }
      newHTML += `</${tagName}>`;
    }

    const from = this.editor.offsetToPos(this.tagInfo.start);
    const to = this.editor.offsetToPos(this.tagInfo.end);

    this.editor.replaceRange(newHTML, from, to);
  }

  onClose() {
    const { contentEl } = this;
    if (this.root) {
      this.root.unmount();
    }
    contentEl.empty();
  }
}
