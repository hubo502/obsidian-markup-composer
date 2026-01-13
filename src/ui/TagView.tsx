import * as React from "react";
import { MarkupElement } from "../utils/parser";

interface TagViewProps {
  element: MarkupElement;
}

/**
 * TagView 组件
 * Component for displaying parsed markup tags (inline)
 */
export const TagView: React.FC<TagViewProps> = ({ element }) => {
  const [showDetails, setShowDetails] = React.useState<boolean>(false);

  // Determine label
  const label = element.label || "Inline";

  // JSON content for tooltip
  const jsonData = element.data;

  return (
    <span className="x-tag-container" onMouseEnter={() => setShowDetails(true)} onMouseLeave={() => setShowDetails(false)}>
      <button className="x-tag-view">
        <span className="x-tag-prefix">{jsonData.type}</span>
        {jsonData.url ? (
          <a href={jsonData.url} target="_blank" rel="noopener nofollow" className="external-link">
            {label}
          </a>
        ) : (
          <span className="x-tag-content">{label} </span>
        )}
      </button>

      {/* Tooltip / Popup */}
      <div className={`x-tag-modal ${showDetails ? "show" : ""}`}>
        <div className="x-tag-modal-content">{JSON.stringify(jsonData, null, 2)}</div>
      </div>
    </span>
  );
};
