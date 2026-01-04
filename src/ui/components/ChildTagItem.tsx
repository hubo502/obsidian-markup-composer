import * as React from "react";
import { TagInfo } from "../../utils/parser";
import { AttributeList } from "./AttributeList";

/**
 * 子标签项组件 Props
 * Props for ChildTagItem component
 */
interface ChildTagItemProps {
  tag: TagInfo;
  onChange: (newTag: TagInfo) => void;
  onRemove: () => void;
}

/**
 * 子标签项组件
 * 用于编辑单个子标签及其属性
 * Component for editing a single child tag and its attributes
 */
export const ChildTagItem: React.FC<ChildTagItemProps> = ({ tag, onChange, onRemove }) => {
  
  const handleTagNameChange = (name: string) => {
    onChange({ ...tag, tagName: name });
  };

  const handleAttributeChange = (index: number, field: "name" | "value", val: string) => {
    const newAttrs = [...tag.attributes];
    newAttrs[index] = { ...newAttrs[index], [field]: val };
    onChange({ ...tag, attributes: newAttrs });
  };

  const handleAttributeRemove = (index: number) => {
    const newAttrs = tag.attributes.filter((_, i) => i !== index);
    onChange({ ...tag, attributes: newAttrs });
  };

  const handleAttributeAdd = () => {
    onChange({
      ...tag,
      attributes: [...tag.attributes, { name: "", value: "" }],
    });
  };

  return (
    <div style={{ border: "1px solid var(--background-modifier-border)", padding: "10px", marginBottom: "10px", borderRadius: "4px" }}>
      <div className="setting-item" style={{ borderBottom: "none", paddingBottom: "5px" }}>
        <div className="setting-item-control" style={{ justifyContent: "flex-start", gap: "10px" }}>
          <span style={{ fontWeight: "bold" }}>Tag:</span>
          <input 
            type="text" 
            value={tag.tagName} 
            onChange={(e) => handleTagNameChange(e.target.value)} 
            style={{ width: "150px" }} 
          />
          <button onClick={onRemove}>Remove Tag</button>
        </div>
      </div>

      <AttributeList
        attributes={tag.attributes}
        onChange={handleAttributeChange}
        onRemove={handleAttributeRemove}
        onAdd={handleAttributeAdd}
        compact={true}
      />
    </div>
  );
};
