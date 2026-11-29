/* eslint-disable @next/next/no-img-element -- Markdown images use direct delivery URLs. */
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
export function safeMarkdownUrl(value: string) {
  if (
    /^(https?:\/\/|mailto:)/i.test(value) ||
    /^\/(?!\/)/.test(value) ||
    value.startsWith("#")
  )
    return value;
  return "";
}
export function Markdown({ content }: { content: string }) {
  let heading = 0;
  return (
    <div className="article-section markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={safeMarkdownUrl}
        components={{
          h1: ({ children }) => <h2 id={`section-${heading++}`}>{children}</h2>,
          h2: ({ children }) => <h2 id={`section-${heading++}`}>{children}</h2>,
          h3: ({ children }) => <h3 id={`section-${heading++}`}>{children}</h3>,
          h4: ({ children }) => <h4 id={`section-${heading++}`}>{children}</h4>,
          h5: ({ children }) => <h5 id={`section-${heading++}`}>{children}</h5>,
          h6: ({ children }) => <h6 id={`section-${heading++}`}>{children}</h6>,
          img: ({ src, alt }) =>
            typeof src === "string" && /^https?:\/\//i.test(src) ? (
              <img src={src} alt={alt || ""} loading="lazy" />
            ) : null,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
