import { useRef } from 'react';
import { HighlightedCode } from './HighlightedCode';

interface JsonEditorProps {
  value: string;
  onChange: (value: string) => void;
}

export function JsonEditor({ value, onChange }: JsonEditorProps) {
  const highlightRef = useRef<HTMLSpanElement>(null);

  return (
    <div className="json-editor-wrap">
      <pre className="json-editor-highlight" aria-hidden="true">
        <span className="json-editor-content" ref={highlightRef}>
          <HighlightedCode text={value.endsWith('\n') ? `${value} ` : value} language="json" />
        </span>
      </pre>
      <textarea
        className="json-editor"
        aria-label="Raw request JSON"
        spellCheck={false}
        wrap="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          if (highlightRef.current) {
            highlightRef.current.style.transform =
              `translate(${-event.currentTarget.scrollLeft}px, ${-event.currentTarget.scrollTop}px)`;
          }
        }}
      />
    </div>
  );
}
