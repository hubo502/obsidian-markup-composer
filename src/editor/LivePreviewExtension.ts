import { Decoration, DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { RangeSetBuilder, StateField, EditorState, Prec } from "@codemirror/state";
import { editorLivePreviewField } from "obsidian";
import { parseDirectives, MarkupElement } from "../utils/parser";

class DirectiveWidget extends WidgetType {
  element: MarkupElement;

  constructor(element: MarkupElement) {
    super();
    this.element = element;
  }

  eq(other: DirectiveWidget): boolean {
    return other.element.name === this.element.name && other.element.type === this.element.type && JSON.stringify(other.element.data) === JSON.stringify(this.element.data);
  }

  toDOM(view: EditorView): HTMLElement {
    const el = document.createElement("div");
    el.className = "x-directive-widget";

    const tag = document.createElement("span");
    tag.className = "x-directive-tag";

    if (this.element.type === "directive-container") {
      el.classList.add("x-directive-container-start");
      tag.textContent = `:::${this.element.name}`;
    } else if (this.element.type === "directive-end") {
      el.classList.add("x-directive-container-end");
      // Use the name if available (from nesting pairing), otherwise fallback to empty
      tag.textContent = this.element.name ? `${this.element.name}:::` : `:::`;
    } else if (this.element.type === "directive-leaf") {
      el.classList.add("x-directive-leaf");
      tag.textContent = `::${this.element.name}`;
    }

    el.appendChild(tag);

    if (this.element.data) {
      const params = typeof this.element.data === "string" ? this.element.data : this.element.data.params;
      if (params) {
        const popup = document.createElement("div");
        popup.className = "x-directive-popup";

        const attrRegex = /[a-zA-Z0-9\-_]+(?:=(?:"[^"]*"|'[^']*'|[^ \t\r\n"']*))?/g;
        const matches = typeof params === "string" ? params.match(attrRegex) : null;

        if (matches && matches.length > 0) {
          matches.forEach((m) => {
            const div = document.createElement("div");

            const eqIndex = m.indexOf("=");
            if (eqIndex !== -1) {
              const key = m.substring(0, eqIndex);
              const val = m.substring(eqIndex + 1);

              const keySpan = document.createElement("span");
              keySpan.className = "x-directive-key";
              keySpan.textContent = key;

              const eqSpan = document.createElement("span");
              eqSpan.className = "x-directive-eq";
              eqSpan.textContent = "=";

              const valSpan = document.createElement("span");
              valSpan.className = "x-directive-val";
              valSpan.textContent = val;

              div.appendChild(keySpan);
              div.appendChild(eqSpan);
              div.appendChild(valSpan);
            } else {
              const keySpan = document.createElement("span");
              keySpan.className = "x-directive-key";
              keySpan.textContent = m;
              div.appendChild(keySpan);
            }

            popup.appendChild(div);
          });
        } else {
          popup.textContent = params;
        }

        el.appendChild(popup);
      }
    }

    return el;
  }
}

interface DecorationSpec {
  from: number;
  to: number;
  decoration: Decoration;
}

function buildDecorations(state: EditorState): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();

  try {
    const isLivePreview = state.field(editorLivePreviewField);
    if (!isLivePreview) return builder.finish();
  } catch (e) {
    return builder.finish();
  }

  const text = state.doc.toString();
  const selection = state.selection;

  const allDecorations: DecorationSpec[] = [];

  // Scan for directives
  const directives = parseDirectives(text);
  for (const dir of directives) {
    let cursorOverlaps = false;
    for (const range of selection.ranges) {
      if (range.from <= dir.end && range.to >= dir.start) {
        cursorOverlaps = true;
        break;
      }
    }

    if (!cursorOverlaps) {
      allDecorations.push({
        from: dir.start,
        to: dir.end,
        decoration: Decoration.replace({
          widget: new DirectiveWidget(dir),
          inclusive: false,
          block: false,
        }),
      });
    }
  }

  // Sort decorations by 'from' position
  allDecorations.sort((a, b) => a.from - b.from);

  // Add to builder
  for (const spec of allDecorations) {
    builder.add(spec.from, spec.to, spec.decoration);
  }

  return builder.finish();
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const enhanceMarkdownExtension = (plugin: any) => {
  return Prec.highest(
    StateField.define<DecorationSet>({
      create(state) {
        return buildDecorations(state);
      },
      update(oldDecorations, tr) {
        if (tr.docChanged || tr.selection) {
          return buildDecorations(tr.state);
        }
        return oldDecorations;
      },
      provide: (field) => EditorView.decorations.from(field),
    })
  );
};
