/** The allowlist mirrors FRONTEND_API_INTEGRATION.md's tiptap_json_v1 contract. */
export interface RichMark {
  type: string;
  attrs?: Record<string, unknown>;
}
export interface RichNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  marks?: RichMark[];
  text?: string;
}
export const emptyDocument: RichNode = {
  type: "doc",
  content: [{ type: "paragraph" }],
};
export const contentFormats = ["markdown", "tiptap_json_v1"] as const;
export type ContentFormat = (typeof contentFormats)[number];
const uuid =
  /^(?!00000000-0000-0000-0000-000000000000$)[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const controls = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/;
export function validText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    Array.from(value).length <= max &&
    !controls.test(value) &&
    value.isWellFormed()
  );
}
export function safeRichLink(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !value ||
    new TextEncoder().encode(value).length > 2048 ||
    /[\s\\\u0000-\u001f\u007f-\u009f]/.test(value) ||
    /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(value)
  )
    return false;
  try {
    if (/[\u0000-\u001f\u007f-\u009f\\]/.test(decodeURIComponent(value)))
      return false;
  } catch {
    return false;
  }
  if (value.startsWith("#")) return true;
  if (value.startsWith("/")) return !value.startsWith("//");
  if (/^mailto:/i.test(value))
    return /^mailto:[^@?&#<>]+@[^@?&#<>]+\.[^@?&#<>]+$/i.test(value);
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}
export function safeRichImage(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("https://") &&
    safeRichLink(value)
  );
}
export function normalizeColor(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") return null;
  if (/^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(value))
    return value.toLowerCase();
  const rgb = value.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$/i,
  );
  if (!rgb || rgb.slice(1, 4).some((v) => Number(v) > 255)) return null;
  return (
    "#" +
    rgb
      .slice(1, 4)
      .map((v) => Number(v).toString(16).padStart(2, "0"))
      .join("") +
    (rgb[4] !== undefined
      ? Math.round(Number(rgb[4]) * 255)
          .toString(16)
          .padStart(2, "0")
      : "")
  );
}
const attrs: Record<string, string[]> = {
  doc: [],
  paragraph: ["textAlign"],
  heading: ["level", "textAlign"],
  text: [],
  hardBreak: [],
  horizontalRule: [],
  blockquote: [],
  bulletList: [],
  orderedList: ["start", "type"],
  listItem: [],
  table: [],
  tableRow: [],
  tableCell: ["colspan", "rowspan", "colwidth"],
  tableHeader: ["colspan", "rowspan", "colwidth"],
  image: ["mediaId", "src", "alt", "title", "width", "height"],
};
const markAttrs: Record<string, string[]> = {
  bold: [],
  italic: [],
  underline: [],
  strike: [],
  textStyle: ["color"],
  highlight: ["color"],
  link: ["href", "target", "rel", "class"],
};
const blocks = [
  "paragraph",
  "heading",
  "blockquote",
  "bulletList",
  "orderedList",
  "horizontalRule",
  "table",
  "image",
];
function fail(message: string): never {
  throw new Error(`Article content: ${message}`);
}
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function keys(value: Record<string, unknown>, allowed: string[]) {
  const unsupported = Object.keys(value).filter((k) => !allowed.includes(k));
  if (unsupported.length)
    fail(`unsupported field or attribute: ${unsupported.join(", ")}.`);
}
function integer(value: unknown, min: number, max: number) {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}
function attributes(value: unknown, allowed: string[]) {
  if (value === undefined) return {};
  if (!object(value)) fail("invalid attributes.");
  keys(value, allowed);
  return value;
}
export function validateRichDocument(
  value: unknown,
  meaningful = true,
): asserts value is RichNode {
  if (new TextEncoder().encode(JSON.stringify(value)).length > 262144)
    fail("document exceeds 256 KiB.");
  let nodes = 0,
    characters = 0,
    images = 0,
    hasContent = false;
  function visit(raw: unknown, depth: number, parent?: string): RichNode {
    if (!object(raw)) fail("invalid node.");
    keys(raw, ["type", "attrs", "content", "marks", "text"]);
    const type = raw.type;
    if (typeof type !== "string" || !Object.hasOwn(attrs, type))
      fail("unsupported node.");
    if (++nodes > 5000 || depth > 32) fail("maximum 5000 nodes and depth 32.");
    const a = attributes(raw.attrs, attrs[type]);
    if (raw.content !== undefined && !Array.isArray(raw.content))
      fail("invalid children.");
    const children = (raw.content || []) as RichNode[];
    if (type !== "text" && raw.text !== undefined)
      fail("text belongs only on text nodes.");
    if (type === "text") {
      if (!validText(raw.text, 100000) || !raw.text.length || children.length)
        fail("invalid text.");
      characters += Array.from(raw.text).length;
      if (raw.text.trim()) hasContent = true;
    }
    if (
      ["text", "hardBreak", "horizontalRule", "image"].includes(type) &&
      children.length
    )
      fail("leaf node cannot contain children.");
    if (raw.marks !== undefined) {
      if (!["text", "hardBreak"].includes(type) || !Array.isArray(raw.marks))
        fail("invalid marks.");
      const seen = new Set();
      for (const mark of raw.marks) {
        if (
          !object(mark) ||
          typeof mark.type !== "string" ||
          !Object.hasOwn(markAttrs, mark.type) ||
          seen.has(mark.type)
        )
          fail("unsupported or duplicate mark.");
        keys(mark, ["type", "attrs"]);
        seen.add(mark.type);
        const m = attributes(mark.attrs, markAttrs[mark.type]);
        if (
          ["textStyle", "highlight"].includes(mark.type) &&
          m.color != null &&
          (typeof m.color !== "string" ||
            !/^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(m.color))
        )
          fail("use hexadecimal colors.");
        if (mark.type === "link") {
          if (
            !safeRichLink(m.href) ||
            !(
              m.target == null || ["_self", "_blank"].includes(String(m.target))
            ) ||
            m.class != null
          )
            fail("unsafe link.");
          if (
            m.rel != null &&
            (typeof m.rel !== "string" ||
              m.rel.length > 100 ||
              m.rel
                .split(/\s+/)
                .filter(Boolean)
                .some(
                  (v) => !["noopener", "noreferrer", "nofollow"].includes(v),
                ))
          )
            fail("invalid link relation.");
        }
      }
    }
    if (
      a.textAlign != null &&
      !["left", "center", "right", "justify"].includes(String(a.textAlign))
    )
      fail("invalid alignment.");
    if (type === "heading" && !integer(a.level, 1, 6))
      fail("heading level must be 1–6.");
    if (
      type === "orderedList" &&
      ((a.start != null && !integer(a.start, 1, 1000000)) ||
        (a.type != null &&
          (typeof a.type !== "string" ||
            !["1", "a", "A", "i", "I"].includes(a.type))))
    )
      fail("invalid numbered list.");
    if (type === "image") {
      if (typeof a.mediaId !== "string" || !uuid.test(a.mediaId))
        fail("select images from the Media Library.");
      if (a.src != null && !safeRichImage(a.src)) fail("unsafe image URL.");
      for (const key of ["alt", "title"])
        if (a[key] != null && !validText(a[key], 500))
          fail("invalid image description.");
      for (const key of ["width", "height"])
        if (a[key] != null && !integer(a[key], 1, 8192))
          fail("invalid image dimensions.");
      if (++images > 100) fail("maximum 100 images.");
      hasContent = true;
    }
    if (["tableCell", "tableHeader"].includes(type)) {
      for (const k of ["colspan", "rowspan"])
        if (a[k] !== undefined && !integer(a[k], 1, 20))
          fail("invalid table span.");
      if (
        a.colwidth != null &&
        (!Array.isArray(a.colwidth) ||
          a.colwidth.length !== (a.colspan ?? 1) ||
          a.colwidth.some((v) => !integer(v, 0, 4096)))
      )
        fail("invalid column widths.");
    }
    let allowed = blocks;
    if (["paragraph", "heading"].includes(type))
      allowed = ["text", "hardBreak"];
    else if (["bulletList", "orderedList"].includes(type))
      allowed = ["listItem"];
    else if (type === "table") allowed = ["tableRow"];
    else if (type === "tableRow") allowed = ["tableCell", "tableHeader"];
    else if (["tableCell", "tableHeader"].includes(type))
      allowed = blocks.filter((v) => v !== "table");
    if (type === "doc" && parent) fail("nested document.");
    if (
      [
        "doc",
        "blockquote",
        "bulletList",
        "orderedList",
        "listItem",
        "table",
        "tableRow",
        "tableCell",
        "tableHeader",
      ].includes(type) &&
      !children.length
    )
      fail("container needs content.");
    if (type === "listItem" && children[0]?.type !== "paragraph")
      fail("list items must start with a paragraph.");
    if (
      (type === "table" && children.length > 100) ||
      (type === "tableRow" && children.length > 20)
    )
      fail("table exceeds row/column limits.");
    for (const child of children) {
      if (!object(child) || !allowed.includes(String(child.type)))
        fail("invalid node nesting.");
      visit(child, depth + 1, type);
    }
    if (type === "table") validateGrid(children);
    return raw as unknown as RichNode;
  }
  if (!object(value) || value.type !== "doc") fail("root must be a document.");
  visit(value, 1);
  if (characters > 100000) fail("maximum 100000 text characters.");
  if (meaningful && !hasContent)
    fail("enter text or insert an image before saving.");
}
function validateGrid(rows: RichNode[]) {
  const grid: boolean[][] = rows.map(() => []);
  let width = 0;
  rows.forEach((row, r) => {
    let col = 0;
    for (const cell of row.content || []) {
      while (grid[r][col]) col++;
      const span = Number(cell.attrs?.colspan ?? 1),
        height = Number(cell.attrs?.rowspan ?? 1);
      if (col + span > 20 || r + height > rows.length)
        fail("invalid table grid.");
      for (let y = r; y < r + height; y++)
        for (let x = col; x < col + span; x++) {
          if (grid[y][x]) fail("overlapping table cells.");
          grid[y][x] = true;
        }
      col += span;
    }
    width = Math.max(width, grid[r].length);
  });
  if (
    grid.some(
      (row) =>
        row.length !== width ||
        Array.from({ length: width }, (_, i) => !row[i]).some(Boolean),
    )
  )
    fail("table must be rectangular.");
}
export function richText(node?: RichNode): string {
  return node?.text || (node?.content || []).map(richText).join(" ");
}
export function richHeadings(doc?: RichNode) {
  const headings: { id: string; heading: string }[] = [];
  function visit(node: RichNode) {
    if (node.type === "heading")
      headings.push({
        id: `section-${headings.length}`,
        heading: richText(node),
      });
    node.content?.forEach(visit);
  }
  if (doc) visit(doc);
  return headings;
}
