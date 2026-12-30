"use client"

import { cn } from "@/lib/utils"
import StarterKit from "@tiptap/starter-kit"
import { EditorContent, useEditor } from "@tiptap/react"
import { Bold, Check, Italic, Link2, List, ListOrdered, Redo2, Undo2, Unlink, X } from "lucide-react"
import { useState } from "react"

function ToolButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-40",
        active
          ? "border-primary/30 bg-primary/15 text-primary"
          : "border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  )
}

function normalizeHref(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const candidate = /^(https?:|mailto:)/i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? candidate : null
  } catch {
    return null
  }
}

export function RichTextEditor({
  value,
  onChange,
  ariaLabel,
  disabled,
}: {
  value: string
  onChange: (html: string) => void
  ariaLabel: string
  disabled?: boolean
}) {
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkValue, setLinkValue] = useState("")

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
        },
      }),
    ],
    content: value || "<p></p>",
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": ariaLabel,
        class:
          "min-h-28 px-3 py-2.5 text-sm leading-relaxed outline-none [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-primary [&_a]:underline [&_strong]:font-semibold [&_em]:italic",
      },
    },
    onUpdate: ({ editor: instance }) => onChange(instance.getHTML()),
  })

  if (!editor) {
    return <div className="min-h-36 rounded-xl border border-input bg-background" aria-hidden="true" />
  }

  function applyLink() {
    const href = normalizeHref(linkValue)
    if (!href) return
    editor?.chain().focus().extendMarkRange("link").setLink({ href }).run()
    setLinkValue("")
    setLinkOpen(false)
  }

  return (
    <div
      className={cn(
        "rounded-xl border border-input bg-background shadow-sm transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40",
        disabled && "opacity-50",
      )}
    >
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border px-2 py-1.5">
        <ToolButton label="Negrito" active={editor.isActive("bold")} disabled={disabled} onClick={() => editor.chain().focus().toggleBold().run()}>
          <Bold className="size-4" />
        </ToolButton>
        <ToolButton label="Itálico" active={editor.isActive("italic")} disabled={disabled} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Italic className="size-4" />
        </ToolButton>
        <ToolButton label="Lista com marcadores" active={editor.isActive("bulletList")} disabled={disabled} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <List className="size-4" />
        </ToolButton>
        <ToolButton label="Lista numerada" active={editor.isActive("orderedList")} disabled={disabled} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <ListOrdered className="size-4" />
        </ToolButton>
        <ToolButton
          label="Inserir link"
          active={editor.isActive("link") || linkOpen}
          disabled={disabled}
          onClick={() => {
            setLinkOpen((open) => !open)
            setLinkValue("")
          }}
        >
          <Link2 className="size-4" />
        </ToolButton>
        {editor.isActive("link") ? (
          <ToolButton label="Remover link" disabled={disabled} onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}>
            <Unlink className="size-4" />
          </ToolButton>
        ) : null}
        <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
        <ToolButton label="Desfazer" disabled={disabled || !editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
          <Undo2 className="size-4" />
        </ToolButton>
        <ToolButton label="Refazer" disabled={disabled || !editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
          <Redo2 className="size-4" />
        </ToolButton>
      </div>
      {linkOpen ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/40 px-2 py-2">
          <input
            aria-label="Endereço do link"
            value={linkValue}
            onChange={(event) => setLinkValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                applyLink()
              }
            }}
            placeholder="https://exemplo.com.br"
            className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
          />
          <button
            type="button"
            onClick={applyLink}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Check className="size-3.5" /> Aplicar
          </button>
          <button
            type="button"
            aria-label="Cancelar link"
            onClick={() => {
              setLinkOpen(false)
              setLinkValue("")
            }}
            className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}
      <EditorContent editor={editor} />
    </div>
  )
}
