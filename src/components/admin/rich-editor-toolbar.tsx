"use client";

import { useState, type ReactNode, type KeyboardEvent } from "react";
import type { Editor } from "@tiptap/react";
import type { SelectionBookmark } from "@tiptap/pm/state";
import { Popover } from "@base-ui/react/popover";
import { Tooltip } from "@base-ui/react/tooltip";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Columns3,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Merge,
  MoreHorizontal,
  Quote,
  Redo2,
  Rows3,
  SeparatorHorizontal,
  Split,
  Strikethrough,
  Table2,
  Trash2,
  Type,
  Underline,
  Undo2,
  Unlink,
  type LucideIcon,
} from "lucide-react";

function Hint({
  label,
  children,
}: {
  label: string;
  children: React.ReactElement;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner side="top" sideOffset={8}>
          <Tooltip.Popup className="rich-editor-tooltip">{label}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
function Control({
  label,
  icon: Icon,
  active,
  disabled,
  run,
}: {
  label: string;
  icon: LucideIcon;
  active?: boolean;
  disabled?: boolean;
  run: () => void;
}) {
  return (
    <Hint label={label}>
      <button
        type="button"
        className="rich-editor-control"
        data-rich-control
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={run}
      >
        <Icon size={17} aria-hidden="true" />
      </button>
    </Hint>
  );
}
function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rich-editor-group" role="group" aria-label={label}>
      {children}
    </div>
  );
}
function Menu({
  editor,
  label,
  icon: Icon,
  disabled,
  active,
  children,
}: {
  editor: Editor;
  label: string;
  icon: LucideIcon;
  disabled: boolean;
  active?: boolean;
  children: (apply: (command: () => void) => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<SelectionBookmark | null>(null);
  const [applied, setApplied] = useState(false);
  function changeOpen(next: boolean) {
    if (next) {
      setSelection(editor.state.selection.getBookmark());
      setApplied(false);
    }
    setOpen(next);
  }
  function apply(command: () => void) {
    if (disabled || !editor.isEditable) return;
    if (selection)
      editor.view.dispatch(
        editor.state.tr.setSelection(selection.resolve(editor.state.doc)),
      );
    setApplied(true);
    command();
    setOpen(false);
  }
  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Hint label={label}>
        <Popover.Trigger
          className="rich-editor-control rich-editor-menu-trigger"
          data-rich-control
          aria-label={label}
          data-active={active || undefined}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
        >
          <Icon size={17} aria-hidden="true" />
          <ChevronDown size={11} aria-hidden="true" />
        </Popover.Trigger>
      </Hint>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={8}>
          <Popover.Popup
            className="rich-editor-popover"
            finalFocus={() => (applied ? editor.view.dom : true)}
          >
            <Popover.Title className="rich-editor-menu-title">
              {label}
            </Popover.Title>
            {children(apply)}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
function MenuAction({
  label,
  icon: Icon,
  disabled,
  run,
}: {
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  run: () => void;
}) {
  return (
    <button
      className="rich-editor-menu-action"
      type="button"
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      <Icon size={16} aria-hidden="true" />
      {label}
    </button>
  );
}
const colors = [
  ["Navy", "#06142e"],
  ["Blue", "#2a68e1"],
  ["Gray", "#64748b"],
  ["Red", "#dc2626"],
  ["Orange", "#ea580c"],
  ["Yellow", "#ffff00"],
  ["Green", "#16a34a"],
  ["Purple", "#9333ea"],
] as const;
function ColorControl({
  editor,
  highlight,
  disabled,
}: {
  editor: Editor;
  highlight?: boolean;
  disabled: boolean;
}) {
  const [custom, setCustom] = useState(highlight ? "#ffff00" : "#06142e");
  const label = highlight ? "Highlight color" : "Text color";
  const current = highlight
    ? editor.getAttributes("highlight").color
    : editor.getAttributes("textStyle").color;
  function setColor(color: string) {
    const chain = editor.chain().focus();
    if (highlight) chain.setHighlight({ color }).run();
    else chain.setColor(color).run();
  }
  function clear() {
    const chain = editor.chain().focus();
    if (highlight) chain.unsetHighlight().run();
    else chain.unsetColor().run();
  }
  return (
    <Menu
      editor={editor}
      label={label}
      icon={highlight ? Highlighter : Type}
      disabled={disabled}
      active={Boolean(current)}
    >
      {(apply) => (
        <>
          <div className="rich-editor-palette">
            {colors.map(([name, color]) => (
              <button
                key={color}
                type="button"
                aria-label={`${label}: ${name}`}
                aria-pressed={current === color}
                title={name}
                style={{ backgroundColor: color }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => apply(() => setColor(color))}
              />
            ))}
          </div>
          <label className="rich-editor-custom-color">
            Custom color
            <input
              type="color"
              aria-label={`Custom ${label.toLowerCase()}`}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
          </label>
          <MenuAction
            label={`Apply ${label.toLowerCase()}`}
            icon={highlight ? Highlighter : Type}
            run={() => apply(() => setColor(custom))}
          />
          <MenuAction
            label={highlight ? "Clear highlight" : "Clear text color"}
            icon={Trash2}
            run={() => apply(clear)}
          />
        </>
      )}
    </Menu>
  );
}
const alignments = [
  ["left", AlignLeft],
  ["center", AlignCenter],
  ["right", AlignRight],
  ["justify", AlignJustify],
] as const;
function navigateToolbar(event: KeyboardEvent<HTMLDivElement>) {
  if (
    !(event.target instanceof HTMLButtonElement) ||
    !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
  )
    return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      "[data-rich-control]:not(:disabled)",
    ),
  );
  const current = controls.indexOf(event.target);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? controls.length - 1
        : (current + (event.key === "ArrowRight" ? 1 : -1) + controls.length) %
          controls.length;
  event.preventDefault();
  controls[next]?.focus();
}
export function RichEditorToolbar({
  editor,
  disabled,
  onLink,
  onImage,
}: {
  editor: Editor;
  disabled: boolean;
  onLink: () => void;
  onImage: () => void;
}) {
  const inTable = editor.isActive("table");
  const alignmentIcon =
    alignments.find(([alignment]) =>
      editor.isActive({ textAlign: alignment }),
    )?.[1] ?? AlignLeft;
  const formatting = [
    {
      label: "Bold",
      icon: Bold,
      active: editor.isActive("bold"),
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "Italic",
      icon: Italic,
      active: editor.isActive("italic"),
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "Underline",
      icon: Underline,
      active: editor.isActive("underline"),
      run: () => editor.chain().focus().toggleUnderline().run(),
    },
    {
      label: "Strikethrough",
      icon: Strikethrough,
      active: editor.isActive("strike"),
      run: () => editor.chain().focus().toggleStrike().run(),
    },
  ];
  const tableActions = [
    {
      label: "Add row",
      icon: Rows3,
      run: () => editor.chain().focus().addRowAfter().run(),
      can: editor.can().addRowAfter(),
    },
    {
      label: "Add column",
      icon: Columns3,
      run: () => editor.chain().focus().addColumnAfter().run(),
      can: editor.can().addColumnAfter(),
    },
    {
      label: "Delete row",
      icon: Rows3,
      run: () => editor.chain().focus().deleteRow().run(),
      can: editor.can().deleteRow(),
    },
    {
      label: "Delete column",
      icon: Columns3,
      run: () => editor.chain().focus().deleteColumn().run(),
      can: editor.can().deleteColumn(),
    },
    {
      label: "Merge cells",
      icon: Merge,
      run: () => editor.chain().focus().mergeCells().run(),
      can: editor.can().mergeCells(),
    },
    {
      label: "Split cell",
      icon: Split,
      run: () => editor.chain().focus().splitCell().run(),
      can: editor.can().splitCell(),
    },
    {
      label: "Delete table",
      icon: Trash2,
      run: () => editor.chain().focus().deleteTable().run(),
      can: editor.can().deleteTable(),
    },
  ];
  function heading(event: React.ChangeEvent<HTMLSelectElement>) {
    const chain = editor.chain().focus();
    if (event.target.value === "paragraph") chain.setParagraph().run();
    else
      chain
        .setHeading({
          level: Number(event.target.value) as 1 | 2 | 3 | 4 | 5 | 6,
        })
        .run();
  }
  return (
    <Tooltip.Provider delay={350}>
      <div
        className="rich-editor-toolbar"
        role="toolbar"
        aria-label="Text formatting"
        onKeyDown={navigateToolbar}
      >
        <Group label="Text style">
          <select
            className="rich-editor-heading"
            data-rich-control
            aria-label="Paragraph or heading"
            title="Paragraph or heading"
            disabled={disabled}
            value={
              editor.isActive("heading")
                ? String(editor.getAttributes("heading").level)
                : "paragraph"
            }
            onChange={heading}
          >
            <option value="paragraph">Paragraph</option>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                Heading {n}
              </option>
            ))}
          </select>
        </Group>
        <Group label="Formatting">
          {formatting.map((item) => (
            <Control key={item.label} {...item} disabled={disabled} />
          ))}
        </Group>
        <Group label="Colors">
          <ColorControl editor={editor} disabled={disabled} />
          <ColorControl editor={editor} highlight disabled={disabled} />
        </Group>
        <Group label="Lists">
          <Control
            label="Bullet list"
            icon={List}
            active={editor.isActive("bulletList")}
            disabled={disabled}
            run={() => editor.chain().focus().toggleBulletList().run()}
          />
          <Control
            label="Numbered list"
            icon={ListOrdered}
            active={editor.isActive("orderedList")}
            disabled={disabled}
            run={() => editor.chain().focus().toggleOrderedList().run()}
          />
        </Group>
        <Group label="Insert">
          <Control
            label="Link"
            icon={Link2}
            active={editor.isActive("link")}
            disabled={disabled}
            run={onLink}
          />
          <Control
            label="Insert image"
            icon={ImagePlus}
            disabled={disabled}
            run={onImage}
          />
          <Control
            label="Insert table"
            icon={Table2}
            disabled={disabled || inTable}
            run={() =>
              editor
                .chain()
                .focus()
                .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                .run()
            }
          />
          {inTable && (
            <Menu
              editor={editor}
              label="Table actions"
              icon={Table2}
              active
              disabled={disabled}
            >
              {(apply) =>
                tableActions.map((action) => (
                  <MenuAction
                    key={action.label}
                    label={action.label}
                    icon={action.icon}
                    disabled={!action.can}
                    run={() => apply(action.run)}
                  />
                ))
              }
            </Menu>
          )}
        </Group>
        <Group label="Alignment and more">
          <Menu
            editor={editor}
            label="Text alignment"
            icon={alignmentIcon}
            disabled={disabled}
          >
            {(apply) =>
              alignments.map(([alignment, Icon]) => (
                <button
                  key={alignment}
                  className="rich-editor-menu-action"
                  type="button"
                  aria-pressed={editor.isActive({ textAlign: alignment })}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    apply(() => {
                      editor.chain().focus().setTextAlign(alignment).run();
                    })
                  }
                >
                  <Icon size={16} aria-hidden="true" />
                  Align {alignment}
                </button>
              ))
            }
          </Menu>
          <Menu
            editor={editor}
            label="More formatting"
            icon={MoreHorizontal}
            disabled={disabled}
          >
            {(apply) => (
              <>
                <MenuAction
                  label="Blockquote"
                  icon={Quote}
                  run={() =>
                    apply(() => {
                      editor.chain().focus().toggleBlockquote().run();
                    })
                  }
                />
                <MenuAction
                  label="Horizontal separator"
                  icon={SeparatorHorizontal}
                  run={() =>
                    apply(() => {
                      editor.chain().focus().setHorizontalRule().run();
                    })
                  }
                />
                <MenuAction
                  label="Remove link"
                  icon={Unlink}
                  disabled={!editor.isActive("link")}
                  run={() =>
                    apply(() => {
                      editor.chain().focus().unsetLink().run();
                    })
                  }
                />
              </>
            )}
          </Menu>
        </Group>
        <Group label="History">
          <Control
            label="Undo"
            icon={Undo2}
            disabled={disabled || !editor.can().undo()}
            run={() => editor.chain().focus().undo().run()}
          />
          <Control
            label="Redo"
            icon={Redo2}
            disabled={disabled || !editor.can().redo()}
            run={() => editor.chain().focus().redo().run()}
          />
        </Group>
      </div>
    </Tooltip.Provider>
  );
}
