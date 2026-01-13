/**
 * 解析平衡的 JSON 对象
 * Finds and parses a JSON object starting at a specific index, handling nested braces.
 *
 * @param text - 要解析的完整文本 / The full text to parse
 * @param start - JSON 开始的位置（通常是 '{' 的索引）/ The starting index of the JSON (usually where '{' is)
 * @returns 包含解析出的对象和结束位置的结果 / Object containing the parsed object and the end index
 */
export function parseBalancedJson(text: string, start: number): { obj: any; end: number } {
  let depth = 0; // 大括号嵌套深度 / Bracket nesting depth
  let inString = false; // 是否在字符串内部 / Whether inside a string
  let escape = false; // 是否处于转义字符状态 / Whether the previous character was a backslash

  for (let i = start; i < text.length; i++) {
    const char = text[i];

    // 处理转义字符 / Handle escape sequences
    if (escape) {
      escape = false;
      continue;
    }

    if (char === "\\") {
      escape = true;
      continue;
    }

    // 处理字符串边界 / Handle string boundaries
    if (char === '"' && !escape) {
      inString = !inString;
      continue;
    }

    // 如果不在字符串内，处理大括号 / If not inside a string, handle brackets
    if (!inString) {
      if (char === "{") {
        depth++;
      } else if (char === "}") {
        depth--;
        // 当深度归零时，表示找到了匹配的闭合大括号 / When depth returns to zero, we found the matching closing bracket
        if (depth === 0) {
          // 截取 JSON 字符串 / Extract the JSON substring
          let jsonStr = text.substring(start, i + 1);

          // 预处理 JSON 字符串以增强鲁棒性 / Pre-process JSON string for robustness
          // 1. 替换智能引号为标准引号 / Replace smart quotes with standard quotes
          jsonStr = jsonStr.replace(/[\u201C\u201D]/g, '"');
          // 2. 允许字面换行符 (将其转换为转义换行符) / Allow literal newlines (convert to escaped newlines)
          jsonStr = jsonStr.replace(/\n/g, "\\n");

          try {
            const obj = JSON.parse(jsonStr);
            return { obj, end: i + 1 };
          } catch (e) {
            // JSON 解析错误 / JSON parse error
            // 这里选择返回 undefined，也可以选择记录日志 / Return undefined on error
            return { obj: undefined, end: i + 1 };
          }
        }
      }
    }
  }
  // 未找到完整的 JSON 对象 / Did not find a complete JSON object
  return { obj: undefined, end: start };
}
