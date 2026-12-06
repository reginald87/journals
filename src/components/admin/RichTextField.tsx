"use client";

import { useEffect, useRef } from "react";

type Props = {
  name: string;
  defaultValue?: string;
  label?: string;
  rows?: number;
  hint?: string;
};

function cmd(command: string, value?: string) {
  document.execCommand(command, false, value);
}

export function RichTextField({ name, defaultValue = "", label, rows = 6, hint }: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = defaultValue || "";
    if (hiddenRef.current) hiddenRef.current.value = defaultValue || "";
  }, [defaultValue]);

  function sync() {
    const html = editorRef.current?.innerHTML ?? "";
    const clean = html === "<br>" ? "" : html;
    if (hiddenRef.current) hiddenRef.current.value = clean;
  }

  function insertLink() {
    const url = window.prompt("Link URL (https://... or /path)", "https://");
    if (!url) return;
    cmd("createLink", url);
    sync();
  }

  return (
    <div className="admin-richtext">
      {label ? <label className="admin-richtext-label">{label}</label> : null}
      <div className="admin-richtext-toolbar">
        <button type="button" onMouseDown={(e) => { e.preventDefault(); cmd("bold"); }}>B</button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); cmd("italic"); }}><i>I</i></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); cmd("underline"); }}><u>U</u></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); cmd("formatBlock", "<h2>"); }}>H2</button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); cmd("formatBlock", "<h3>"); }}>H3</button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); cmd("formatBlock", "<p>"); }}>P</button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); cmd("insertUnorderedList"); }}>• List</button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); cmd("insertOrderedList"); }}>1. List</button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); insertLink(); }}>Link</button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); cmd("removeFormat"); cmd("formatBlock", "<p>"); sync(); }}>Clear</button>
      </div>
      <div
        ref={editorRef}
        className="admin-richtext-editor"
        contentEditable
        suppressContentEditableWarning
        style={{ minHeight: rows * 24 }}
        onInput={sync}
        onBlur={sync}
      />
      <textarea ref={hiddenRef} name={name} defaultValue={defaultValue} hidden readOnly />
      {hint ? <span className="admin-hint">{hint}</span> : null}
    </div>
  );
}
