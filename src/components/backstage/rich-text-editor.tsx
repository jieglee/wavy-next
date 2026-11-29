"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, Link2, Link2Off, List, ListOrdered, Pilcrow, Redo2, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Editor deskripsi (PLAN-v3 §5): paragraf, tebal, miring, list, link. Keluaran HTML; saat ditampilkan ke pelanggan
 * HTML disanitasi lagi oleh ConcertDescription (lib/sanitize), jadi editor tidak perlu dipercaya penuh.
 */
export function RichTextEditor({
  value,
  onChange,
  labelledBy,
  placeholder,
}: {
  value: string;
  onChange: (html: string) => void;
  labelledBy: string;
  placeholder?: string;
}) {
  const t = useTranslations("Backstage.editor");
  const editor = useEditor({
    // Next.js SSR: render setelah hidrasi supaya markup server & klien sama
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          protocols: ["http", "https"],
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
      }),
    ],
    content: value,
    editorProps: {
      attributes: {
        "aria-labelledby": labelledBy,
        "aria-multiline": "true",
        role: "textbox",
        class:
          "min-h-56 px-4 py-3 text-[15px] leading-6 text-foreground outline-none [&_a]:text-primary [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-6",
        ...(placeholder ? { "data-placeholder": placeholder } : {}),
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
  });

  // nilai dari luar (mis. muat ulang setelah simpan) -> sinkron tanpa menimpa saat mengetik
  useEffect(() => {
    if (!editor || editor.isFocused) return;
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (current !== value) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [editor, value]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            link: e.isActive("link"),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  function setLink() {
    if (!editor) return;
    const prev = (editor.getAttributes("link").href as string | undefined) ?? "https://";
    const url = window.prompt(t("linkPrompt"), prev);
    if (url === null) return;
    if (!url.trim()) return void editor.chain().focus().extendMarkRange("link").unsetLink().run();
    if (!/^https?:\/\//i.test(url.trim())) return void window.alert(t("linkInvalid"));
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  }

  const tools: { key: string; icon: typeof Bold; active?: boolean; disabled?: boolean; run: () => void }[] = editor
    ? [
        { key: "paragraph", icon: Pilcrow, run: () => editor.chain().focus().setParagraph().run() },
        { key: "bold", icon: Bold, active: state?.bold, run: () => editor.chain().focus().toggleBold().run() },
        { key: "italic", icon: Italic, active: state?.italic, run: () => editor.chain().focus().toggleItalic().run() },
        { key: "bulletList", icon: List, active: state?.bullet, run: () => editor.chain().focus().toggleBulletList().run() },
        { key: "orderedList", icon: ListOrdered, active: state?.ordered, run: () => editor.chain().focus().toggleOrderedList().run() },
        { key: "link", icon: Link2, active: state?.link, run: setLink },
        { key: "unlink", icon: Link2Off, disabled: !state?.link, run: () => editor.chain().focus().unsetLink().run() },
        { key: "undo", icon: Undo2, disabled: !state?.canUndo, run: () => editor.chain().focus().undo().run() },
        { key: "redo", icon: Redo2, disabled: !state?.canRedo, run: () => editor.chain().focus().redo().run() },
      ]
    : [];

  return (
    <div className="overflow-hidden rounded-lg border border-input bg-background focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/30">
      <div role="toolbar" aria-label={t("toolbar")} className="flex flex-wrap gap-0.5 border-b border-border bg-surface p-1">
        {tools.map(({ key, icon: Icon, active, disabled, run }) => (
          <button
            key={key}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={run}
            disabled={disabled}
            aria-pressed={active ?? undefined}
            aria-label={t(`tool.${key}`)}
            title={t(`tool.${key}`)}
            className={cn(
              "rounded-md p-2 text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:opacity-40",
              active && "bg-foreground text-background hover:bg-foreground hover:text-background"
            )}
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>
      {editor ? <EditorContent editor={editor} /> : <div className="min-h-56 animate-pulse bg-muted/40" aria-hidden />}
    </div>
  );
}
