"use client";
import type { Attributes } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { TextStyle, Color } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import {
  Table,
  TableRow,
  TableCell,
  TableHeader,
} from "@tiptap/extension-table";
import { normalizeColor, safeRichLink } from "./rich-text";
function browserColor(value: unknown) {
  const hex = normalizeColor(value);
  if (hex || typeof value !== "string") return hex;
  if (
    !/^[a-z]+$/i.test(value) ||
    !CSS.supports("color", value) ||
    ["inherit", "initial", "unset", "currentcolor", "revert"].includes(
      value.toLowerCase(),
    )
  )
    return null;
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return null;
  context.fillStyle = value;
  return normalizeColor(context.fillStyle);
}
const ContractColor = Color.extend({
  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          color: {
            default: null,
            parseHTML: (element) => browserColor(element.style.color),
            renderHTML: (attributes) =>
              attributes.color ? { style: `color: ${attributes.color}` } : {},
          },
        },
      },
    ];
  },
});
const ContractHighlight = Highlight.extend({
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) =>
          browserColor(
            element.getAttribute("data-color") || element.style.backgroundColor,
          ),
        renderHTML: (attributes) =>
          attributes.color
            ? {
                "data-color": attributes.color,
                style: `background-color: ${attributes.color}; color: inherit`,
              }
            : {},
      },
    };
  },
});
const TrackedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      mediaId: {
        default: null,
        renderHTML: (attributes) => ({ "data-media-id": attributes.mediaId }),
      },
    };
  },
  // Only the library inserts images. Pasted URLs/HTML cannot create untracked nodes.
  parseHTML() {
    return [];
  },
  addInputRules() {
    return [];
  },
});
const cellContent =
  "(paragraph|heading|blockquote|bulletList|orderedList|horizontalRule|image)+";
const ContractCell = TableCell.extend({
  content: cellContent,
  addAttributes() {
    const parent: Attributes = this.parent?.() ?? {};
    return {
      colspan: parent.colspan,
      rowspan: parent.rowspan,
      colwidth: parent.colwidth,
    };
  },
});
const ContractHeader = TableHeader.extend({
  content: cellContent,
  addAttributes() {
    const parent: Attributes = this.parent?.() ?? {};
    return {
      colspan: parent.colspan,
      rowspan: parent.rowspan,
      colwidth: parent.colwidth,
    };
  },
});
const ContractLink = Link.extend({
  addAttributes() {
    const parent: Attributes = this.parent?.() ?? {};
    return {
      href: parent.href,
      target: parent.target,
      rel: parent.rel,
      class: parent.class,
    };
  },
});
export function richExtensions() {
  return [
    StarterKit.configure({
      code: false,
      codeBlock: false,
      trailingNode: false,
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: false,
    }),
    ContractLink.configure({
      openOnClick: false,
      isAllowedUri: safeRichLink,
      HTMLAttributes: {
        target: "_blank",
        rel: "noopener noreferrer",
        class: null,
      },
    }),
    TextStyle,
    ContractColor,
    ContractHighlight.configure({ multicolor: true }),
    TextAlign.configure({
      types: ["heading", "paragraph"],
      defaultAlignment: null,
    }),
    Table.configure({ resizable: false }),
    TableRow,
    ContractCell,
    ContractHeader,
    TrackedImage.configure({ inline: false, allowBase64: false }),
  ];
}
