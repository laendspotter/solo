'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'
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

const RADIUS_OPTIONS = [
  { value: 0, label: 'nur diese PLZ' },
  { value: 10, label: '~10km' },
  { value: 25, label: '~25km' },
  { value: 50, label: '~50km' },
]

// simple PLZ → nearby PLZs (numerically close ±offset)
function getPlzInRadius(plz: string, radiusKm: number): string[] {
  if (!plz.match(/^\d{5}$/) || radiusKm === 0) return [plz]
  const num = parseInt(plz)
  // rough: ~1km per 1 PLZ unit (sehr vereinfacht aber funktional)
  const offset = Math.round(radiusKm * 0.8)
  const result: string[] = []
  for (let i = num - offset; i <= num + offset; i += Math.max(1, Math.round(offset / 8))) {
    if (i >= 1000 && i <= 99999) {
      result.push(String(i).padStart(5, '0'))
    }
  }
  if (!result.includes(plz)) result.push(plz)
  return [...new Set(result)].sort()
}

export default function PostPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [defaultNickname, setDefaultNickname] = useState('')
  const [defaultPlz, setDefaultPlz] = useState('')
  const supabase = createClient()

  const [form, setForm] = useState({
    category: '',
    description: '',
    mainPlz: '',
    radius: 0,
    extraPlzInput: '',
    extraPlzList: [] as string[],
    contact_type: 'discord' as 'discord' | 'insta' | 'whatsapp',
    contact_value: '',
    duration_hours: 4,
  })

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase.from('profiles').select('nickname, plz_list').eq('id', user.id).single()
      if (data) {
        setDefaultNickname(data.nickname || '')
        if (data.plz_list?.length > 0) setDefaultPlz(data.plz_list[0])
      }
    }
    loadProfile()
  }, [supabase])

  function update(field: string, value: unknown) {
    setForm(f => ({ ...f, [field]: value }))
  }

  function addExtraPlz() {
    const plz = form.extraPlzInput.trim()
    if (!plz.match(/^\d{5}$/)) return
    if (form.extraPlzList.includes(plz)) return
    update('extraPlzList', [...form.extraPlzList, plz])
    update('extraPlzInput', '')
  }

  function removeExtraPlz(plz: string) {
    update('extraPlzList', form.extraPlzList.filter(p => p !== plz))
  }

  const mainPlz = form.mainPlz || defaultPlz
  const radiusPlzs = getPlzInRadius(mainPlz, form.radius)
  const allPlzs = [...new Set([...radiusPlzs, ...form.extraPlzList])]

  async function submit() {
    if (!form.category) return setError('kategorie wählen')
    if (!mainPlz.match(/^\d{5}$/)) return setError('gültige PLZ eingeben')
    if (!form.contact_value.trim()) return setError('kontakt eingeben')

    setLoading(true)
    setError('')

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/auth'); return }

    const { data: profile } = await supabase.from('profiles').select('nickname').eq('id', user.id).single()
    const nickname = profile?.nickname || defaultNickname || user.email?.split('@')[0] || 'anon'

    const expires_at = new Date(Date.now() + form.duration_hours * 3600000).toISOString()

    const { error: err } = await supabase.from('posts').insert({
      user_id: user.id,
      nickname,
      category: form.category,
      description: form.description.trim(),
      plz_list: allPlzs,
      contact_type: form.contact_type,
      contact_value: form.contact_value.trim(),
      expires_at,
    })

    if (err) { setError('fehler — nochmal versuchen'); setLoading(false); return }
    router.push('/')
  }

  const contactPlaceholder = {
    discord: 'discord tag',
    insta: 'instagram @name',
    whatsapp: 'nummer mit +49',
  }[form.contact_type]

  return (
    <main className={styles.main}>
      <Link href="/" className={styles.back}>← zurück</Link>

      <div className={styles.container}>
        <div className={styles.heading}>
          <h1 className={styles.title}>ich bin solo</h1>
          {defaultNickname && <p className={styles.subtitle}>postest als <strong>{defaultNickname}</strong></p>}
        </div>

        <div className={styles.form}>
          {/* kategorie */}
          <div className={styles.field}>
            <label className={styles.label}>was willst du machen?</label>
            <div className={styles.catGrid}>
              {CATEGORIES.map(c => (
                <button key={c.id} type="button"
                  className={`${styles.catOption} ${form.category === c.id ? styles.catSelected : ''}`}
                  onClick={() => update('category', c.id)}>
                  <span className={styles.catEmoji}>{c.emoji}</span>
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* beschreibung */}
          <div className={styles.field}>
            <label className={styles.label}>beschreibung <span className={styles.optional}>(optional)</span></label>
            <textarea placeholder="z.b. 'will ins freibad, jemand mit?'" value={form.description}
              onChange={e => update('description', e.target.value)} maxLength={280} rows={3} style={{ resize: 'none' }} />
            <span className={styles.counter}>{form.description.length}/280</span>
          </div>

          {/* PLZ + radius */}
          <div className={styles.field}>
            <label className={styles.label}>deine PLZ</label>
            <input placeholder={defaultPlz || 'z.b. 88400'} value={form.mainPlz}
              onChange={e => update('mainPlz', e.target.value.replace(/\D/g, '').slice(0, 5))}
              maxLength={5} className="mono" />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>radius</label>
            <div className={styles.radiusGrid}>
              {RADIUS_OPTIONS.map(r => (
                <button key={r.value} type="button"
                  className={`${styles.radiusBtn} ${form.radius === r.value ? styles.radiusActive : ''}`}
                  onClick={() => update('radius', r.value)}>
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* extra PLZs */}
          <div className={styles.field}>
            <label className={styles.label}>weitere PLZs <span className={styles.optional}>(optional)</span></label>
            <div className={styles.plzRow}>
              <input placeholder="PLZ hinzufügen" value={form.extraPlzInput}
                onChange={e => update('extraPlzInput', e.target.value.replace(/\D/g, '').slice(0, 5))}
                onKeyDown={e => e.key === 'Enter' && addExtraPlz()}
                maxLength={5} className="mono" style={{ flex: 1 }} />
              <button type="button" className={styles.addBtn} onClick={addExtraPlz}>+</button>
            </div>
            {form.extraPlzList.length > 0 && (
              <div className={styles.plzTags}>
                {form.extraPlzList.map(plz => (
                  <span key={plz} className={styles.plzTag}>
                    {plz} <button onClick={() => removeExtraPlz(plz)}>×</button>
                  </span>
                ))}
              </div>
            )}
            {allPlzs.length > 1 && (
              <p className={styles.plzHint}>sichtbar in {allPlzs.length} PLZ-Bereichen</p>
            )}
          </div>

          {/* kontakt */}
          <div className={styles.field}>
            <label className={styles.label}>kontakt</label>
            <div className={styles.contactTypes}>
              {(['discord', 'insta', 'whatsapp'] as const).map(t => (
                <button key={t} type="button"
                  className={`${styles.contactTypeBtn} ${form.contact_type === t ? styles.contactTypeActive : ''}`}
                  onClick={() => update('contact_type', t)}>
                  {t === 'discord' ? '🎮' : t === 'insta' ? '📸' : '💬'} {t}
                </button>
              ))}
            </div>
            <input placeholder={contactPlaceholder} value={form.contact_value}
              onChange={e => update('contact_value', e.target.value)} maxLength={64} />
          </div>

          {/* dauer */}
          <div className={styles.field}>
            <label className={styles.label}>sichtbar für</label>
            <div className={styles.durationGrid}>
              {DURATIONS.map(d => (
                <button key={d.value} type="button"
                  className={`${styles.durationBtn} ${form.duration_hours === d.value ? styles.durationActive : ''}`}
                  onClick={() => update('duration_hours', d.value)}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {error && <p className={styles.error}>{error}</p>}

          <button className={styles.submitBtn} onClick={submit} disabled={loading}>
            {loading ? 'wird gepostet...' : 'jetzt posten →'}
          </button>

          <p className={styles.hint}>post verschwindet nach {form.duration_hours}h automatisch</p>
        </div>
      </div>
    </main>
  )
}
