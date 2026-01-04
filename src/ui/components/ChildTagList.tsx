import * as React from "react";
import { TagInfo } from "../../utils/parser";
import { ChildTagItem } from "./ChildTagItem";

/**
 * 子标签列表组件 Props
 * Props for ChildTagList component
 */
interface ChildTagListProps {
  childTags: TagInfo[];
  onChange: (index: number, newTag: TagInfo) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
}

/**
 * 子标签列表组件
 * 用于渲染和管理子标签列表
 * Component for rendering and managing list of child tags
 */
export const ChildTagList: React.FC<ChildTagListProps> = ({ childTags, onChange, onRemove, onAdd }) => {
  return (
    <div className="markup-attributes-section">
      <h3>Child Tags (e.g. &lt;attribute&gt;)</h3>
      {childTags.map((tag, index) => (
        <ChildTagItem
          key={index}
          tag={tag}
          onChange={(newTag) => onChange(index, newTag)}
          onRemove={() => onRemove(index)}
        />
      ))}
      <div className="setting-item">
        <button onClick={onAdd}>Add Child Tag</button>
      </div>
    </div>
  );
};
