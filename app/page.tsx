'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import styles from './page.module.css'

const CATEGORIES = [
  { id: 'all', label: 'alle', emoji: '✦' },
  { id: 'zocken', label: 'zocken', emoji: '🎮' },
  { id: 'draussen', label: 'draußen', emoji: '🌿' },
  { id: 'quatschen', label: 'quatschen', emoji: '💬' },
  { id: 'sport', label: 'sport', emoji: '⚡' },
  { id: 'essen', label: 'essen', emoji: '🍕' },
  { id: 'sonstiges', label: 'sonstiges', emoji: '★' },
]

type Post = {
  id: string
  nickname: string
  category: string
  description: string
  plz: string
  contact_type: 'discord' | 'insta' | 'whatsapp'
  contact_value: string
  created_at: string
  expires_at: string
}

export default function Home() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [plzFilter, setPlzFilter] = useState('')

  useEffect(() => {
    fetchPosts()

    // realtime subscription
    const channel = supabase
      .channel('posts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => {
        fetchPosts()
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  async function fetchPosts() {
    const now = new Date().toISOString()
    const { data } = await supabase
      .from('posts')
      .select('*')
      .gt('expires_at', now)
      .order('created_at', { ascending: false })

    setPosts(data || [])
    setLoading(false)
  }

  const filtered = posts.filter(p => {
    if (filter !== 'all' && p.category !== filter) return false
    if (plzFilter && !p.plz.startsWith(plzFilter)) return false
    return true
  })

  function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'gerade eben'
    if (mins < 60) return `vor ${mins} min`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `vor ${hrs}h`
    return `vor ${Math.floor(hrs / 24)}d`
  }

  function timeLeft(expiresAt: string) {
    const diff = new Date(expiresAt).getTime() - Date.now()
    if (diff <= 0) return 'abgelaufen'
    const hrs = Math.floor(diff / 3600000)
    const mins = Math.floor((diff % 3600000) / 60000)
    if (hrs > 0) return `noch ${hrs}h ${mins}m`
    return `noch ${mins}m`
  }

  const contactIcon = (type: string) => {
    if (type === 'discord') return '🎮'
    if (type === 'insta') return '📸'
    if (type === 'whatsapp') return '💬'
    return '📱'
  }

  return (
    <main className={styles.main}>
      {/* header */}
      <header className={styles.header}>
        <div className={styles.logo}>
          <span className={styles.logoText}>solo</span>
          <span className={styles.logoSub}>bin heute allein</span>
        </div>
        <Link href="/post" className={styles.postBtn}>
          + ich bin solo
        </Link>
      </header>

      {/* filter bar */}
      <div className={styles.filters}>
        <div className={styles.categoryFilters}>
          {CATEGORIES.map(c => (
            <button
              key={c.id}
              className={`${styles.catBtn} ${filter === c.id ? styles.catActive : ''}`}
              onClick={() => setFilter(c.id)}
            >
              <span>{c.emoji}</span> {c.label}
            </button>
          ))}
        </div>
        <input
          className={styles.plzInput}
          placeholder="PLZ filtern..."
          value={plzFilter}
          onChange={e => setPlzFilter(e.target.value)}
          maxLength={5}
        />
      </div>

      {/* posts */}
      <div className={styles.feed}>
        {loading ? (
          <div className={styles.empty}>
            <span className={styles.pulse}>laden...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>niemand da 👀</p>
            <p className={styles.emptyText}>sei der erste der heute solo ist</p>
            <Link href="/post" className={styles.emptyBtn}>post erstellen</Link>
          </div>
        ) : (
          filtered.map(post => (
            <div key={post.id} className={styles.card}>
              <div className={styles.cardTop}>
                <div className={styles.cardLeft}>
                  <span className={styles.nickname}>{post.nickname}</span>
                  <span className={styles.catTag}>
                    {CATEGORIES.find(c => c.id === post.category)?.emoji} {post.category}
                  </span>
                </div>
                <div className={styles.cardRight}>
                  <span className={styles.plz}>{post.plz}</span>
                  <span className={styles.time}>{timeAgo(post.created_at)}</span>
                </div>
              </div>

              {post.description && (
                <p className={styles.description}>{post.description}</p>
              )}

              <div className={styles.cardBottom}>
                <span className={styles.expires}>{timeLeft(post.expires_at)}</span>
                <div className={styles.contact}>
                  <span className={styles.contactIcon}>{contactIcon(post.contact_type)}</span>
                  <span className={styles.contactType}>{post.contact_type}</span>
                  <span className={styles.contactValue}>{post.contact_value}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </main>
  )
}
