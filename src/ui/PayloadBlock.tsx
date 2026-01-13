import * as React from "react";
import { useState, useEffect, useRef, useLayoutEffect } from "react";

interface PayloadBlockProps {
  content: string;
  blockType: string;
  onUpdate: (newContent: string) => void;
  readOnly: boolean;
}

export const PayloadBlock: React.FC<PayloadBlockProps> = ({ content, blockType, onUpdate, readOnly }) => {
  const [currentContent, setCurrentContent] = useState(content);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setCurrentContent(content);
  }, [content]);

  const adjustHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${textarea.scrollHeight + 2}px`; // +2 for border correction if needed
    }
  };

  useLayoutEffect(() => {
    adjustHeight();
  }, [currentContent]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setCurrentContent(e.target.value);
  };

  const handleBlur = () => {
    if (currentContent !== content) {
      onUpdate(currentContent);
    }
  };

  return (
    <div className="payload-content-block">
      <div className="__title">
        <label>Payload Block</label>
        <span>{blockType}</span>
      </div>

      <textarea ref={textareaRef} value={currentContent} onChange={handleChange} onBlur={handleBlur} disabled={readOnly} placeholder="Enter content..." />
    </div>
  );
};
