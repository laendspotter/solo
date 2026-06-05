'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import styles from './dashboard.module.css'

const CATEGORIES = [
  { id: 'zocken', label: 'zocken', emoji: '🎮' },
  { id: 'draussen', label: 'draußen', emoji: '🌿' },
  { id: 'quatschen', label: 'quatschen', emoji: '💬' },
  { id: 'sport', label: 'sport', emoji: '⚡' },
  { id: 'essen', label: 'essen', emoji: '🍕' },
  { id: 'sonstiges', label: 'sonstiges', emoji: '★' },
]

type Profile = {
  id: string
  nickname: string
  plz_list: string[]
  interests: string[]
}

type Post = {
  id: string
  category: string
  description: string
  plz_list: string[]
  contact_type: string
  contact_value: string
  expires_at: string
  created_at: string
}

type Interest = {
  post_id: string
  user_id: string
  profiles: { nickname: string } | null
  posts: { category: string; description: string } | null
}

export default function DashboardPage() {
  const router = useRouter()
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [myPosts, setMyPosts] = useState<Post[]>([])
  const [receivedInterests, setReceivedInterests] = useState<Interest[]>([])
  const [tab, setTab] = useState<'profil' | 'posts' | 'interesse'>('profil')
  const [plzInput, setPlzInput] = useState('')

  const loadData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/auth'); return }

    const [profileRes, postsRes, interestsRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('posts').select('*').eq('user_id', user.id).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }),
      supabase.from('interests').select('post_id, user_id, profiles(nickname), posts(category, description)').in('post_id',
        (await supabase.from('posts').select('id').eq('user_id', user.id)).data?.map((p: { id: string }) => p.id) || []
      ),
    ])

    if (!profileRes.data) {
      // create profile if not exists
      await supabase.from('profiles').insert({ id: user.id, nickname: user.email?.split('@')[0] || 'anon', plz_list: [], interests: [] })
      setProfile({ id: user.id, nickname: user.email?.split('@')[0] || 'anon', plz_list: [], interests: [] })
    } else {
      setProfile(profileRes.data)
    }

    setMyPosts(postsRes.data || [])
    setReceivedInterests(interestsRes.data as unknown as Interest[] || [])
    setLoading(false)
  }, [router, supabase])

  useEffect(() => { loadData() }, [loadData])

  async function saveProfile() {
    if (!profile) return
    setSaving(true)
    await supabase.from('profiles').upsert({ id: profile.id, nickname: profile.nickname, plz_list: profile.plz_list, interests: profile.interests })
    setSaving(false)
  }

  async function deletePost(id: string) {
    await supabase.from('posts').delete().eq('id', id)
    setMyPosts(prev => prev.filter(p => p.id !== id))
  }

  function addPlz() {
    if (!plzInput.match(/^\d{5}$/) || !profile) return
    if (profile.plz_list.includes(plzInput)) return
    setProfile(p => p ? { ...p, plz_list: [...p.plz_list, plzInput] } : p)
    setPlzInput('')
  }

  function removePlz(plz: string) {
    setProfile(p => p ? { ...p, plz_list: p.plz_list.filter(z => z !== plz) } : p)
  }

  function toggleInterest(cat: string) {
    if (!profile) return
    const has = profile.interests.includes(cat)
    setProfile(p => p ? { ...p, interests: has ? p.interests.filter(c => c !== cat) : [...p.interests, cat] } : p)
  }

  async function logout() {
    await supabase.auth.signOut()
    router.push('/')
  }

  function timeLeft(e: string) {
    const diff = new Date(e).getTime() - Date.now()
    if (diff <= 0) return 'abgelaufen'
    const h = Math.floor(diff / 3600000)
    const m = Math.floor((diff % 3600000) / 60000)
    return h > 0 ? `${h}h ${m}m` : `${m}m`
  }

  if (loading) return (
    <main className={styles.main}>
      <div className={styles.loading}><span className={styles.pulse}>laden...</span></div>
    </main>
  )

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Link href="/" className={styles.back}>← feed</Link>
        <button className={styles.logoutBtn} onClick={logout}>ausloggen</button>
      </header>

      <div className={styles.profileHeader}>
        <div className={styles.avatar}>{profile?.nickname?.[0]?.toUpperCase() || '?'}</div>
        <div>
          <h1 className={styles.username}>{profile?.nickname}</h1>
          <p className={styles.userSub}>{myPosts.length} aktive posts · {receivedInterests.length} interessen erhalten</p>
        </div>
      </div>

      {/* tabs */}
      <div className={styles.tabs}>
        {(['profil', 'posts', 'interesse'] as const).map(t => (
          <button key={t} className={`${styles.tab} ${tab === t ? styles.tabActive : ''}`} onClick={() => setTab(t)}>
            {t}
            {t === 'interesse' && receivedInterests.length > 0 && (
              <span className={styles.badge}>{receivedInterests.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* profil tab */}
      {tab === 'profil' && profile && (
        <div className={styles.section}>
          <div className={styles.field}>
            <label className={styles.label}>nickname</label>
            <input value={profile.nickname} onChange={e => setProfile(p => p ? { ...p, nickname: e.target.value } : p)} maxLength={32} />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>meine PLZs</label>
            <div className={styles.plzRow}>
              <input placeholder="PLZ hinzufügen" value={plzInput}
                onChange={e => setPlzInput(e.target.value.replace(/\D/g, '').slice(0, 5))}
                onKeyDown={e => e.key === 'Enter' && addPlz()}
                maxLength={5} className="mono" style={{ flex: 1 }} />
              <button type="button" className={styles.addBtn} onClick={addPlz}>+</button>
            </div>
            {profile.plz_list.length > 0 && (
              <div className={styles.plzTags}>
                {profile.plz_list.map(plz => (
                  <span key={plz} className={styles.plzTag}>
                    {plz} <button onClick={() => removePlz(plz)}>×</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label}>meine interessen</label>
            <div className={styles.catGrid}>
              {CATEGORIES.map(c => (
                <button key={c.id} type="button"
                  className={`${styles.catOption} ${profile.interests.includes(c.id) ? styles.catSelected : ''}`}
                  onClick={() => toggleInterest(c.id)}>
                  <span>{c.emoji}</span> {c.label}
                </button>
              ))}
            </div>
          </div>

          <button className={styles.saveBtn} onClick={saveProfile} disabled={saving}>
            {saving ? 'wird gespeichert...' : 'speichern'}
          </button>
        </div>
      )}

      {/* posts tab */}
      {tab === 'posts' && (
        <div className={styles.section}>
          {myPosts.length === 0 ? (
            <div className={styles.empty}>
              <p>keine aktiven posts</p>
              <Link href="/post" className={styles.newPostBtn}>+ neuen post erstellen</Link>
            </div>
          ) : (
            <div className={styles.postList}>
              {myPosts.map(post => (
                <div key={post.id} className={styles.postCard}>
                  <div className={styles.postTop}>
                    <span className={styles.postCat}>{CATEGORIES.find(c => c.id === post.category)?.emoji} {post.category}</span>
                    <span className={styles.postExpires}>{timeLeft(post.expires_at)}</span>
                  </div>
                  {post.description && <p className={styles.postDesc}>{post.description}</p>}
                  <div className={styles.postPlzs}>
                    {post.plz_list.slice(0, 5).map(plz => (
                      <span key={plz} className={styles.plzTag}>{plz}</span>
                    ))}
                    {post.plz_list.length > 5 && <span className={styles.plzMore}>+{post.plz_list.length - 5}</span>}
                  </div>
                  <button className={styles.deleteBtn} onClick={() => deletePost(post.id)}>löschen</button>
                </div>
              ))}
              <Link href="/post" className={styles.newPostBtn}>+ neuen post erstellen</Link>
            </div>
          )}
        </div>
      )}

      {/* interesse tab */}
      {tab === 'interesse' && (
        <div className={styles.section}>
          {receivedInterests.length === 0 ? (
            <div className={styles.empty}><p>noch niemand interessiert</p></div>
          ) : (
            <div className={styles.interestList}>
              {receivedInterests.map((interest, i) => (
                <div key={i} className={styles.interestCard}>
                  <div className={styles.interestUser}>
                    <span className={styles.interestAvatar}>{interest.profiles?.nickname?.[0]?.toUpperCase() || '?'}</span>
                    <span className={styles.interestNickname}>{interest.profiles?.nickname || 'anon'}</span>
                  </div>
                  <div className={styles.interestPost}>
                    interessiert an deinem post: <strong>{CATEGORIES.find(c => c.id === interest.posts?.category)?.emoji} {interest.posts?.category}</strong>
                    {interest.posts?.description && <span className={styles.interestDesc}> — {interest.posts.description}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  )
}
