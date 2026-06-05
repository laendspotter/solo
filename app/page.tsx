'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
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
  user_id: string
  nickname: string
  category: string
  description: string
  plz_list: string[]
  contact_type: 'discord' | 'insta' | 'whatsapp'
  contact_value: string
  created_at: string
  expires_at: string
  interest_count: number
}

export default function Home() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [plzFilter, setPlzFilter] = useState('')
  const [user, setUser] = useState<{ id: string } | null>(null)
  const [interestedIds, setInterestedIds] = useState<Set<string>>(new Set())
  const supabase = createClient()

  const fetchPosts = useCallback(async () => {
    const now = new Date().toISOString()
    const { data } = await supabase
      .from('posts')
      .select('*, interest_count:interests(count)')
      .gt('expires_at', now)
      .order('created_at', { ascending: false })

    // flatten count
    const mapped = (data || []).map((p: Record<string, unknown>) => ({
      ...p,
      interest_count: Array.isArray(p.interest_count) ? (p.interest_count[0] as { count: number })?.count ?? 0 : 0,
    }))
    setPosts(mapped as Post[])
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user ? { id: data.user.id } : null))
    fetchPosts()

    const channel = supabase
      .channel('posts-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, fetchPosts)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'interests' }, fetchPosts)
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [fetchPosts, supabase])

  useEffect(() => {
    if (!user) return
    supabase
      .from('interests')
      .select('post_id')
      .eq('user_id', user.id)
      .then(({ data }) => {
        setInterestedIds(new Set((data || []).map((r: { post_id: string }) => r.post_id)))
      })
  }, [user, supabase])

  async function toggleInterest(postId: string) {
    if (!user) return
    const already = interestedIds.has(postId)
    if (already) {
      await supabase.from('interests').delete().eq('post_id', postId).eq('user_id', user.id)
      setInterestedIds(prev => { const s = new Set(prev); s.delete(postId); return s })
    } else {
      await supabase.from('interests').insert({ post_id: postId, user_id: user.id })
      setInterestedIds(prev => new Set([...prev, postId]))
    }
    fetchPosts()
  }

  const filtered = posts.filter(p => {
    if (filter !== 'all' && p.category !== filter) return false
    if (plzFilter && !p.plz_list.some(plz => plz.startsWith(plzFilter))) return false
    return true
  })

  function timeAgo(d: string) {
    const m = Math.floor((Date.now() - new Date(d).getTime()) / 60000)
    if (m < 1) return 'gerade'
    if (m < 60) return `${m}m`
    const h = Math.floor(m / 60)
    if (h < 24) return `${h}h`
    return `${Math.floor(h / 24)}d`
  }

  function timeLeft(e: string) {
    const diff = new Date(e).getTime() - Date.now()
    if (diff <= 0) return 'abgelaufen'
    const h = Math.floor(diff / 3600000)
    const m = Math.floor((diff % 3600000) / 60000)
    if (h > 0) return `${h}h ${m}m`
    return `${m}m`
  }

  const contactIcon = (t: string) => ({ discord: '🎮', insta: '📸', whatsapp: '💬' }[t] || '📱')

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <div className={styles.logo}>
          <span className={styles.logoText}>solo</span>
          <span className={styles.logoSub}>bin heute allein</span>
        </div>
        <div className={styles.headerActions}>
          {user ? (
            <Link href="/dashboard" className={styles.dashBtn}>dashboard</Link>
          ) : (
            <Link href="/auth" className={styles.dashBtn}>einloggen</Link>
          )}
          <Link href={user ? '/post' : '/auth'} className={styles.postBtn}>+ ich bin solo</Link>
        </div>
      </header>

      <div className={styles.filters}>
        <div className={styles.categoryFilters}>
          {CATEGORIES.map(c => (
            <button key={c.id} className={`${styles.catBtn} ${filter === c.id ? styles.catActive : ''}`} onClick={() => setFilter(c.id)}>
              <span>{c.emoji}</span> {c.label}
            </button>
          ))}
        </div>
        <input className={styles.plzInput} placeholder="PLZ filtern..." value={plzFilter} onChange={e => setPlzFilter(e.target.value.replace(/\D/g, '').slice(0, 5))} maxLength={5} />
      </div>

      <div className={styles.feed}>
        {loading ? (
          <div className={styles.empty}><span className={styles.pulse}>laden...</span></div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>niemand da 👀</p>
            <p className={styles.emptyText}>sei der erste der heute solo ist</p>
            <Link href={user ? '/post' : '/auth'} className={styles.emptyBtn}>post erstellen</Link>
          </div>
        ) : (
          filtered.map(post => (
            <div key={post.id} className={styles.card}>
              <div className={styles.cardTop}>
                <div className={styles.cardLeft}>
                  <span className={styles.nickname}>{post.nickname}</span>
                  <span className={styles.catTag}>{CATEGORIES.find(c => c.id === post.category)?.emoji} {post.category}</span>
                </div>
                <div className={styles.cardRight}>
                  <div className={styles.plzTags}>
                    {post.plz_list.slice(0, 3).map(plz => (
                      <span key={plz} className={styles.plzTag}>{plz}</span>
                    ))}
                    {post.plz_list.length > 3 && <span className={styles.plzMore}>+{post.plz_list.length - 3}</span>}
                  </div>
                  <span className={styles.time}>{timeAgo(post.created_at)}</span>
                </div>
              </div>

              {post.description && <p className={styles.description}>{post.description}</p>}

              <div className={styles.cardBottom}>
                <div className={styles.cardBottomLeft}>
                  <span className={styles.expires}>{timeLeft(post.expires_at)}</span>
                  <div className={styles.contact}>
                    <span>{contactIcon(post.contact_type)}</span>
                    <span className={styles.contactType}>{post.contact_type}</span>
                    <span className={styles.contactValue}>{post.contact_value}</span>
                  </div>
                </div>
                {user && user.id !== post.user_id && (
                  <button
                    className={`${styles.interestBtn} ${interestedIds.has(post.id) ? styles.interestActive : ''}`}
                    onClick={() => toggleInterest(post.id)}
                  >
                    {interestedIds.has(post.id) ? '★' : '☆'} {post.interest_count}
                  </button>
                )}
                {(!user || user.id === post.user_id) && post.interest_count > 0 && (
                  <span className={styles.interestCount}>★ {post.interest_count}</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </main>
  )
}
