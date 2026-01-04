import * as React from "react";
import { TagAttribute, TagInfo } from "../utils/parser";

/**
 * TagView 组件的属性接口定义
 * Definition of props for the TagView component
 */
interface TagViewProps {
  /**
   * 标签名
   * The name of the tag
   */
  tagName: string;

  /**
   * 标签属性列表
   * List of tag attributes
   */
  attributes: TagAttribute[];

  /**
   * 原始 DOM 节点列表，用于显示非子标签的内容
   * Original DOM nodes, used to display content other than child tags
   */
  originalChildren: Node[];

  /**
   * 解析出的子标签列表（如果有）
   * List of parsed child tags (if any)
   */
  childTags?: TagInfo[];

  /**
   * 点击编辑时的回调函数
   * Callback function when edit is triggered
   */
  onEdit: () => void;
}

/**
 * TagView 组件
 * 用于在阅读模式下展示解析后的标签，提供预览和点击编辑功能
 * Component for displaying parsed tags in reading mode, providing preview and click-to-edit functionality
 */
export const TagView: React.FC<TagViewProps> = ({ tagName, attributes, originalChildren, childTags = [], onEdit }) => {
  // 用于挂载原始内容的 DOM 引用
  // DOM reference for mounting original content
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [showDetails, setShowDetails] = React.useState<boolean>(false);

  const blockName = React.useMemo(() => {
    if (tagName == "block") {
      return attributes.find((val) => val.name == "type").value;
    } else {
      return tagName;
    }
  }, [attributes, tagName]);

  const isBlock = React.useMemo(() => tagName == "block", [tagName]);

  /**
   * 副作用：将原始 DOM 节点挂载到 contentRef 容器中
   * Effect: Mount original DOM nodes into the contentRef container
   * 当 originalChildren 变化时重新执行
   * Re-runs when originalChildren changes
   */
  React.useEffect(() => {
    if (contentRef.current) {
      // 清空现有内容，防止重复添加
      // Clear existing content to prevent duplication
      contentRef.current.innerHTML = "";
      // 将原始 DOM 节点依次追加到容器中
      // Append original DOM nodes one by one

      const children = originalChildren.filter((val) => val.textContent.trim());
      if (children.length) {
        children.forEach((child) => {
          contentRef.current?.appendChild(child);
        });
      } else {
        if (contentRef.current) {
          contentRef.current.innerHTML = "Block";
        }
      }
    }
  }, [originalChildren, tagName]);

  const handleClick = React.useCallback<React.MouseEventHandler>(
    (e) => {
      e.stopPropagation();
      onEdit();
    },
    [onEdit]
  );

  // --- 渲染界面 (Render UI) ---
  return (
    <>
      <span className="markup-tag-container" data-is-block={isBlock} onMouseEnter={() => setShowDetails(true)} onMouseLeave={() => setShowDetails(false)}>
        <button className="markup-tag-view" data-type={blockName} data-focus={showDetails ? "1" : "0"} onClick={handleClick}>
          <span className="markup-tag-block-name">{blockName}</span>
          <span className="markup-tag-content" ref={contentRef} />
        </button>
        <div data-role="modal" className={`markup-tag-modal ${showDetails ? "show" : ""}`}>
          <dl className="markup-tag-attrs">
            <dt>attributes</dt>
            {attributes.map((attr, i) => (
              <dd key={i}>
                <label>{attr.name}</label>
                {attr.value && (
                  <>
                    =<span>"{attr.value}"</span>
                  </>
                )}
              </dd>
            ))}
          </dl>
          {childTags && childTags.length > 0 && (
            <dl className="markup-tag-nested-tags">
              <dt>nested tags:</dt>
              {childTags.map((tag, i) => (
                <dd key={i}>
                  {/* 子标签名 Child Tag Name */}
                  <label>{tag.tagName}</label>
                  {/* 子标签属性 Child Tag Attributes */}
                  {tag.attributes.map((attr, j) => (
                    <div key={j}>
                      <label>{attr.name}</label>
                      {attr.value && (
                        <>
                          =<span>"{attr.value}"</span>
                        </>
                      )}
                    </div>
                  ))}
                </dd>
              ))}
            </dl>
          )}
        </div>
      </span>
    </>
  );
};
