"use client";
import { useRef, useState } from "react";
import { Markdown, safeMarkdownUrl } from "@/components/blogs/markdown";
import { MediaLibrary } from "./media-library";
export function MarkdownEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const selection = useRef({ start: 0, end: 0 });
  const [preview, setPreview] = useState(false),
    [images, setImages] = useState(false);
  function insert(
    before: string,
    after = "",
    placeholder = "text",
    block = false,
  ) {
    const { start, end } = ref.current
      ? { start: ref.current.selectionStart, end: ref.current.selectionEnd }
      : selection.current;
    const text = value.slice(start, end) || placeholder;
    const replacement = block
      ? `\n\n${before}${text}${after}\n\n`
      : `${before}${text}${after}`;
    onChange(value.slice(0, start) + replacement + value.slice(end));
    setPreview(false);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(
        start + replacement.length,
        start + replacement.length,
      );
      selection.current = {
        start: start + replacement.length,
        end: start + replacement.length,
      };
    });
  }
  function list(numbered: boolean) {
    const { start, end } = ref.current
      ? { start: ref.current.selectionStart, end: ref.current.selectionEnd }
      : selection.current;
    const text = value.slice(start, end) || "List item";
    const replacement =
      "\n\n" +
      text
        .split("\n")
        .map((line, i) => `${numbered ? `${i + 1}.` : "-"} ${line}`)
        .join("\n") +
      "\n\n";
    onChange(value.slice(0, start) + replacement + value.slice(end));
  }
  return (
    <div className="admin-card">
      <div
        className="admin-actions"
        role="group"
        aria-label="Article formatting"
      >
        <button
          type="button"
          aria-pressed={!preview}
          onClick={() => setPreview(false)}
        >
          Edit
        </button>
        <button
          type="button"
          aria-pressed={preview}
          onClick={() => setPreview(true)}
        >
          Preview
        </button>
      </div>
      {!preview && (
        <>
          <div
            className="admin-actions"
            role="group"
            aria-label="Markdown formatting"
          >
            <select
              aria-label="Insert heading"
              value=""
              onChange={(e) =>
                insert(
                  "#".repeat(Number(e.target.value)) + " ",
                  "",
                  "Heading",
                  true,
                )
              }
            >
              <option value="" disabled>
                Heading
              </option>
              {[2, 3, 4, 5, 6].map((n) => (
                <option value={n} key={n}>
                  H{n}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => insert("**", "**")}>
              Bold
            </button>
            <button type="button" onClick={() => insert("*", "*")}>
              Italic
            </button>
            <button type="button" onClick={() => list(false)}>
              Bullet list
            </button>
            <button type="button" onClick={() => list(true)}>
              Numbered list
            </button>
            <button
              type="button"
              onClick={() => {
                const url = prompt("Link URL (https://…, /path, or mailto:…)");
                if (url && safeMarkdownUrl(url))
                  insert("[", `](${url.replaceAll(")", "%29")})`, "Link text");
              }}
            >
              Link
            </button>
            <button type="button" onClick={() => setImages(!images)}>
              Image
            </button>
            <button
              type="button"
              onClick={() => insert("> ", "", "Quote", true)}
            >
              Quote
            </button>
            <button
              type="button"
              onClick={() =>
                insert(
                  "| Column 1 | Column 2 |\n| --- | --- |\n| ",
                  " | Value |",
                  "Value",
                  true,
                )
              }
            >
              Table
            </button>
            <button type="button" onClick={() => insert("---", "", "", true)}>
              Horizontal rule
            </button>
          </div>
          <label>
            Article content
            <textarea
              aria-label="Article content"
              ref={ref}
              rows={22}
              maxLength={50000}
              value={value}
              onSelect={(e) => {
                selection.current = {
                  start: e.currentTarget.selectionStart,
                  end: e.currentTarget.selectionEnd,
                };
              }}
              onChange={(e) => onChange(e.target.value)}
            />
          </label>
        </>
      )}
      {images && (
        <div className="admin-picker">
          <button type="button" onClick={() => setImages(false)}>
            Close image library
          </button>
          <MediaLibrary
            allowUpload
            select={(item) => {
              insert(
                `![${item.alt_text.replace(/[\[\]\\]/g, "")}](${item.secure_url.replaceAll(")", "%29")})`,
                "",
                "",
                true,
              );
              setImages(false);
            }}
          />
        </div>
      )}
      {preview && (
        <div className="admin-preview">
          <Markdown content={value || "Nothing to preview yet."} />
        </div>
      )}
    </div>
  );
}
