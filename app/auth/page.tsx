'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import Link from 'next/link'
import styles from './auth.module.css'

export default function AuthPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const supabase = createClient()

  async function sendMagicLink() {
    if (!email.trim() || !email.includes('@')) return setError('gültige email eingeben')
    setLoading(true)
    setError('')

    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (err) {
      setError('fehler — nochmal versuchen')
      setLoading(false)
      return
    }

    setSent(true)
    setLoading(false)
  }

  return (
    <main className={styles.main}>
      <Link href="/" className={styles.back}>← zurück</Link>

      <div className={styles.container}>
        <div className={styles.logo}>solo</div>

        {sent ? (
          <div className={styles.sent}>
            <div className={styles.sentIcon}>📬</div>
            <h2 className={styles.sentTitle}>check deine mails</h2>
            <p className={styles.sentText}>
              wir haben einen magic link an <strong>{email}</strong> geschickt.<br />
              einfach draufklicken — fertig.
            </p>
            <button className={styles.resendBtn} onClick={() => setSent(false)}>
              andere email nutzen
            </button>
          </div>
        ) : (
          <div className={styles.form}>
            <h1 className={styles.title}>einloggen</h1>
            <p className={styles.subtitle}>kein passwort. magic link per email.</p>

            <div className={styles.inputGroup}>
              <input
                type="email"
                placeholder="deine email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendMagicLink()}
                autoFocus
              />
              {error && <p className={styles.error}>{error}</p>}
            </div>

            <button
              className={styles.submitBtn}
              onClick={sendMagicLink}
              disabled={loading}
            >
              {loading ? 'wird gesendet...' : 'magic link senden →'}
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
