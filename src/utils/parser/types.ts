/**
 * 标记元素的接口定义
 * Represents a parsed markup element
 */
export interface MarkupElement {
  /**
   * 元素类型：行内(inline) 或 块级(block) 或 指令(directive)
   * Type of the element: "inline", "block", "directive-container", "directive-leaf", "directive-end"
   */
  type: "inline" | "block" | "directive-container" | "directive-leaf" | "directive-end";

  /**
   * 指令名称
   * Directive name
   */
  name?: string;

  /**
   * 块级元素的具体类型
   * For blocks: e.g., 'relationship', 'block'
   */
  blockType?: string; // 'relationship', 'block' (for blocks)

  /**
   * 行内元素的标签文本 [label]
   * For inline elements: the text inside [label]
   */
  label?: string; // for inline [label]

  /**
   * 解析出的 JSON 数据
   * The JSON data
   */
  data: any;

  /**
   * 元素在原文中的起始位置索引
   * Start index in the source text
   */
  start: number;

  /**
   * 元素在原文中的结束位置索引
   * End index in the source text
   */
  end: number;
}
