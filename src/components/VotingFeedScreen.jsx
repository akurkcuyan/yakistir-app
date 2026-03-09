import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import {
    collection, query, orderBy, limit, onSnapshot,
    doc, updateDoc, arrayUnion, setDoc, serverTimestamp, where, getDoc
} from 'firebase/firestore';
import { UserPlus, Bookmark, Send } from 'lucide-react';

const VotingFeedScreen = ({ onNavigate, language, translations, user }) => {
    const t = translations[language]?.voting || {};
    const [looks, setLooks] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [commentTexts, setCommentTexts] = useState({});
    const [savedLooks, setSavedLooks] = useState({});
    const [currentUserProfile, setCurrentUserProfile] = useState(null);

    useEffect(() => {
        if (!user) return; // user prop henüz gelmemişse bekle

        let unsubscribeLooks = null;

        const friendsRef = collection(db, 'users', user.uid, 'friends');
        const unsubscribeFriends = onSnapshot(friendsRef, (snapshot) => {
            const friendIds = snapshot.docs.map(d => d.id);
            const allowedIds = [user.uid, ...friendIds];
            if (unsubscribeLooks) unsubscribeLooks();

            // Firestore composite index hatasını önlemek için orderBy ve limit kaldırıldı, lokalde sıralanacak
            const q = query(
                collection(db, 'looks'),
                where('authorId', 'in', allowedIds)
            );
            unsubscribeLooks = onSnapshot(q, (snap) => {
                let fetched = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                // İstemci tarafında sırala (en yeniden en eskiye)
                fetched.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
                // Son 20 gönderiyi al
                fetched = fetched.slice(0, 20);

                setLooks(fetched);
                setIsLoading(false);
            }, (err) => {
                console.error('Looks query error:', err);
                setIsLoading(false);
            });
        }, (err) => {
            console.error('Friends query error:', err);
            setIsLoading(false);
        });

        const fetchUserProfile = async () => {
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists()) {
                setCurrentUserProfile(userDoc.data());
            }
        };
        fetchUserProfile();

        return () => {
            unsubscribeFriends();
            if (unsubscribeLooks) unsubscribeLooks();
        };
    }, [user]);

    const handleVote = async (lookId, type) => {
        if (!auth.currentUser) return;
        const userId = auth.currentUser.uid;
        const currentLook = looks.find(l => l.id === lookId);
        if (!currentLook) return;

        const currentVotes = currentLook.votes || { love: 0, pass: 0 };
        const voters = currentLook.voters || {};
        const previousVote = voters[userId];
        if (previousVote === type) return;

        const newVotes = { ...currentVotes };
        const newVoters = { ...voters };
        if (previousVote) newVotes[previousVote] = Math.max(0, newVotes[previousVote] - 1);
        newVotes[type] = (newVotes[type] || 0) + 1;
        newVoters[userId] = type;

        setLooks(prev => prev.map(l => l.id === lookId ? { ...l, votes: newVotes, voters: newVoters } : l));
        try {
            await updateDoc(doc(db, 'looks', lookId), { votes: newVotes, voters: newVoters });
        } catch (e) { console.error(e); }
    };

    const handleComment = async (lookId) => {
        const text = commentTexts[lookId];
        if (!text?.trim()) return;

        const newComment = {
            author: currentUserProfile?.username ? `@${currentUserProfile.username}` : (auth.currentUser?.displayName || 'Misafir'),
            text: text.trim(),
            color: '#E91E8C',
            avatar: (currentUserProfile?.username || auth.currentUser?.displayName || 'M')[0].toUpperCase(),
            timestamp: new Date().toISOString()
        };

        setLooks(prev => prev.map(l =>
            l.id === lookId ? { ...l, comments: [...(l.comments || []), newComment] } : l
        ));
        setCommentTexts(prev => ({ ...prev, [lookId]: '' }));

        try {
            await updateDoc(doc(db, 'looks', lookId), { comments: arrayUnion(newComment) });
        } catch (e) {
            console.error(e);
            setLooks(prev => prev.map(l =>
                l.id === lookId ? { ...l, comments: (l.comments || []).filter(c => c !== newComment) } : l
            ));
        }
    };

    const handleSave = async (look) => {
        if (!look || !auth.currentUser) return;
        setSavedLooks(prev => ({ ...prev, [look.id]: !prev[look.id] }));
        try {
            await setDoc(doc(db, 'users', auth.currentUser.uid, 'wishlist', look.id), {
                lookId: look.id, imageUrl: look.imageUrl, caption: look.caption, addedAt: serverTimestamp()
            });
        } catch (e) { console.error(e); }
    };

    if (isLoading) {
        return (
            <div style={{ background: 'var(--off-white)', minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <p style={{ color: 'var(--text-light)', fontWeight: '600' }}>Akış yükleniyor...</p>
            </div>
        );
    }

    // Boş akış
    if (looks.length === 0) {
        return (
            <div style={{ background: 'var(--off-white)', minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px', textAlign: 'center' }}>
                <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'linear-gradient(135deg, rgba(233,30,140,0.15), rgba(155,89,182,0.15))', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px' }}>
                    <UserPlus size={40} color="#E91E8C" />
                </div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: '700', color: 'var(--text-dark)', marginBottom: '12px' }}>Henüz Gönderi Yok</h2>
                <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginBottom: '32px', lineHeight: '1.5' }}>
                    Akışında içerik görebilmek için arkadaş ekle veya ilk görünümünü paylaş.
                </p>
                <button onClick={() => onNavigate('friends')} className="stitch-btn-primary" style={{ padding: '12px 32px' }}>
                    Arkadaş Bul
                </button>
            </div>
        );
    }

    return (
        <div style={{ background: 'var(--off-white)', minHeight: '100%', overflowX: 'hidden' }}>

            {/* ── Header ── */}
            <header style={{
                position: 'sticky', top: 0, zIndex: 50,
                background: 'rgba(255,245,251,0.85)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                borderBottom: '1px solid rgba(233,30,140,0.1)',
                padding: '14px 20px',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
                <h1 style={{ fontSize: '1.2rem', fontWeight: '800', background: 'linear-gradient(90deg, #E91E8C, #9B59B6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px', margin: 0, textAlign: 'center' }}>
                    Akış
                </h1>
            </header>

            {/* ── Gönderiler ── */}
            <div style={{ padding: '16px', paddingBottom: '100px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {looks.map((look) => {
                    const totalVotes = (look.votes?.love || 0) + (look.votes?.pass || 0);
                    const loveVotes = look.votes?.love || 0;
                    const rating = totalVotes > 0 ? (loveVotes / totalVotes) * 5 : 0;
                    const myVote = look.voters?.[auth.currentUser?.uid];
                    const isOwn = look.authorId === auth.currentUser?.uid;

                    return (
                        <div key={look.id} style={{
                            background: '#fff',
                            borderRadius: '20px',
                            overflow: 'hidden',
                            boxShadow: '0 4px 20px rgba(233,30,140,0.08)',
                            border: '1px solid rgba(233,30,140,0.08)'
                        }}>
                            {/* ── Instagram tarzı post header ── */}
                            <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid rgba(233,30,140,0.06)' }}>
                                <div style={{ padding: '2px', borderRadius: '50%', background: 'linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, #FFE4F0, #E91E8C)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #fff', overflow: 'hidden' }}>
                                        {look.authorPhotoURL ? (
                                            <img src={look.authorPhotoURL} alt="User" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : (
                                            <span style={{ fontWeight: '700', fontSize: '0.85rem', color: '#fff' }}>
                                                {(look.authorUsername || look.authorName || 'K')[0].toUpperCase()}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div style={{ flex: 1 }}>
                                    <p style={{ margin: 0, fontWeight: '700', fontSize: '0.875rem', color: 'var(--text-dark)' }}>
                                        {look.authorUsername ? `@${look.authorUsername}` : (look.authorName || 'kullanici')}
                                    </p>
                                    {look.groupRequested && (
                                        <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-light)' }}>{look.groupRequested}</p>
                                    )}
                                </div>
                                {/* Kaydet butonu */}
                                <button onClick={() => handleSave(look)} style={{
                                    background: 'none', border: 'none', cursor: 'pointer', padding: '6px',
                                    color: savedLooks[look.id] ? '#E91E8C' : 'var(--text-light)'
                                }}>
                                    <Bookmark size={20} fill={savedLooks[look.id] ? '#E91E8C' : 'none'} />
                                </button>
                            </div>

                            {/* ── Fotoğraf ── */}
                            <div style={{ width: '100%', aspectRatio: '4/5', overflow: 'hidden', background: '#FAF0F7', position: 'relative' }}>
                                {look.imageUrl ? (
                                    <img src={look.imageUrl} alt={look.caption} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                ) : (
                                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '3rem' }}>👗</div>
                                )}
                            </div>

                            {/* ── İçerik Alanı ── */}
                            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>

                                {/* Caption / Başlık */}
                                {look.caption && (
                                    <p style={{ margin: 0, fontWeight: '600', fontSize: '1rem', color: 'var(--text-dark)' }}>
                                        {look.caption}
                                    </p>
                                )}

                                {/* ── Yıldız Değerlendirme ── */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-light)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                        Toplam Oy: {totalVotes}
                                    </span>
                                    <div style={{ display: 'flex', gap: '2px' }}>
                                        {[1, 2, 3, 4, 5].map((star) => {
                                            const filled = star <= Math.round(rating);
                                            return (
                                                <span key={star} className="material-symbols-outlined" style={{
                                                    fontSize: '20px',
                                                    color: filled ? '#E91E8C' : '#F0D4E8',
                                                    fontVariationSettings: filled ? "'FILL' 1" : "'FILL' 0",
                                                    transition: 'color 0.2s'
                                                }}>star</span>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* ── Oy Butonları (kendi gönderileri değilse) ── */}
                                {!isOwn && (
                                    <div style={{ display: 'flex', gap: '10px' }}>
                                        {/* Bayıldım */}
                                        <button
                                            onClick={() => handleVote(look.id, 'love')}
                                            style={{
                                                flex: 1, height: '48px', borderRadius: '9999px',
                                                fontWeight: '700', fontSize: '0.9rem',
                                                border: 'none', cursor: 'pointer',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                                                transition: 'all 0.2s',
                                                background: myVote === 'love'
                                                    ? 'linear-gradient(135deg, #E91E8C, #FF6BB5)'
                                                    : 'transparent',
                                                color: myVote === 'love' ? '#fff' : '#E91E8C',
                                                boxShadow: myVote === 'love' ? '0 4px 14px rgba(233,30,140,0.35)' : 'none',
                                                outline: myVote === 'love' ? 'none' : '2px solid rgba(233,30,140,0.25)',
                                                transform: myVote === 'love' ? 'scale(1.03)' : 'scale(1)'
                                            }}
                                        >
                                            <span className="material-symbols-outlined" style={{ fontSize: '20px', fontVariationSettings: myVote === 'love' ? "'FILL' 1" : "'FILL' 0" }}>favorite</span>
                                            {t.love || 'Bayıldım'} ({loveVotes})
                                        </button>

                                        {/* Geç */}
                                        <button
                                            onClick={() => handleVote(look.id, 'pass')}
                                            style={{
                                                flex: 1, height: '48px', borderRadius: '9999px',
                                                fontWeight: '700', fontSize: '0.9rem',
                                                border: 'none', cursor: 'pointer',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                                                transition: 'all 0.2s',
                                                background: myVote === 'pass' ? '#2D1B47' : 'transparent',
                                                color: myVote === 'pass' ? '#fff' : 'var(--text-light)',
                                                outline: myVote === 'pass' ? 'none' : '2px solid rgba(155,89,182,0.2)',
                                                transform: myVote === 'pass' ? 'scale(1.03)' : 'scale(1)'
                                            }}
                                        >
                                            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>close</span>
                                            {t.pass || 'Geç'} ({look.votes?.pass || 0})
                                        </button>
                                    </div>
                                )}

                                {/* ── Yorumlar ── */}
                                <div style={{ borderTop: '1px solid rgba(233,30,140,0.08)', paddingTop: '12px' }}>
                                    {look.comments && look.comments.length > 0 && (
                                        <div style={{ marginBottom: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            {look.comments.slice(-3).map((c, i) => (
                                                <div key={i} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                                                    <div style={{
                                                        width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
                                                        background: `linear-gradient(135deg, ${c.color || '#E91E8C'}, #9B59B6)`,
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                        fontSize: '0.7rem', fontWeight: '700', color: '#fff'
                                                    }}>{c.avatar}</div>
                                                    <div style={{ flex: 1, background: 'rgba(233,30,140,0.04)', borderRadius: '12px', padding: '8px 12px' }}>
                                                        <span style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--text-dark)', marginRight: '6px' }}>{c.author}</span>
                                                        <span style={{ fontSize: '0.82rem', color: 'var(--text-dark)' }}>{c.text}</span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Yorum input */}
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                        <div style={{
                                            width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
                                            background: 'linear-gradient(135deg, #E91E8C, #9B59B6)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: '0.7rem', fontWeight: '700', color: '#fff',
                                            overflow: 'hidden'
                                        }}>
                                            {currentUserProfile?.photoURL ? (
                                                <img src={currentUserProfile.photoURL} alt="Me" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            ) : (
                                                (currentUserProfile?.username || auth.currentUser?.displayName || 'M')[0].toUpperCase()
                                            )}
                                        </div>
                                        <input
                                            type="text"
                                            placeholder={t.commentPlaceholder || 'Yorum ekle...'}
                                            value={commentTexts[look.id] || ''}
                                            onChange={(e) => setCommentTexts(prev => ({ ...prev, [look.id]: e.target.value }))}
                                            onKeyDown={(e) => { if (e.key === 'Enter') handleComment(look.id); }}
                                            style={{
                                                flex: 1, background: 'rgba(233,30,140,0.06)', border: 'none', outline: 'none',
                                                borderRadius: '9999px', padding: '9px 16px', fontSize: '0.85rem',
                                                color: 'var(--text-dark)', caretColor: '#E91E8C'
                                            }}
                                        />
                                        <button
                                            onClick={() => handleComment(look.id)}
                                            style={{
                                                width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0, border: 'none', cursor: 'pointer',
                                                background: commentTexts[look.id]?.trim()
                                                    ? 'linear-gradient(135deg, #E91E8C, #FF6BB5)'
                                                    : 'rgba(233,30,140,0.1)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.2s'
                                            }}
                                        >
                                            <Send size={14} color={commentTexts[look.id]?.trim() ? '#fff' : '#E91E8C'} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default VotingFeedScreen;
