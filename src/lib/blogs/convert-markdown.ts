import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import type { Media } from "@/lib/api/types";
import {
  safeRichLink,
  validateRichDocument,
  type RichNode,
  type RichMark,
} from "./rich-text";
interface MarkdownNode {
  type: string;
  value?: string;
  children?: MarkdownNode[];
  depth?: number;
  url?: string;
  title?: string | null;
  alt?: string | null;
  ordered?: boolean;
  start?: number | null;
  identifier?: string;
  align?: ("left" | "right" | "center" | null)[];
}
function parse(source: string) {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .parse(source) as MarkdownNode;
}
export function markdownHasImages(source: string) {
  return /"type":"image(?:Reference)?"/.test(JSON.stringify(parse(source)));
}
export function convertMarkdown(source: string, media: Media[] = []) {
  const tree = parse(source),
    warnings = new Set<string>(),
    definitions = new Map<string, MarkdownNode>();
  function scan(n: MarkdownNode) {
    if (n.type === "definition" && n.identifier)
      definitions.set(n.identifier, n);
    n.children?.forEach(scan);
  }
  scan(tree);
  function text(value: string): RichNode[] {
    return value ? [{ type: "text", text: value }] : [];
  }
  function inline(n: MarkdownNode, marks: RichMark[] = []): RichNode[] {
    const children = () => (n.children || []).flatMap((c) => inline(c, marks));
    if (n.type === "text" || n.type === "inlineCode") {
      if (n.type === "inlineCode")
        warnings.add("Code formatting becomes plain text.");
      return text(n.value || "").map((t) => ({
        ...t,
        ...(marks.length ? { marks } : {}),
      }));
    }
    const mark = { strong: "bold", emphasis: "italic", delete: "strike" }[
      n.type
    ];
    if (mark)
      return (n.children || []).flatMap((c) =>
        inline(c, [...marks, { type: mark }]),
      );
    if (n.type === "break")
      return [{ type: "hardBreak", ...(marks.length ? { marks } : {}) }];
    if (n.type === "link" || n.type === "linkReference") {
      const link =
        n.type === "linkReference" ? definitions.get(n.identifier || "") : n;
      if (link?.url && safeRichLink(link.url))
        return (n.children || []).flatMap((c) =>
          inline(c, [
            ...marks,
            {
              type: "link",
              attrs: {
                href: link.url,
                target: "_blank",
                rel: "noopener noreferrer",
              },
            },
          ]),
        );
      warnings.add("Unsafe or unresolved links lose their link formatting.");
      return children();
    }
    if (n.type === "image" || n.type === "imageReference") {
      const image =
        n.type === "imageReference" ? definitions.get(n.identifier || "") : n;
      const asset = media.find((m) => m.secure_url === image?.url);
      if (asset)
        return [
          {
            type: "image",
            attrs: {
              mediaId: asset.id,
              src: asset.secure_url,
              alt: n.alt || asset.alt_text,
              title: image?.title || null,
              width: asset.width,
              height: asset.height,
            },
          },
        ];
      warnings.add(
        "Images not matched to a Media Library asset are replaced with their alternative text. Reinsert them from the library after conversion.",
      );
      return text(
        n.alt ? `[Image: ${n.alt}]` : "[Image: select from Media Library]",
      );
    }
    if (n.type === "html") {
      warnings.add("Raw HTML is omitted.");
      return [];
    }
    warnings.add("Unsupported Markdown constructs may become plain text.");
    return n.value ? text(n.value) : children();
  }
  function paragraph(
    n: MarkdownNode,
    type = "paragraph",
    attrs?: Record<string, unknown>,
  ): RichNode[] {
    const output: RichNode[] = [];
    let pending: RichNode[] = [];
    function flush() {
      if (pending.length) {
        output.push({ type, ...(attrs ? { attrs } : {}), content: pending });
        pending = [];
      }
    }
    for (const node of (n.children || []).flatMap((c) => inline(c))) {
      if (node.type === "image") {
        flush();
        output.push(node);
      } else pending.push(node);
    }
    flush();
    return output.length ? output : [{ type, ...(attrs ? { attrs } : {}) }];
  }
  function block(n: MarkdownNode): RichNode[] {
    switch (n.type) {
      case "root":
        return (n.children || []).flatMap(block);
      case "definition":
        return [];
      case "paragraph":
        return paragraph(n);
      case "heading":
        return paragraph(n, "heading", { level: n.depth || 2 });
      case "blockquote":
        return [
          { type: "blockquote", content: (n.children || []).flatMap(block) },
        ];
      case "list":
        return [
          {
            type: n.ordered ? "orderedList" : "bulletList",
            ...(n.ordered ? { attrs: { start: n.start || 1 } } : {}),
            content: (n.children || []).flatMap(block),
          },
        ];
      case "listItem": {
        const content = (n.children || []).flatMap(block);
        if (content[0]?.type !== "paragraph")
          content.unshift({ type: "paragraph" });
        return [{ type: "listItem", content }];
      }
      case "thematicBreak":
        return [{ type: "horizontalRule" }];
      case "code":
        warnings.add("Code blocks become plain text paragraphs.");
        return [{ type: "paragraph", content: text(n.value || "") }];
      case "table":
        return [
          {
            type: "table",
            content: (n.children || []).map((row, r) => ({
              type: "tableRow",
              content: (row.children || []).map((cell, c) => ({
                type: r === 0 ? "tableHeader" : "tableCell",
                attrs: { colspan: 1, rowspan: 1, colwidth: null },
                content: paragraph(
                  cell,
                  "paragraph",
                  n.align?.[c] ? { textAlign: n.align[c] } : undefined,
                ),
              })),
            })),
          },
        ];
      case "html":
        warnings.add("Raw HTML is omitted.");
        return [];
      default:
        warnings.add("Unsupported Markdown constructs may become plain text.");
        return n.children
          ? n.children.flatMap(block)
          : [{ type: "paragraph", content: text(n.value || "") }];
    }
  }
  const document: RichNode = { type: "doc", content: block(tree) };
  validateRichDocument(document);
  return { document, warnings: [...warnings] };
}
