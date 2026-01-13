import { MarkupElement } from "./types";

/**
 * 解析文本中的 Directives
 * Parses directives in the text (remark-directive syntax)
 *
 * Pattern:
 * Container Start: :::name{params}
 * Container End: :::
 * Leaf: ::name{params}
 *
 * @param text - The text to parse
 * @returns Array of parsed markup elements
 */
export function parseDirectives(text: string): MarkupElement[] {
  const elements: MarkupElement[] = [];

  // Regex for container start or leaf
  // Matches start of line, optional indent, :: or :::, name, optional {params}, optional whitespace, end of line
  // Groups: 1=indent, 2=colons, 3=name, 4=params
  const directiveRegex = /^([ \t]*)(:{2,3})([a-zA-Z0-9\-_]+)(?:\{(.*?)\})?[ \t]*$/gm;

  // Regex for container end
  // Matches start of line, optional indent, :::, optional whitespace, end of line
  // Groups: 1=indent
  const endRegex = /^([ \t]*):{3}[ \t]*$/gm;

  let match;
  while ((match = directiveRegex.exec(text)) !== null) {
    const indent = match[1];
    const colons = match[2];
    const name = match[3];
    const params = match[4];

    const type = colons === ":::" ? "directive-container" : "directive-leaf";

    elements.push({
      type: type,
      name: name,
      label: name,
      data: params || "",
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  while ((match = endRegex.exec(text)) !== null) {
    elements.push({
      type: "directive-end",
      data: null,
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  // Sort elements by start position
  elements.sort((a, b) => a.start - b.start);

  // Post-process to pair container start with container end
  const stack: MarkupElement[] = [];
  for (const el of elements) {
    if (el.type === "directive-container") {
      stack.push(el);
    } else if (el.type === "directive-end") {
      const parent = stack.pop();
      if (parent) {
        // Assign the name of the parent container to the end directive
        el.name = parent.name;
      }
    }
  }

  return elements;
}
