export interface TagAttribute {
  name: string;
  value: string;
}

export interface TagInfo {
  tagName: string;
  attributes: TagAttribute[];
  start: number; // Start of the entire tag block (e.g. <div...>)
  end: number; // End of the entire tag block (e.g. ...</div>)
  contentStart: number; // Start of inner content
  contentEnd: number; // End of inner content
  selfClosing: boolean;
  outerHTML: string;
  innerHTML: string;
  childTags: TagInfo[];
}

/**
 * 查找从指定位置开始的标签信息
 * Find tag information starting from a specific index
 * @param text 全文文本 / Full text
 * @param startIndex 开始搜索的索引 / Start index for search
 * @returns TagInfo 或 null / TagInfo or null
 */
export function findTagStartingAt(text: string, startIndex: number): TagInfo | null {
  // 检查是否以 <tagName 开头
  // Check if text starts with <tagName
  const match = text.substring(startIndex).match(/^<([a-zA-Z0-9\-_]+)/);
  if (!match) return null;

  const tagName = match[1];
  const openTagPos = startIndex;

  // 查找开始标签的结束位置，考虑引号
  // Find end of opening tag, respecting quotes
  let openTagEnd = -1;
  let inQuote: "'" | '"' | null = null;

  for (let i = openTagPos + 1 + tagName.length; i < text.length; i++) {
    const char = text[i];
    if (inQuote) {
      if (char === inQuote) {
        inQuote = null;
      }
    } else {
      if (char === '"' || char === "'") {
        inQuote = char;
      } else if (char === ">") {
        openTagEnd = i;
        break;
      }
    }
  }

  if (openTagEnd === -1) return null;

  // 检查是否为自闭合标签
  // Check if self-closing
  if (text.substring(openTagPos, openTagEnd + 1).endsWith("/>")) {
    return parseTagFromString(text, openTagPos, openTagEnd + 1, tagName, true);
  }

  // 查找闭合标签
  // Find closing tag
  let searchPos = openTagEnd + 1;
  let nestingLevel = 0;
  let closeTagPos = -1;
  let closeTagEnd = -1;

  while (searchPos < text.length) {
    const nextLt = text.indexOf("<", searchPos);
    if (nextLt === -1) break;

    // 检查是否是对应的闭合标签
    // Check if it's our closing tag
    const closeMatch = text.substring(nextLt).match(new RegExp(`^<\/${tagName}\\s*>`, "i"));
    if (closeMatch) {
      if (nestingLevel === 0) {
        closeTagPos = nextLt;
        closeTagEnd = nextLt + closeMatch[0].length;
        break;
      } else {
        nestingLevel--;
        searchPos = nextLt + 1;
        continue;
      }
    }

    // 检查是否是同类型的嵌套开始标签
    // Check if it's a nested opening tag of the same type
    const nestedOpenMatch = text.substring(nextLt).match(new RegExp(`^<${tagName}(\\s+|>)`, "i"));
    if (nestedOpenMatch) {
      // 检查是否自闭合，自闭合标签不增加嵌套层级
      // Check if it's self-closing
      const nextGt = text.indexOf(">", nextLt);
      if (nextGt !== -1) {
        const tagStr = text.substring(nextLt, nextGt + 1);
        if (!tagStr.endsWith("/>")) {
          nestingLevel++;
        }
      }
    }
    searchPos = nextLt + 1;
  }

  if (closeTagPos === -1) {
    // 未找到闭合标签
    // Return null if closing tag not found
    return null;
  }

  return parseTagFromString(text, openTagPos, closeTagEnd, tagName, false, openTagEnd + 1, closeTagPos);
}

/**
 * 查找光标所在位置的标签
 * Find tag at cursor position
 * @param text 全文文本 / Full text
 * @param cursorOffset 光标偏移量 / Cursor offset
 * @returns TagInfo 或 null / TagInfo or null
 */
