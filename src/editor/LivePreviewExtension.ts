import { Decoration, DecorationSet, EditorView, WidgetType, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { RangeSetBuilder, StateField, Transaction, EditorState, StateEffect, Prec } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";
import { MarkdownView, editorLivePreviewField } from "obsidian";
import { findTagStartingAt, TagInfo } from "../utils/parser";
import { STANDARD_TAGS } from "../constants";
import * as React from "react";
import * as ReactDOMClient from "react-dom/client";
import { TagView } from "../ui/TagView";
import { MarkupComposerModal } from "../ui/MarkupComposerModal";
import MarkupComposerPlugin from "../../main";

class MarkupWidget extends WidgetType {
  tagInfo: TagInfo;
  plugin: MarkupComposerPlugin;

  constructor(tagInfo: TagInfo, plugin: MarkupComposerPlugin) {
    super();
    this.tagInfo = tagInfo;
    this.plugin = plugin;
  }

  // Optimize equality check to prevent unnecessary re-renders
  eq(other: MarkupWidget): boolean {
    return (
      other.tagInfo.tagName === this.tagInfo.tagName &&
      other.tagInfo.innerHTML === this.tagInfo.innerHTML &&
      other.tagInfo.outerHTML === this.tagInfo.outerHTML &&
      JSON.stringify(other.tagInfo.attributes) === JSON.stringify(this.tagInfo.attributes)
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const container = document.createElement("span");
    container.className = "markup-composer-widget";
    // container.contentEditable = "false"; // WidgetType handles this usually

    const root = ReactDOMClient.createRoot(container);

    // Prepare content (remove child tags from innerHTML for display)
    let cleanContent = this.tagInfo.innerHTML;
    if (this.tagInfo.childTags) {
      for (const child of this.tagInfo.childTags) {
        cleanContent = cleanContent.replace(child.outerHTML, "");
      }
    }
    const contentNode = document.createTextNode(cleanContent);

    root.render(
      React.createElement(TagView, {
        tagName: this.tagInfo.tagName,
        attributes: this.tagInfo.attributes,
        originalChildren: [contentNode],
        childTags: this.tagInfo.childTags,
        onEdit: () => {
          const workspace = this.plugin.app.workspace;
          const markdownView = workspace.getActiveViewOfType(MarkdownView);
          if (markdownView) {
            new MarkupComposerModal(this.plugin.app, markdownView.editor, this.tagInfo).open();
          }
        },
      })
    );

    return container;
  }
}

function buildDecorations(state: EditorState, plugin: MarkupComposerPlugin): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();

  // Use Obsidian's native field to check for Live Preview mode
  if (!state.field(editorLivePreviewField)) {
    return builder.finish();
  }

  const text = state.doc.toString();
  const tree = syntaxTree(state);

  let pos = 0;
  let lastDecoratedLine = -1;
  let lastAddedTo = 0;

  while (pos < text.length) {
    const nextLt = text.indexOf("<", pos);
    if (nextLt === -1) break;

    // Check syntax tree at this position
    // We want to skip if we are inside a code block, inline code, or HTML block that shouldn't be touched.
    const node = tree.resolveInner(nextLt, 1);
    const nodeName = node.name;

    // Common Markdown node names to skip:
    // FencedCode, CodeBlock, InlineCode, Comment
    if (nodeName.includes("Code") || nodeName.includes("code") || nodeName === "Comment") {
      pos = nextLt + 1;
      continue;
    }

    const tagInfo = findTagStartingAt(text, nextLt);
    if (!tagInfo) {
      pos = nextLt + 1;
      continue;
    }

    if (STANDARD_TAGS.has(tagInfo.tagName.toUpperCase())) {
      // If standard tag, skip the opening bracket and continue searching inside
      pos = nextLt + 1;
      continue;
    }

    // Found custom tag

    // Add line decoration to hide fold indicator
    // Only add if we haven't processed this line yet and ordering allows it
    const tagLine = state.doc.lineAt(tagInfo.start);
    if (tagLine.number > lastDecoratedLine) {
      if (tagLine.from >= lastAddedTo) {
        builder.add(
          tagLine.from,
          tagLine.from,
          Decoration.line({
            attributes: { class: "markup-composer-no-fold" },
          })
        );
        lastDecoratedLine = tagLine.number;
        lastAddedTo = tagLine.from;
      }
    }

    // Check if it overlaps with selection
    const selection = state.selection;
    let overlapsSelection = false;
    for (const range of selection.ranges) {
      if (range.from <= tagInfo.end && range.to >= tagInfo.start) {
        overlapsSelection = true;
        break;
      }
    }

    if (!overlapsSelection) {
      builder.add(
        tagInfo.start,
        tagInfo.end,
        Decoration.replace({
          widget: new MarkupWidget(tagInfo, plugin),
        })
      );
      lastAddedTo = tagInfo.end;
    }

    pos = tagInfo.end;
  }

  return builder.finish();
}

export const markupExtension = (plugin: MarkupComposerPlugin) => {
  return Prec.highest(
    StateField.define<DecorationSet>({
      create(state) {
        return buildDecorations(state, plugin);
      },
      update(oldDecorations, tr) {
        // Only update decorations if the document changed or selection changed.
        // Even if selection changes, buildDecorations logic handles overlap checking.
        // However, if the document structure didn't change and selection doesn't overlap existing widgets,
        // we might not need to rebuild everything.
        // But for simplicity and correctness (revealing widget on selection), we rebuild.
        // The key performance optimization is in WidgetType.eq() to avoid DOM thrashing.

        // Also check if editorLivePreviewField changed (Source Mode <-> Live Preview)
        const oldMode = tr.startState.field(editorLivePreviewField);
        const newMode = tr.state.field(editorLivePreviewField);

        if (tr.docChanged || tr.selection || oldMode !== newMode) {
          return buildDecorations(tr.state, plugin);
        }
        return oldDecorations;
      },
      provide: (field) => EditorView.decorations.from(field),
    })
  );
};
