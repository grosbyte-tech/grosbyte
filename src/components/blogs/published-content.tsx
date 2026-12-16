import { createElement, Fragment, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { BlogPost } from "@/lib/blogs/types";

interface Node {
  type: string;
  attrs?: Record<string, unknown>;
  content?: unknown[];
  marks?: { type?: string; attrs?: Record<string, unknown> }[];
  text?: string;
}

function node(value: unknown): Node | undefined {
  return value != null &&
    typeof value === "object" &&
    typeof (value as Node).type === "string"
    ? (value as Node)
    : undefined;
}

function safeUrl(value: unknown, image = false) {
  if (
    typeof value !== "string" ||
    /[\s\\\p{Cc}]/u.test(value) ||
    /%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(value)
  )
    return;
  if (value.startsWith("/") && !/^\/(?:\/|%2f)/i.test(value)) return value;
  if (!image && value.startsWith("#")) return value;
  try {
    const url = new URL(value);
    if (url.username || url.password) return;
    if (url.protocol === "https:") return url.href;
    if (
      !image &&
      (url.protocol === "http:" ||
        (url.protocol === "mailto:" && !url.search && !url.hash))
    )
      return url.href;
  } catch {
    return;
  }
}

function plainText(value: unknown): string {
  const item = node(value);
  return item?.text ?? item?.content?.map(plainText).join("") ?? "";
}

export function publishedHeadings(content: NonNullable<BlogPost["content"]>) {
  if (content.format === "markdown") {
    const headings: { id: string; heading: string }[] = [];
    let fence: string | undefined;
    content.value.split("\n").forEach((line, index) => {
      const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1]?.[0];
      if (marker) {
        if (!fence || fence === marker) fence = fence ? undefined : marker;
        return;
      }
      const match =
        !fence && /^ {0,3}#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/.exec(line);
      if (match)
        headings.push({ id: "heading-line-" + (index + 1), heading: match[1] });
    });
    return headings;
  }
  const headings: { id: string; heading: string }[] = [];
  function walk(value: unknown, path: string) {
    const item = node(value);
    if (item?.type === "heading")
      headings.push({ id: "heading-" + path, heading: plainText(item) });
    item?.content?.forEach((child, index) => walk(child, path + "-" + index));
  }
  walk(content.value, "root");
  return headings;
}

const tags: Record<string, string> = {
  paragraph: "p",
  bulletList: "ul",
  orderedList: "ol",
  listItem: "li",
  blockquote: "blockquote",
  horizontalRule: "hr",
  hardBreak: "br",
  table: "table",
  tableRow: "tr",
  tableCell: "td",
  tableHeader: "th",
};
const markTags: Record<string, string> = {
  bold: "strong",
  italic: "em",
  underline: "u",
  strike: "s",
};
const validColor = (value: unknown) =>
  typeof value === "string" &&
  /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)
    ? value
    : undefined;
const size = (value: unknown, max: number) =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value > 0 &&
  value <= max
    ? value
    : undefined;

function renderNode(value: unknown, path = "root", depth = 0): ReactNode {
  const item = node(value);
  if (!item || depth > 32) return null;
  const attrs = item.attrs ?? {};
  const children = item.content?.map((child, index) =>
    renderNode(child, path + "-" + index, depth + 1),
  );
  const alignment =
    attrs.textAlign === "left" ||
    attrs.textAlign === "center" ||
    attrs.textAlign === "right" ||
    attrs.textAlign === "justify"
      ? attrs.textAlign
      : undefined;

  if (item.type === "doc") return <Fragment key={path}>{children}</Fragment>;
  if (item.type === "text") {
    let fragment: ReactNode = item.text;
    for (const mark of item.marks ?? []) {
      if (mark.type && Object.hasOwn(markTags, mark.type))
        fragment = createElement(markTags[mark.type], null, fragment);
      else if (mark.type === "link") {
        const href = safeUrl(mark.attrs?.href);
        if (href)
          fragment = (
            <a
              href={href}
              target={mark.attrs?.target === "_blank" ? "_blank" : undefined}
              rel="noopener noreferrer"
            >
              {fragment}
            </a>
          );
      } else if (mark.type === "textStyle" || mark.type === "highlight") {
        const color = validColor(mark.attrs?.color);
        fragment =
          mark.type === "highlight" ? (
            <mark style={{ backgroundColor: color }}>{fragment}</mark>
          ) : (
            <span style={{ color }}>{fragment}</span>
          );
      }
    }
    return <Fragment key={path}>{fragment}</Fragment>;
  }
  if (item.type === "heading")
    return createElement(
      "h" + (size(attrs.level, 6) ?? 2),
      {
        key: path,
        id: "heading-" + path,
        style: { textAlign: alignment },
      },
      children,
    );
  if (item.type === "image") {
    const src = safeUrl(attrs.src, true);
    if (!src) return null;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={path}
        src={src}
        alt={typeof attrs.alt === "string" ? attrs.alt : ""}
        title={typeof attrs.title === "string" ? attrs.title : undefined}
        width={size(attrs.width, 8192)}
        height={size(attrs.height, 8192)}
        loading="lazy"
        className="max-w-full"
      />
    );
  }
  if (!Object.hasOwn(tags, item.type)) return null;
  if (item.type === "table")
    return (
      <table key={path}>
        <tbody>{children}</tbody>
      </table>
    );
  const props =
    item.type === "tableCell" || item.type === "tableHeader"
      ? { colSpan: size(attrs.colspan, 20), rowSpan: size(attrs.rowspan, 20) }
      : item.type === "orderedList"
        ? {
            start: size(attrs.start, 1_000_000),
            type: ["1", "a", "A", "i", "I"].includes(String(attrs.type))
              ? attrs.type
              : undefined,
          }
        : item.type === "paragraph"
          ? { style: { textAlign: alignment } }
          : {};
  return createElement(tags[item.type], { key: path, ...props }, children);
}

export function PublishedContent({
  content,
}: {
  content: NonNullable<BlogPost["content"]>;
}) {
  return (
    <div className="article-section">
      {content.format === "tiptap" ? (
        renderNode(content.value)
      ) : (
        <Markdown
          skipHtml
          remarkPlugins={[remarkGfm]}
          urlTransform={(url, key) => safeUrl(url, key === "src") ?? ""}
          components={{
            h1: ({ node, children }) => (
              <h1 id={"heading-line-" + node?.position?.start.line}>
                {children}
              </h1>
            ),
            h2: ({ node, children }) => (
              <h2 id={"heading-line-" + node?.position?.start.line}>
                {children}
              </h2>
            ),
            h3: ({ node, children }) => (
              <h3 id={"heading-line-" + node?.position?.start.line}>
                {children}
              </h3>
            ),
            h4: ({ node, children }) => (
              <h4 id={"heading-line-" + node?.position?.start.line}>
                {children}
              </h4>
            ),
            h5: ({ node, children }) => (
              <h5 id={"heading-line-" + node?.position?.start.line}>
                {children}
              </h5>
            ),
            h6: ({ node, children }) => (
              <h6 id={"heading-line-" + node?.position?.start.line}>
                {children}
              </h6>
            ),
            img: ({ src, alt }) =>
              src && typeof src === "string" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt={alt ?? ""}
                  className="max-w-full"
                  loading="lazy"
                />
              ) : null,
          }}
        >
          {content.value}
        </Markdown>
      )}
    </div>
  );
}
