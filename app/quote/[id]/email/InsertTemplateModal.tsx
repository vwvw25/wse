'use client'

import React, { useState, useMemo, useRef, useEffect } from 'react'
import { createBrowserClient } from '@/lib/supabase'
import type { EmailTemplate } from '@/types/quote'
import { gmailBodyStyle } from '@/lib/email-style'

interface Props {
  templates: EmailTemplate[]
  // Resolves {{fields}} against the current event/quote — same as the main composer.
  fill: (body: string) => string
  onInsert: (html: string) => void
  onTemplatesChange: (templates: EmailTemplate[]) => void
  onClose: () => void
}

type Draft = { name: string; subject: string; body: string }

function toEditorHtml(body: string): string {
  if (/<[a-z][\s\S]*>/i.test(body)) return body
  return body.replace(/\n/g, '<br>')
}

function plainPreview(body: string): string {
  return body.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
}

// Missive-style "Responses" picker: search + list on the left, preview on the right,
// Insert at the bottom, ⋯ menu for Edit / Duplicate / Delete, and Create new response.
export default function InsertTemplateModal({ templates, fill, onInsert, onTemplatesChange, onClose }: Props) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const supabase = useMemo(() => createBrowserClient(), [])
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(templates[0]?.id ?? null)
  const [menuOpen, setMenuOpen] = useState(false)
  // null = viewing; 'new' = creating; otherwise the id being edited
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>({ name: '', subject: '', body: '' })
  const [saving, setSaving] = useState(false)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)

  const filtered = templates.filter(t => {
    const q = search.toLowerCase()
    return t.name.toLowerCase().includes(q) || plainPreview(t.body).toLowerCase().includes(q)
  })
  const selected = templates.find(t => t.id === selectedId) ?? null

  useEffect(() => { searchRef.current?.focus() }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false)
        else if (editingId) setEditingId(null)
        else onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen, editingId, onClose])

  async function reload(selectId?: string) {
    const { data } = await supabase.from('email_templates').select('*').order('name')
    const next = (data ?? []) as EmailTemplate[]
    onTemplatesChange(next)
    if (selectId) setSelectedId(selectId)
  }

  function startNew() {
    setMenuOpen(false)
    setDraft({ name: '', subject: '', body: '' })
    setEditingId('new')
  }

  function startEdit(t: EmailTemplate) {
    setMenuOpen(false)
    setDraft({ name: t.name, subject: t.subject ?? '', body: toEditorHtml(t.body) })
    setEditingId(t.id)
  }

  async function duplicate(t: EmailTemplate) {
    setMenuOpen(false)
    const { data } = await supabase
      .from('email_templates')
      .insert({ name: `${t.name} (copy)`, subject: t.subject, body: t.body })
      .select('*').single()
    await reload((data as EmailTemplate | null)?.id)
  }

  async function remove(t: EmailTemplate) {
    setMenuOpen(false)
    if (!confirm(`Delete "${t.name}"?`)) return
    await supabase.from('email_templates').delete().eq('id', t.id)
    const remaining = templates.filter(x => x.id !== t.id)
    setSelectedId(remaining[0]?.id ?? null)
    await reload()
  }

  async function save() {
    const body = bodyRef.current?.innerHTML ?? draft.body
    if (!draft.name.trim()) return
    setSaving(true)
    try {
      if (editingId === 'new') {
        const { data } = await supabase
          .from('email_templates')
          .insert({ name: draft.name.trim(), subject: draft.subject.trim() || null, body })
          .select('*').single()
        await reload((data as EmailTemplate | null)?.id)
      } else if (editingId) {
        await supabase
          .from('email_templates')
          .update({ name: draft.name.trim(), subject: draft.subject.trim() || null, body, updated_at: new Date().toISOString() })
          .eq('id', editingId)
        await reload(editingId)
      }
      setEditingId(null)
    } finally {
      setSaving(false)
    }
  }

  function format(cmd: string) {
    bodyRef.current?.focus()
    document.execCommand(cmd, false)
  }

  // Stable object so typing in Title/Subject doesn't reset the body editor.
  const draftBodyHtml = useMemo(() => ({ __html: draft.body }), [draft.body])

  const previewHtml = selected ? fill(toEditorHtml(selected.body)) : ''

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
    >
      <div
        onClick={e => { e.stopPropagation(); setMenuOpen(false) }}
        style={{
          background: 'var(--bg)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-lg)',
          width: 'min(1100px, 100%)', height: 'min(760px, 90vh)', display: 'flex', overflow: 'hidden',
          boxShadow: '0 8px 32px rgba(0,0,0,0.25)', fontFamily: 'var(--font)',
        }}
      >
        {/* Left — list */}
        <div style={{ width: 280, flexShrink: 0, borderRight: '0.5px solid var(--border)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '12px', borderBottom: '0.5px solid var(--border)', display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              ref={searchRef}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search"
              style={{
                flex: 1, height: 32, padding: '0 10px', fontSize: 13, boxSizing: 'border-box',
                background: 'var(--bg-secondary)', color: 'var(--text)',
                border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
                outline: 'none', fontFamily: 'var(--font)',
              }}
            />
            <button onClick={onClose} title="Close" style={{ background: 'none', border: 'none', fontSize: 20, lineHeight: 1, color: 'var(--text-tertiary)', cursor: 'pointer', padding: '0 4px' }}>×</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 6 }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '12px 8px', fontSize: 12, color: 'var(--text-tertiary)' }}>{search ? 'No matches' : 'No templates yet'}</div>
            ) : filtered.map(t => {
              const active = t.id === selectedId && editingId !== 'new'
              return (
                <div
                  key={t.id}
                  onClick={() => { setSelectedId(t.id); setEditingId(null) }}
                  onDoubleClick={() => onInsert(fill(toEditorHtml(t.body)))}
                  style={{
                    padding: '8px 10px', borderRadius: 'var(--radius-sm)', cursor: 'pointer', marginBottom: 2,
                    background: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--accent-text-on)' : 'var(--text)',
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</div>
                  <div style={{
                    fontSize: 12, marginTop: 2, lineHeight: 1.4, opacity: active ? 0.9 : 1,
                    color: active ? 'inherit' : 'var(--text-secondary)',
                    display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                  }}>
                    {plainPreview(t.body) || <span style={{ fontStyle: 'italic' }}>Empty</span>}
                  </div>
                </div>
              )
            })}
          </div>
          <button
            onClick={startNew}
            style={{
              height: 44, flexShrink: 0, border: 'none', borderTop: '0.5px solid var(--border)',
              background: 'transparent', color: 'var(--text)', fontSize: 13, cursor: 'pointer', fontFamily: 'var(--font)',
            }}
          >
            Create new response
          </button>
        </div>

        {/* Right — preview / editor */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          {editingId ? (
            <>
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
                <FieldLabel>Title</FieldLabel>
                <input
                  autoFocus
                  value={draft.name}
                  onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
                  placeholder="e.g. Background PA snippet"
                  style={inputStyle}
                />
                <div style={{ height: 14 }} />
                <FieldLabel>Subject <span style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0, color: 'var(--text-tertiary)' }}>(optional — leave blank for snippets)</span></FieldLabel>
                <input
                  value={draft.subject}
                  onChange={e => setDraft(d => ({ ...d, subject: e.target.value }))}
                  style={inputStyle}
                />
                <div style={{ height: 14 }} />
                <FieldLabel>Body</FieldLabel>
                <div style={{
                  display: 'flex', gap: 4, padding: '6px 8px', background: 'var(--bg-secondary)',
                  border: '0.5px solid var(--border)', borderBottom: 'none', borderRadius: 'var(--radius-sm) var(--radius-sm) 0 0',
                }}>
                  {([['bold', 'B', { fontWeight: 700 }], ['italic', 'I', { fontStyle: 'italic' }], ['underline', 'U', { textDecoration: 'underline' }]] as [string, string, React.CSSProperties][]).map(([cmd, label, s]) => (
                    <button key={cmd} onMouseDown={e => { e.preventDefault(); format(cmd) }} style={{
                      width: 28, height: 26, fontSize: 13, border: '0.5px solid var(--border)', background: 'var(--bg)',
                      color: 'var(--text)', borderRadius: 4, cursor: 'pointer', fontFamily: 'var(--font)', ...s,
                    }}>{label}</button>
                  ))}
                </div>
                <div
                  key={editingId}
                  ref={bodyRef}
                  contentEditable
                  suppressContentEditableWarning
                  dangerouslySetInnerHTML={draftBodyHtml}
                  style={{
                    minHeight: 260, padding: '12px 14px', ...gmailBodyStyle,
                    background: 'var(--bg-secondary)', color: 'var(--text)',
                    border: '0.5px solid var(--border)', borderRadius: '0 0 var(--radius-md) var(--radius-md)',
                    outline: 'none', boxSizing: 'border-box',
                  }}
                />
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6 }}>
                  Fields like <code style={{ fontSize: 10 }}>{'{{agent_first_name}}'}</code> or <code style={{ fontSize: 10 }}>{'{{event_date}}'}</code> are filled in from the event when inserted.
                </div>
              </div>
              <div style={{ padding: '12px 20px', borderTop: '0.5px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button onClick={() => setEditingId(null)} style={secondaryBtn}>Cancel</button>
                <button onClick={save} disabled={saving || !draft.name.trim()} style={primaryBtn(saving || !draft.name.trim())}>
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </>
          ) : !selected ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
              Select a template
            </div>
          ) : (
            <>
              <div style={{ padding: '16px 24px 12px', borderBottom: '0.5px solid var(--border)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>Title</div>
                <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)', marginTop: 2 }}>{selected.name}</div>
                {selected.subject && (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>Subject: {fill(selected.subject)}</div>
                )}
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
                <div
                  style={{
                    background: '#fff', color: '#111', border: '0.5px solid var(--border)',
                    borderRadius: 'var(--radius-lg)', padding: '20px 24px', ...gmailBodyStyle,
                  }}
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              </div>
              <div style={{ height: 52, flexShrink: 0, borderTop: '0.5px solid var(--border)', display: 'flex', alignItems: 'center', position: 'relative' }}>
                <button
                  onClick={() => onInsert(previewHtml)}
                  style={{
                    flex: 1, height: '100%', background: 'transparent', border: 'none',
                    color: 'var(--text-info)', fontSize: 14, fontWeight: 500, cursor: 'pointer', fontFamily: 'var(--font)',
                  }}
                >
                  Insert response
                </button>
                <button
                  onClick={e => { e.stopPropagation(); setMenuOpen(o => !o) }}
                  title="More"
                  style={{
                    position: 'absolute', right: 12, width: 32, height: 32, background: 'transparent', border: 'none',
                    color: 'var(--text-secondary)', fontSize: 18, cursor: 'pointer', borderRadius: 'var(--radius-sm)',
                  }}
                >
                  ⋯
                </button>
                {menuOpen && (
                  <div
                    onClick={e => e.stopPropagation()}
                    style={{
                      position: 'absolute', right: 12, bottom: 46, minWidth: 160, padding: 4,
                      background: 'var(--bg)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)',
                      boxShadow: '0 4px 16px rgba(0,0,0,0.18)', zIndex: 2,
                    }}
                  >
                    <MenuItem onClick={() => startEdit(selected)}>Edit</MenuItem>
                    <MenuItem onClick={() => duplicate(selected)}>Duplicate</MenuItem>
                    <MenuItem onClick={() => remove(selected)} danger>Delete</MenuItem>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function MenuItem({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  const [hover, setHover] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', fontSize: 13,
        background: hover ? 'var(--bg-secondary)' : 'transparent', border: 'none', borderRadius: 'var(--radius-sm)',
        color: danger ? '#e53e3e' : 'var(--text)', cursor: 'pointer', fontFamily: 'var(--font)',
      }}
    >
      {children}
    </button>
  )
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)', marginBottom: 6 }}>{children}</div>
}

const inputStyle: React.CSSProperties = {
  width: '100%', height: 36, padding: '0 12px', fontSize: 13,
  background: 'var(--bg-secondary)', color: 'var(--text)',
  border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
  outline: 'none', fontFamily: 'var(--font)', boxSizing: 'border-box',
}

const secondaryBtn: React.CSSProperties = {
  padding: '8px 16px', fontSize: 12, fontWeight: 500,
  background: 'transparent', color: 'var(--text-secondary)',
  border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
  cursor: 'pointer', fontFamily: 'var(--font)',
}

function primaryBtn(disabled: boolean): React.CSSProperties {
  return {
    padding: '8px 18px', fontSize: 12, fontWeight: 500,
    background: disabled ? 'var(--border)' : 'var(--accent)',
    color: disabled ? 'var(--text-tertiary)' : 'var(--accent-text-on)',
    border: 'none', borderRadius: 'var(--radius-sm)',
    cursor: disabled ? 'not-allowed' : 'pointer', fontFamily: 'var(--font)',
  }
}
