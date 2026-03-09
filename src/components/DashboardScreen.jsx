import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot, doc, setDoc, serverTimestamp } from 'firebase/firestore';

const DashboardScreen = ({ onNavigate, language, translations }) => {
    const t = translations[language]?.dashboard || {};
    const [look, setLook] = useState(null);

    useEffect(() => {
        const q = query(collection(db, 'looks'), orderBy('createdAt', 'desc'), limit(1));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            if (!snapshot.empty) {
                setLook({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
            }
        });
        return () => unsubscribe();
    }, []);

    const handleSaveToWishlist = async () => {
        if (!look || !auth.currentUser) return;
        try {
            await setDoc(doc(db, 'users', auth.currentUser.uid, 'wishlist', look.id), {
                lookId: look.id,
                imageUrl: look.imageUrl,
                caption: look.caption,
                addedAt: serverTimestamp()
            });
            alert(t.saveAlert || "İstek listesine kaydedildi!");
        } catch (error) {
            console.error("Wishlist error:", error);
            alert("Kaydedilemedi!");
        }
    };

    if (!look) return <div className="flex h-screen items-center justify-center"><h2>Yükleniyor...</h2></div>;

    const totalVotes = (look.votes?.love || 0) + (look.votes?.pass || 0);
    const lovePercent = totalVotes === 0 ? 0 : Math.round(((look.votes?.love || 0) / totalVotes) * 100);
    const passPercent = totalVotes === 0 ? 0 : Math.round(((look.votes?.pass || 0) / totalVotes) * 100);

    return (
        <div style={{ background: 'var(--off-white)', minHeight: '100%', overflowX: 'hidden' }}>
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
                    {translations[language]?.nav?.verdict || "Sonuçlar"}
                </h1>
            </header>

            <main className="flex-1 overflow-y-auto pb-48 w-full max-w-md mx-auto">
                <section className="p-6 text-center">
                    <h4 style={{ color: '#E91E8C', fontSize: '0.75rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '8px' }}>Özet Sonuçlar</h4>
                    <h2 style={{ fontSize: '1.8rem', fontWeight: '800', color: 'var(--text-dark)', marginBottom: '24px' }}>Karar: %{lovePercent} Evet!</h2>

                    <div style={{ background: '#fff', padding: '24px', borderRadius: '24px', boxShadow: '0 4px 20px rgba(233,30,140,0.08)', border: '1px solid rgba(233,30,140,0.08)' }}>
                        <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'flex-end', marginBottom: '8px' }}>
                            <span style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-light)' }}>Genel Onay</span>
                            <span style={{ fontSize: '1.5rem', fontWeight: '800', color: '#E91E8C', marginLeft: 'auto' }}>%{lovePercent}</span>
                        </div>
                        <div style={{ width: '100%', height: '10px', background: 'rgba(233,30,140,0.1)', borderRadius: '10px', overflow: 'hidden' }}>
                            <div style={{ width: `${lovePercent}%`, height: '100%', background: 'linear-gradient(90deg, #E91E8C, #FF6BB5)', borderRadius: '10px' }}></div>
                        </div>
                        <p style={{ marginTop: '16px', fontSize: '0.85rem', color: 'var(--text-light)', fontStyle: 'italic' }}>"Bu görünüm yakın çevren arasında tam bir hit oldu."</p>
                    </div>
                </section>

                <section className="px-6 py-4 grid grid-cols-2 gap-4">
                    <div style={{ background: '#fff', padding: '16px', borderRadius: '20px', border: '1px solid rgba(233,30,140,0.08)', boxShadow: '0 4px 15px rgba(233,30,140,0.04)' }}>
                        <p style={{ fontSize: '0.7rem', color: 'var(--text-light)', fontWeight: '700', textTransform: 'uppercase' }}>Bayıldım</p>
                        <p style={{ fontSize: '1.5rem', fontWeight: '800', color: 'var(--text-dark)' }}>{look.votes?.love || 0}</p>
                    </div>
                    <div style={{ background: '#fff', padding: '16px', borderRadius: '20px', border: '1px solid rgba(233,30,140,0.08)', boxShadow: '0 4px 15px rgba(233,30,140,0.04)' }}>
                        <p style={{ fontSize: '0.7rem', color: 'var(--text-light)', fontWeight: '700', textTransform: 'uppercase' }}>Geç</p>
                        <p style={{ fontSize: '1.5rem', fontWeight: '800', color: 'var(--text-dark)' }}>{look.votes?.pass || 0}</p>
                    </div>
                </section>

                <section className="px-6 py-4">
                    <h3 style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--text-dark)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: '4px', height: '16px', background: '#E91E8C', borderRadius: '4px' }}></span>
                        En İyi Yorumlar
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {look.comments && look.comments.length > 0 ? (
                            look.comments.map((c, index) => (
                                <div key={index} style={{ display: 'flex', gap: '12px', background: '#fff', padding: '12px', borderRadius: '18px', boxShadow: '0 4px 15px rgba(233,30,140,0.04)', border: '1px solid rgba(233,30,140,0.06)' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: c.color || '#E91E8C', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: '700', fontSize: '0.8rem' }}>
                                        {c.avatar}
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <p style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-dark)' }}>{c.author}</p>
                                        <p style={{ fontSize: '0.85rem', color: 'var(--text-dark)', lineHeight: '1.4' }}>"{c.text}"</p>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p style={{ textAlign: 'center', color: 'var(--text-light)', fontSize: '0.85rem', padding: '20px' }}>Henüz yorum yok.</p>
                        )}
                    </div>
                </section>
            </main>

            <div style={{ position: 'fixed', bottom: '100px', left: 0, right: 0, padding: '0 20px', zIndex: 10 }}>
                <button
                    onClick={handleSaveToWishlist}
                    style={{
                        width: '100%', height: '56px', background: 'linear-gradient(135deg, #E91E8C, #FF6BB5)',
                        color: '#fff', fontWeight: '800', borderRadius: '18px', border: 'none',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                        boxShadow: '0 8px 25px rgba(233,30,140,0.3)', cursor: 'pointer', fontSize: '0.95rem'
                    }}
                >
                    <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>bookmark</span>
                    {t.save || "İSTEK LİSTESİNE EKLE"}
                </button>
            </div>
        </div>
    );
};

export default DashboardScreen;
