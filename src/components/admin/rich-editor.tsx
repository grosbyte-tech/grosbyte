"use client";
import { useEffect, useState, useRef, useId } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { richExtensions } from "@/lib/blogs/tiptap-extensions";
import {
  validateRichDocument,
  safeRichLink,
  type RichNode,
} from "@/lib/blogs/rich-text";
import { RichContent } from "@/components/blogs/rich-content";
import { MediaLibrary } from "./media-library";
import { Notice } from "./shared";
import { RichEditorToolbar } from "./rich-editor-toolbar";
import type { SelectionBookmark } from "@tiptap/pm/state";
import "./rich-editor.css";
export function RichEditor({
  value,
  onChange,
  disabled = false,
}: {
  value: RichNode;
  onChange: (value: RichNode) => void;
  disabled?: boolean;
}) {
  const [preview, setPreview] = useState(false),
    [images, setImages] = useState(false),
    [error, setError] = useState(""),
    [link, setLink] = useState<string | null>(null);
  const selection = useRef<SelectionBookmark | null>(null);
  const editorId = useId();
  const [insertion, setInsertion] = useState<{
    from: number;
    to: number;
  } | null>(null);
  const editor = useEditor({
    extensions: richExtensions(),
    content: value,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editable: !disabled,
    editorProps: {
      attributes: {
        class: "rich-content",
        role: "textbox",
        "aria-label": "Article content",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor }) => {
      const document = editor.getJSON() as RichNode;
      onChange(document);
      try {
        validateRichDocument(document, false);
        setError("");
      } catch (e) {
        setError((e as Error).message);
      }
    },
  });
  useEffect(() => {
    if (editor && JSON.stringify(editor.getJSON()) !== JSON.stringify(value))
      editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);
  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);
  if (!editor) return <p role="status">Loading visual editor…</p>;
  function openLink() {
    selection.current = editor!.state.selection.getBookmark();
    setLink(String(editor!.getAttributes("link").href || ""));
  }
  function openImages() {
    setInsertion({
      from: editor!.state.selection.from,
      to: editor!.state.selection.to,
    });
    setImages(true);
  }
  function changeMode(next: boolean) {
    setPreview(next);
    setLink(null);
    setImages(false);
  }
  function navigateTabs(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "End" || (event.key !== "Home" && !preview);
    changeMode(next);
    document
      .getElementById(`${editorId}-${next ? "preview" : "edit"}-tab`)
      ?.focus();
  }
  return (
    <div className="admin-rich-editor">
      <div
        className="rich-editor-tabs"
        role="tablist"
        aria-label="Editor mode"
        onKeyDown={navigateTabs}
      >
        <button
          type="button"
          role="tab"
          id={`${editorId}-edit-tab`}
          aria-selected={!preview}
          aria-controls={`${editorId}-edit-panel`}
          tabIndex={preview ? -1 : 0}
          onClick={() => changeMode(false)}
        >
          Edit
        </button>
        <button
          type="button"
          role="tab"
          id={`${editorId}-preview-tab`}
          aria-selected={preview}
          aria-controls={`${editorId}-preview-panel`}
          tabIndex={preview ? 0 : -1}
          onClick={() => changeMode(true)}
        >
          Preview
        </button>
      </div>
      <Notice error={error} />
      <div className="rich-editor-frame">
        {!preview && (
          <RichEditorToolbar
            editor={editor}
            disabled={disabled}
            onLink={openLink}
            onImage={openImages}
          />
        )}
        {!preview && link !== null && (
          <div className="admin-picker">
            <label>
              Link URL
              <input
                autoFocus
                disabled={disabled}
                aria-label="Link URL"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                if (!safeRichLink(link)) {
                  setError(
                    "Enter a safe HTTP(S), root-relative, fragment, or plain email link.",
                  );
                  return;
                }
                if (disabled) return;
                if (selection.current)
                  editor.view.dispatch(
                    editor.state.tr.setSelection(
                      selection.current.resolve(editor.state.doc),
                    ),
                  );
                editor
                  .chain()
                  .focus()
                  .extendMarkRange("link")
                  .setLink({
                    href: link,
                    target: "_blank",
                    rel: "noopener noreferrer",
                  })
                  .run();
                setLink(null);
                setError("");
              }}
            >
              Apply link
            </button>
            <button type="button" onClick={() => setLink(null)}>
              Cancel link
            </button>
          </div>
        )}
        {!preview && images && (
          <div className="admin-picker">
            <button type="button" onClick={() => setImages(false)}>
              Close image library
            </button>
            <MediaLibrary
              allowUpload
              select={(item) => {
                const at = insertion;
                const chain = editor.chain().focus();
                if (at) chain.setTextSelection(at);
                chain
                  .insertContent({
                    type: "image",
                    attrs: {
                      mediaId: item.id,
                      src: item.secure_url,
                      alt: item.alt_text,
                      width: item.width,
                      height: item.height,
                    },
                  })
                  .run();
                setImages(false);
              }}
            />
          </div>
        )}
        <div
          hidden={preview}
          role="tabpanel"
          id={`${editorId}-edit-panel`}
          aria-labelledby={`${editorId}-edit-tab`}
        >
          <EditorContent editor={editor} />
        </div>
        {preview && (
          <div
            className="rich-editor-preview"
            role="tabpanel"
            id={`${editorId}-preview-panel`}
            aria-labelledby={`${editorId}-preview-tab`}
            tabIndex={0}
          >
            <RichContent document={value} />
          </div>
        )}
      </div>
      <p className="rich-editor-help">
        Use Ctrl/⌘+B, I, or U for formatting; Ctrl/⌘+Z to undo. Images must come
        from the Media Library.
      </p>
    </div>
  );
}
