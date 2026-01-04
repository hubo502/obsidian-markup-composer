import * as React from "react";
import { TagInfo, TagAttribute } from "../utils/parser";
import { AttributeList } from "./components/AttributeList";
import { ChildTagList } from "./components/ChildTagList";

/**
 * MarkupEditor 组件的属性接口定义
 * Definition of props for the MarkupEditor component
 */
export interface MarkupEditorProps {
  /**
   * 初始标签信息，包含标签名、属性、内容等
   * Initial tag information, including tag name, attributes, content, etc.
   */
  initialTag: TagInfo;

  /**
   * 保存回调函数
   * Callback function when saving changes
   * @param newTagName 新的标签名
   * @param newAttributes 新的属性列表
   * @param newContent 新的内容字符串
   * @param childTags 子标签列表
   */
  onSave: (newTagName: string, newAttributes: TagAttribute[], newContent: string | null, childTags: TagInfo[]) => void;

  /**
   * 取消回调函数
   * Callback function when cancelling
   */
  onCancel: () => void;
}

/**
 * MarkupEditor 组件
 * 用于编辑 HTML/XML 标签的名称、属性、子标签和内容
 * Component for editing HTML/XML tag name, attributes, child tags, and content
 */
export const MarkupEditor = ({ initialTag, onSave, onCancel }: MarkupEditorProps) => {
  // --- 状态管理 (State Management) ---

  // 标签名状态
  // Tag name state
  const [tagName, setTagName] = React.useState(initialTag.tagName);

  // 属性列表状态
  // Attributes list state
  const [attributes, setAttributes] = React.useState<TagAttribute[]>(initialTag.attributes);

  // 初始化内容：从 innerHTML 中移除子标签
  // Initialize content by removing child tags from innerHTML
  // 这样做是为了让用户只编辑“剩余”的文本内容，而子标签通过专门的 UI 进行管理
  // This allows users to edit only the "remaining" text content, while child tags are managed via dedicated UI
  const getInitialContent = () => {
    let content = initialTag.innerHTML;
    // 如果存在子标签，将它们从内容中移除，避免重复
    // Remove child tags from content to avoid duplication
    if (initialTag.childTags) {
      for (const child of initialTag.childTags) {
        // 使用 replace 将子标签的 outerHTML 替换为空字符串
        // Replace child tag's outerHTML with empty string
        content = content.replace(child.outerHTML, "");
      }
    }

    // 如果内容只包含空白字符，则将其设为 null
    // If content contains only whitespace, set it to null
    if (!content.trim()) {
      return null;
    }

    // 返回清理后的内容
    return content;
  };

  // 内容状态（不包含子标签的文本内容）
  // Content state (text content excluding child tags)
  const [content, setContent] = React.useState(getInitialContent());

  // 子标签列表状态
  // Child tags list state
  const [childTags, setChildTags] = React.useState<TagInfo[]>(initialTag.childTags || []);

  // --- 属性处理函数 (Attribute Handlers) ---

  /**
   * 处理主标签属性的变更
   * Handle changes to main tag attributes
   */
  const handleAttributeChange = (index: number, field: "name" | "value", val: string) => {
    const newAttrs = [...attributes];
    newAttrs[index] = { ...newAttrs[index], [field]: val };
    setAttributes(newAttrs);
  };

  /**
   * 添加一个新的空属性到主标签
   * Add a new empty attribute to the main tag
   */
  const addAttribute = () => {
    setAttributes([...attributes, { name: "", value: "" }]);
  };

  /**
   * 移除主标签的指定属性
   * Remove a specific attribute from the main tag
   */
  const removeAttribute = (index: number) => {
    const newAttrs = attributes.filter((_, i) => i !== index);
    setAttributes(newAttrs);
  };

  // --- 子标签处理函数 (Child Tag Handlers) ---

  /**
   * 处理子标签的变更
   * Handle changes to a child tag
   */
  const handleChildTagChange = (index: number, newTag: TagInfo) => {
    const newTags = [...childTags];
    newTags[index] = newTag;
    setChildTags(newTags);
  };

  /**
   * 添加一个新的子标签
   * Add a new child tag
   * 默认为 "attribute" 标签，但也支持修改
   * Defaults to "attribute" tag, but can be modified
   */
  const addChildTag = () => {
    const newTag: TagInfo = {
      tagName: "attribute",
      attributes: [],
      start: 0,
      end: 0,
      contentStart: 0,
      contentEnd: 0, // 虚拟值 Dummy values
      selfClosing: true,
      outerHTML: "",
      innerHTML: "",
      childTags: [],
    };
    setChildTags([...childTags, newTag]);
  };

  /**
   * 移除指定子标签
   * Remove a specific child tag
   */
  const removeChildTag = (index: number) => {
    const newTags = childTags.filter((_, i) => i !== index);
    setChildTags(newTags);
  };

  /**
   * 保存所有更改
   * Save all changes
   * 调用 onSave 回调传递最终的数据
   * Calls onSave callback with final data
   */
  const handleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    onSave(tagName, attributes, content, childTags);
  };

  // --- 渲染界面 (Render UI) ---
  return (
    <div className="markup-composer-container">
      {/* 标签名设置区域 Tag Name Section */}
      <div className="setting-item">
        <div className="setting-item-info">
          <div className="setting-item-name">Tag Name</div>
          <div className="setting-item-description">The name of the HTML/XML tag</div>
        </div>
        <div className="setting-item-control">
          <input type="text" value={tagName} onChange={(e) => setTagName(e.target.value)} />
        </div>
      </div>

      {/* 属性编辑区域 Attributes Section */}
      <AttributeList attributes={attributes} onChange={handleAttributeChange} onRemove={removeAttribute} onAdd={addAttribute} title="Attributes" />

      {/* 子标签编辑区域 Child Tags Section */}
      <ChildTagList childTags={childTags} onChange={handleChildTagChange} onRemove={removeChildTag} onAdd={addChildTag} />

      {/* 内容编辑区域 Content Section */}
      <div className="markup-content-section">
        <h3>Content (Other Children)</h3>
        <textarea rows={10} style={{ width: "100%" }} value={content || ""} onChange={(e) => setContent(e.target.value)} />
      </div>

      {/* 底部操作按钮 Action Buttons */}
      <div className="markup-actions" style={{ marginTop: "20px", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
        <button onClick={onCancel}>Cancel</button>
        <button className="mod-cta" onClick={handleSave}>
          Save
        </button>
      </div>
    </div>
  );
};
