'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import styles from './post.module.css'

const CATEGORIES = [
  { id: 'zocken', label: 'zocken', emoji: '🎮' },
  { id: 'draussen', label: 'draußen', emoji: '🌿' },
  { id: 'quatschen', label: 'quatschen', emoji: '💬' },
  { id: 'sport', label: 'sport', emoji: '⚡' },
  { id: 'essen', label: 'essen', emoji: '🍕' },
  { id: 'sonstiges', label: 'sonstiges', emoji: '★' },
]

const DURATIONS = [
  { value: 2, label: '2h' },
  { value: 4, label: '4h' },
  { value: 8, label: 'heute' },
  { value: 24, label: '24h' },
]

export default function PostPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    nickname: '',
    category: '',
    description: '',
    plz: '',
    contact_type: 'discord' as 'discord' | 'insta' | 'whatsapp',
    contact_value: '',
    duration_hours: 4,
  })

  function update(field: string, value: string | number) {
    setForm(f => ({ ...f, [field]: value }))
  }

  async function submit() {
    if (!form.nickname.trim()) return setError('nickname eingeben')
    if (!form.category) return setError('kategorie wählen')
    if (!form.plz.match(/^\d{5}$/)) return setError('gültige PLZ (5 ziffern)')
    if (!form.contact_value.trim()) return setError('kontakt eingeben')

    setLoading(true)
    setError('')

    const expires_at = new Date(Date.now() + form.duration_hours * 3600000).toISOString()

    const { error: err } = await supabase.from('posts').insert({
      nickname: form.nickname.trim(),
      category: form.category,
      description: form.description.trim(),
      plz: form.plz,
      contact_type: form.contact_type,
      contact_value: form.contact_value.trim(),
      expires_at,
    })

    if (err) {
      setError('fehler beim posten — nochmal versuchen')
      setLoading(false)
      return
    }

    router.push('/')
  }

  const contactPlaceholder = {
    discord: 'dein discord tag (z.b. user#1234 oder user)',
    insta: 'dein instagram @name',
    whatsapp: 'deine nummer (mit +49...)',
  }[form.contact_type]

  return (
    <main className={styles.main}>
      <Link href="/" className={styles.back}>← zurück</Link>

      <div className={styles.container}>
        <div className={styles.heading}>
          <h1 className={styles.title}>ich bin solo</h1>
          <p className={styles.subtitle}>sag den leuten wer du bist und was du heute machen willst</p>
        </div>

        <div className={styles.form}>
          {/* nickname */}
          <div className={styles.field}>
            <label className={styles.label}>dein name / nickname</label>
            <input
              placeholder="wie soll man dich nennen?"
              value={form.nickname}
              onChange={e => update('nickname', e.target.value)}
              maxLength={32}
            />
          </div>

          {/* kategorie */}
          <div className={styles.field}>
            <label className={styles.label}>was willst du machen?</label>
            <div className={styles.catGrid}>
              {CATEGORIES.map(c => (
                <button
                  key={c.id}
                  className={`${styles.catOption} ${form.category === c.id ? styles.catSelected : ''}`}
                  onClick={() => update('category', c.id)}
                  type="button"
                >
                  <span className={styles.catEmoji}>{c.emoji}</span>
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* beschreibung */}
          <div className={styles.field}>
            <label className={styles.label}>kurz beschreiben <span className={styles.optional}>(optional)</span></label>
            <textarea
              placeholder="z.b. 'will ins freibad, jemand mit?' oder 'suche mitspieler für valorant'"
              value={form.description}
              onChange={e => update('description', e.target.value)}
              maxLength={280}
              rows={3}
              style={{ resize: 'none' }}
            />
            <span className={styles.counter}>{form.description.length}/280</span>
          </div>

          {/* plz */}
          <div className={styles.field}>
            <label className={styles.label}>deine PLZ</label>
            <input
              placeholder="z.b. 88400"
              value={form.plz}
              onChange={e => update('plz', e.target.value.replace(/\D/g, '').slice(0, 5))}
              maxLength={5}
              className="mono"
            />
          </div>

          {/* kontakt */}
          <div className={styles.field}>
            <label className={styles.label}>kontakt</label>
            <div className={styles.contactTypes}>
              {(['discord', 'insta', 'whatsapp'] as const).map(t => (
                <button
                  key={t}
                  type="button"
                  className={`${styles.contactTypeBtn} ${form.contact_type === t ? styles.contactTypeActive : ''}`}
                  onClick={() => update('contact_type', t)}
                >
                  {t === 'discord' ? '🎮' : t === 'insta' ? '📸' : '💬'} {t}
                </button>
              ))}
            </div>
            <input
              placeholder={contactPlaceholder}
              value={form.contact_value}
              onChange={e => update('contact_value', e.target.value)}
              maxLength={64}
            />
          </div>

          {/* dauer */}
          <div className={styles.field}>
            <label className={styles.label}>wie lange soll der post sichtbar sein?</label>
            <div className={styles.durationGrid}>
              {DURATIONS.map(d => (
                <button
                  key={d.value}
                  type="button"
                  className={`${styles.durationBtn} ${form.duration_hours === d.value ? styles.durationActive : ''}`}
                  onClick={() => update('duration_hours', d.value)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {error && <p className={styles.error}>{error}</p>}

          <button
            className={styles.submitBtn}
            onClick={submit}
            disabled={loading}
          >
            {loading ? 'wird gepostet...' : 'jetzt posten →'}
          </button>

          <p className={styles.hint}>
            dein post verschwindet automatisch nach {form.duration_hours}h — keine accounts, kein drama
          </p>
        </div>
      </div>
    </main>
  )
}
