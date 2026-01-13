import { MarkupElement } from "./types";
import { parseBalancedJson } from "./parseBalancedJson";

/**
 * 解析文本中的标记
 * Parses markup in the text, specifically looking for patterns like [label]{json}
 *
 * @param text - 要解析的文本 / The text to parse
 * @returns 解析出的标记元素数组 / Array of parsed markup elements
 */
export function parseMarkup(text: string): MarkupElement[] {
  const elements: MarkupElement[] = [];

  // 解析行内标记: [label]{json}
  // Parse Inline: [label]{json}
  let i = 0;
  while (i < text.length) {
    // 查找起始的 '[' / Find the opening '['
    const openBracket = text.indexOf("[", i);
    if (openBracket === -1) break;

    // 查找匹配的 ']' / Find matching ']'
    let closeBracket = -1;
    let bracketDepth = 0;

    // 从 openBracket 开始向后扫描 / Scan forward from openBracket
    for (let j = openBracket; j < text.length; j++) {
      if (text[j] === "[") bracketDepth++;
      else if (text[j] === "]") bracketDepth--;

      if (bracketDepth === 0) {
        closeBracket = j;
        break;
      }
    }

    // 如果没找到闭合的 ']'，则跳过当前的 '[' 继续查找 / If no closing ']' found, skip current '[' and continue
    if (closeBracket === -1) {
      i = openBracket + 1;
      continue;
    }

    // 检查 ']' 后面是否紧跟着 '{' / Check if next char is '{'
    // 规范要求 [text]{json}，所以假设中间没有空格 / Assuming no space as per spec
    if (closeBracket + 1 >= text.length || text[closeBracket + 1] !== "{") {
      i = openBracket + 1; // 不符合模式 / Not our pattern
      continue;
    }

    // 从 closeBracket + 1 开始解析 JSON 对象 / Parse JSON object starting at closeBracket + 1
    const jsonStart = closeBracket + 1;
    const { obj, end } = parseBalancedJson(text, jsonStart);

    if (obj !== undefined) {
      elements.push({
        type: "inline",
        label: text.substring(openBracket + 1, closeBracket),
        data: obj,
        start: openBracket,
        end: end,
      });
      // 更新索引到解析结束位置 / Update index to the end of parsed section
      i = end;
    } else {
      // JSON 解析失败 / Failed to parse JSON
      i = openBracket + 1;
    }
  }

  // 按起始位置排序 / Sort by start position
  return elements.sort((a, b) => a.start - b.start);
}
