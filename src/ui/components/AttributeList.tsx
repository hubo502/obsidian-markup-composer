import * as React from "react";
import { TagAttribute } from "../../utils/parser";

/**
 * 属性列表组件 Props
 * Props for AttributeList component
 */
interface AttributeListProps {
  attributes: TagAttribute[];
  onChange: (index: number, field: "name" | "value", val: string) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
  title?: string;
  /** 
   * 是否为紧凑模式（用于子标签属性）
   * Whether to use compact mode (for child tag attributes)
   */
  compact?: boolean;
}

/**
 * 属性列表组件
 * 用于渲染和编辑标签属性列表
 * Component for rendering and editing tag attribute list
 */
export const AttributeList: React.FC<AttributeListProps> = ({ 
  attributes, 
  onChange, 
  onRemove, 
  onAdd, 
  title, 
  compact = false 
}) => {
  return (
    <div className={compact ? "" : "markup-attributes-section"} style={compact ? { paddingLeft: "10px" } : undefined}>
      {title && <h3>{title}</h3>}
      {attributes.map((attr, index) => (
        <div 
          key={index} 
          className="setting-item markup-attribute-row" 
          style={compact ? { padding: "5px 0" } : undefined}
        >
          <div className="setting-item-control" style={{ display: "flex", gap: "10px", width: "100%" }}>
            <input
              type="text"
              placeholder="Name"
              value={attr.name}
              onChange={(e) => onChange(index, "name", e.target.value)}
              style={{ flex: 1 }}
            />
            <input
              type="text"
              placeholder="Value"
              value={attr.value}
              onChange={(e) => onChange(index, "value", e.target.value)}
              style={{ flex: 2 }}
            />
            <button 
              onClick={() => onRemove(index)} 
              aria-label="Delete"
              style={compact ? { padding: "0 5px" } : undefined}
            >
              {compact ? "X" : "Trash"}
            </button>
          </div>
        </div>
      ))}
      <div className={compact ? "" : "setting-item"}>
        <button 
          onClick={onAdd}
          style={compact ? { marginTop: "5px", fontSize: "0.8em" } : undefined}
        >
          {compact ? "+ Add Attr" : "Add Attribute"}
        </button>
      </div>
    </div>
  );
};
