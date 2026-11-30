/* eslint-disable @next/next/no-img-element -- Backend-resolved media URLs use direct Cloudinary delivery. */
import {
  Fragment,
  createElement,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  validateRichDocument,
  type RichNode,
  type RichMark,
} from "@/lib/blogs/rich-text";
import "./rich-content.css";
function markText(child: ReactNode, mark: RichMark, key: number): ReactNode {
  const a = mark.attrs || {};
  switch (mark.type) {
    case "bold":
      return <strong key={key}>{child}</strong>;
    case "italic":
      return <em key={key}>{child}</em>;
    case "underline":
      return <u key={key}>{child}</u>;
    case "strike":
      return <s key={key}>{child}</s>;
    case "textStyle":
      return (
        <span key={key} style={{ color: a.color as string | undefined }}>
          {child}
        </span>
      );
    case "highlight":
      return (
        <mark
          key={key}
          style={{ backgroundColor: a.color as string | undefined }}
        >
          {child}
        </mark>
      );
    case "link":
      return (
        <a
          key={key}
          href={String(a.href)}
          target={a.target as string | undefined}
          rel={
            a.target === "_blank"
              ? "noopener noreferrer"
              : (a.rel as string | undefined)
          }
        >
          {child}
        </a>
      );
    default:
      return child;
  }
}
export function RichContent({ document }: { document: unknown }) {
  try {
    validateRichDocument(document, false);
  } catch {
    return (
      <p role="alert">This article’s content could not be displayed safely.</p>
    );
  }
  let heading = 0;
  function render(node: RichNode, key: number): ReactNode {
    const a = node.attrs || {};
    const children = node.content?.map(render);
    const style: CSSProperties = {
      textAlign: a.textAlign as CSSProperties["textAlign"],
    };
    switch (node.type) {
      case "doc":
        return children;
      case "text":
        return (
          <Fragment key={key}>
            {(node.marks || []).reduce<ReactNode>(
              (text, mark, i) => markText(text, mark, i),
              node.text,
            )}
          </Fragment>
        );
      case "hardBreak":
        return (
          <span key={key}>
            {(node.marks || []).reduce<ReactNode>(
              (text, mark, i) => markText(text, mark, i),
              <br />,
            )}
          </span>
        );
      case "paragraph":
        return (
          <p key={key} style={style}>
            {children?.length ? children : <br />}
          </p>
        );
      case "heading":
        return createElement(
          `h${a.level}`,
          { key, id: `section-${heading++}`, style },
          children,
        );
      case "horizontalRule":
        return <hr key={key} />;
      case "blockquote":
        return <blockquote key={key}>{children}</blockquote>;
      case "bulletList":
        return <ul key={key}>{children}</ul>;
      case "orderedList":
        return (
          <ol
            key={key}
            start={a.start as number | undefined}
            type={a.type as "1" | "a" | "A" | "i" | "I" | undefined}
          >
            {children}
          </ol>
        );
      case "listItem":
        return <li key={key}>{children}</li>;
      case "table":
        return (
          <div className="rich-table-wrap" key={key}>
            <table>
              <colgroup>
                {(node.content?.[0]?.content || [])
                  .flatMap((cell) =>
                    Array.from(
                      { length: Number(cell.attrs?.colspan ?? 1) },
                      (_, i) =>
                        (cell.attrs?.colwidth as number[] | undefined)?.[i] ||
                        0,
                    ),
                  )
                  .map((width, i) => (
                    <col
                      key={i}
                      style={width ? { width: `${width}px` } : undefined}
                    />
                  ))}
              </colgroup>
              <tbody>{children}</tbody>
            </table>
          </div>
        );
      case "tableRow":
        return <tr key={key}>{children}</tr>;
      case "tableCell":
      case "tableHeader":
        return createElement(
          node.type === "tableCell" ? "td" : "th",
          { key, colSpan: a.colspan, rowSpan: a.rowspan },
          children,
        );
      case "image":
        return a.src ? (
          <img
            key={key}
            src={String(a.src)}
            alt={String(a.alt || "")}
            title={a.title as string | undefined}
            width={a.width as number | undefined}
            height={a.height as number | undefined}
            loading="lazy"
          />
        ) : (
          <p key={key}>Image unavailable</p>
        );
      default:
        return null;
    }
  }
  return <div className="rich-content">{render(document, 0)}</div>;
}
