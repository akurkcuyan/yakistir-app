import React, { useState, useEffect } from 'react';
import { Heart, LogOut, ShoppingBag, Trash2 } from 'lucide-react';
import { db, auth } from '../firebase';
import { collection, query, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore';

const WishlistScreen = ({ language, translations }) => {
    const t = translations[language]?.wishlist || {};
    const [wishlistItems, setWishlistItems] = useState([]);

    useEffect(() => {
        if (!auth.currentUser) return;
        const q = query(collection(db, 'users', auth.currentUser.uid, 'wishlist'), orderBy('addedAt', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setWishlistItems(items);
        });
        return () => unsubscribe();
    }, []);

    const handleRemove = async (itemId) => {
        if (!auth.currentUser) return;
        await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'wishlist', itemId));
    };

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
                    {translations[language]?.nav?.wishlist || "İstek Listesi"}
                </h1>
            </header>

            <main className="flex-1 overflow-y-auto p-4 flex flex-col pb-32 h-full">
                {wishlistItems.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center pb-20">
                        <div style={{ width: '100px', height: '100px', borderRadius: '50%', background: 'rgba(128, 230, 25, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px' }}>
                            <Heart size={40} color="#E91E8C" />
                        </div>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">{t.title || "İstek Listem"}</h2>
                        <p className="text-slate-500 text-center max-w-[80%]">{t.empty || "İstek listeniz henüz boş. Görünüm paylaşmaya başlayın!"}</p>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', padding: '16px 0' }}>
                        {wishlistItems.map((item) => (
                            <div key={item.id} style={{ background: '#fff', borderRadius: '24px', overflow: 'hidden', boxShadow: '0 4px 20px rgba(233,30,140,0.08)', border: '1px solid rgba(233,30,140,0.08)', position: 'relative', display: 'flex', flexDirection: 'column' }}>
                                <div style={{ position: 'relative', height: '180px' }}>
                                    <img src={item.imageUrl} alt="wishlist-item" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    <button onClick={() => handleRemove(item.id)} style={{ position: 'absolute', top: '10px', right: '10px', width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', cursor: 'pointer', boxShadow: '0 4px 10px rgba(0,0,0,0.1)', color: '#ef4444' }}>
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                                <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}>
                                    <p style={{ fontSize: '0.85rem', color: 'var(--text-dark)', fontWeight: '700', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: '1.4' }}>{item.caption || "Harika bir görünüm!"}</p>
                                    <button style={{
                                        marginTop: 'auto', background: 'linear-gradient(135deg, #E91E8C, #FF6BB5)', color: '#fff', border: 'none', padding: '12px', borderRadius: '14px',
                                        fontWeight: '800', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer',
                                        boxShadow: '0 6px 15px rgba(233, 30, 140, 0.25)', transition: 'transform 0.2s'
                                    }}>
                                        <ShoppingBag size={16} />
                                        {t.buyNow || "Satın Al"}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )
                }
            </main >
        </div >
    );
};

export default WishlistScreen;