export function findTagAtCursor(text: string, cursorOffset: number): TagInfo | null {
  // 1. 向后搜索查找开始标签
  // 1. Find the opening tag by searching backwards
  let pos = cursorOffset;
  const stack: string[] = [];
  let openTagMatch: RegExpMatchArray | null = null;
  let openTagPos = -1;

  while (pos >= 0) {
    const lastLt = text.lastIndexOf("<", pos - 1);
    if (lastLt === -1) break;

    pos = lastLt;

    // 检查标签类型
    // Check what kind of tag this is

    // 1. 闭合标签: </tag>
    // 1. Closing tag: </tag>
    const closeMatch = text.substring(pos).match(/^<\/([a-zA-Z0-9\-_]+)\s*>/);
    if (closeMatch) {
      stack.push(closeMatch[1]);
      continue;
    }

    // 2. 自闭合标签: <tag ... />
    // 2. Self-closing tag: <tag ... />
    const nextGt = text.indexOf(">", pos);
    if (nextGt === -1) continue; // 无效 Invalid

    const tagContent = text.substring(pos, nextGt + 1);

    // 忽略注释
    // Check for comments <!-- -->
    if (tagContent.startsWith("<!--")) {
      continue;
    }

    if (tagContent.endsWith("/>")) {
      // 是自闭合标签
      // It's a self closing tag.
      // 如果光标在这个标签内，则返回该标签
      // If the cursor was *inside* this tag, this IS the tag.
      if (cursorOffset > pos && cursorOffset <= nextGt + 1) {
        const match = tagContent.match(/^<([a-zA-Z0-9\-_]+)/);
        if (match) {
          return parseTagFromString(text, pos, nextGt + 1, match[1], true);
        }
      }
      continue;
    }

    // 3. 开始标签: <tag ...>
    // 3. Opening tag: <tag ...>
    const openMatch = text.substring(pos).match(/^<([a-zA-Z0-9\-_]+)/);
    if (openMatch) {
      const tagName = openMatch[1];
      if (stack.length > 0 && stack[stack.length - 1] === tagName) {
        // 匹配到之前的闭合标签，出栈
        stack.pop();
      } else if (stack.length === 0) {
        // 找到目标开始标签
        // Found it!
        openTagMatch = openMatch;
        openTagPos = pos;
        break;
      }
    }
  }

  if (!openTagMatch || openTagPos === -1) return null;

  const tagName = openTagMatch[1];

  // 找到开始标签的结束位置
  // Find the end of the opening tag
  const openTagEnd = text.indexOf(">", openTagPos);
  if (openTagEnd === -1) return null;

  // 向前搜索匹配的闭合标签
  // Now find the matching closing tag searching forwards
  let searchPos = openTagEnd + 1;
  let nestingLevel = 0;
  let closeTagPos = -1;
  let closeTagEnd = -1;

  while (searchPos < text.length) {
    const nextLt = text.indexOf("<", searchPos);
    if (nextLt === -1) break; // No more tags

    // 检查是否是闭合标签
    // Check if it's our closing tag
    const closeMatch = text.substring(nextLt).match(new RegExp(`^<\/${tagName}\\s*>`, "i"));
    if (closeMatch) {
      if (nestingLevel === 0) {
        closeTagPos = nextLt;
        closeTagEnd = nextLt + closeMatch[0].length;
        break;
      } else {
        nestingLevel--;
        searchPos = nextLt + 1;
        continue;
      }
    }

    // 检查是否是同名嵌套开始标签
    // Check if it's a nested opening tag of the same type
    const nestedOpenMatch = text.substring(nextLt).match(new RegExp(`^<${tagName}(\\s+|>)`, "i"));
    if (nestedOpenMatch) {
      // 检查是否自闭合
      // Check if it's self-closing
      const nextGt = text.indexOf(">", nextLt);
      if (nextGt !== -1) {
        const tagStr = text.substring(nextLt, nextGt + 1);
        if (!tagStr.endsWith("/>")) {
          nestingLevel++;
        }
      }
    }

    searchPos = nextLt + 1;
  }

  if (closeTagPos === -1) return null; // Unclosed tag

  return parseTagFromString(text, openTagPos, closeTagEnd, tagName, false, openTagEnd + 1, closeTagPos);
}

/**
 * 解析标签字符串并构建 TagInfo 对象
 * Parse tag string and construct TagInfo object
 */
function parseTagFromString(fullText: string, start: number, end: number, tagName: string, selfClosing: boolean, contentStart?: number, contentEnd?: number): TagInfo {
  const outerHTML = fullText.substring(start, end);
  let openingTagStr = "";
  if (selfClosing) {
    openingTagStr = outerHTML;
  } else {
    const firstGt = outerHTML.indexOf(">");
    openingTagStr = outerHTML.substring(0, firstGt + 1);
  }

  const attributes: TagAttribute[] = [];
  const attrRegex = /([a-zA-Z0-9\-_]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^>\s]*)))?/g;

  // 跳过标签名，从 <tagName 之后开始搜索属性
  // Skip the tag name, start searching after <tagName
  const contentWithoutTagName = openingTagStr.substring(1 + tagName.length);

  let match;
  while ((match = attrRegex.exec(contentWithoutTagName)) !== null) {
    const name = match[1];
    let value = match[2] || match[3] || match[4] || "";

    if (name === "/" || name === ">") continue;

    attributes.push({ name, value });
  }

  let childTags: TagInfo[] = [];
  let innerHTML = contentStart !== undefined && contentEnd !== undefined ? fullText.substring(contentStart, contentEnd) : "";

  // 解析 innerHTML 中的嵌套子标签
  // Parse nested tags from innerHTML
  if (!selfClosing && innerHTML) {
    let searchPos = 0;
    while (searchPos < innerHTML.length) {
      const nextLt = innerHTML.indexOf("<", searchPos);
      if (nextLt === -1) break;

      const tag = findTagStartingAt(innerHTML, nextLt);
      if (tag) {
        childTags.push(tag);
        searchPos = tag.end;
      } else {
        searchPos = nextLt + 1;
      }
    }
  }

  return {
    tagName,
    attributes,
    start,
    end,
    contentStart: contentStart ?? end,
    contentEnd: contentEnd ?? end,
    selfClosing,
    outerHTML,
    innerHTML,
    childTags,
  };
}
