"use client";
import { useState } from "react";
import type { BlogInput } from "@/lib/api/blogs";
import { media } from "@/lib/api/media";
import type { Media } from "@/lib/api/types";
import {
  convertMarkdown,
  markdownHasImages,
} from "@/lib/blogs/convert-markdown";
import { validateRichDocument, type RichNode } from "@/lib/blogs/rich-text";
import { RichContent } from "@/components/blogs/rich-content";
import { Markdown } from "@/components/blogs/markdown";
import { MarkdownEditor } from "./markdown-editor";
import { RichEditor } from "./rich-editor";
import { Notice } from "./shared";
export function ArticleEditor({
  value,
  onChange,
  disabled,
}: {
  value: BlogInput;
  onChange: (
    fields: Pick<BlogInput, "content" | "content_format" | "content_json">,
  ) => void;
  disabled: boolean;
}) {
  const [proposal, setProposal] = useState<{
    document: RichNode;
    warnings: string[];
    source: string;
  }>();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function previewConversion() {
    setBusy(true);
    setError("");
    try {
      const assets: Media[] = [];
      const source = value.content || "";
      if (markdownHasImages(source)) {
        let page = 1;
        while (true) {
          const result = await media.list(page);
          assets.push(...result.items);
          if (page * result.page_size >= result.total) break;
          page++;
        }
      }
      setProposal({ ...convertMarkdown(source, assets), source });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (value.content_format === "tiptap_json_v1")
    return (
      <LoadedRichEditor
        value={value.content_json}
        disabled={disabled}
        onChange={(document) =>
          onChange({ content_format: "tiptap_json_v1", content_json: document })
        }
      />
    );

  return (
    <>
      <p>This article uses Markdown. It stays in Markdown when you save.</p>
      <MarkdownEditor
        value={value.content || ""}
        onChange={(content) =>
          onChange({ content_format: "markdown", content })
        }
      />
      <div className="admin-card">
        <button
          type="button"
          disabled={busy || disabled}
          onClick={previewConversion}
        >
          {busy ? "Preparing preview…" : "Preview rich-text conversion"}
        </button>
        <Notice error={error} />
        {proposal && (
          <>
            <h2>Review conversion</h2>
            <p>
              Formatting may differ. Unsupported HTML and code formatting cannot
              be retained; untracked images must be reinserted from the Media
              Library. Applying changes only this editor; saving explicitly
              switches the stored format. The backend retains the previously
              saved Markdown as read-only original source.
            </p>
            {proposal.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
            <h3>Markdown preview</h3>
            <Markdown content={proposal.source} />
            <h3>Rich-text preview</h3>
            <RichContent document={proposal.document} />
            <div className="admin-actions">
              <button
                type="button"
                disabled={proposal.source !== value.content}
                onClick={() => {
                  onChange({
                    content_format: "tiptap_json_v1",
                    content_json: proposal.document,
                  });
                  setProposal(undefined);
                }}
              >
                Apply rich-text conversion
              </button>
              <button type="button" onClick={() => setProposal(undefined)}>
                Keep Markdown
              </button>
            </div>
            {proposal.source !== value.content && (
              <p>The Markdown changed. Prepare a fresh conversion preview.</p>
            )}
          </>
        )}
      </div>
    </>
  );
}

function LoadedRichEditor({
  value,
  onChange,
  disabled,
}: {
  value: RichNode | undefined;
  onChange: (document: RichNode) => void;
  disabled: boolean;
}) {
  const [loadError] = useState(() => {
    try {
      validateRichDocument(value, false);
      return "";
    } catch (e) {
      return (e as Error).message;
    }
  });
  if (loadError || !value)
    return (
      <Notice
        error={`Cannot load this rich-text document: ${loadError}. Its content has not been replaced.`}
      />
    );
  return <RichEditor value={value} disabled={disabled} onChange={onChange} />;
}
