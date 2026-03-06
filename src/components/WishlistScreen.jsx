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
        <div className="bg-background-light dark:bg-background-dark font-display text-slate-900 dark:text-slate-100 min-h-screen relative flex h-auto w-full max-w-md mx-auto flex-col overflow-x-hidden shadow-2xl">
            <header className="sticky top-0 z-50 bg-white/70 dark:bg-[#192111]/70 backdrop-blur-md border border-white/30 dark:border-primary/10 flex items-center p-4 justify-between min-h-[64px]">
                <div style={{ width: 40 }} className="flex size-10 items-center justify-center"></div>
                <h1 className="text-lg font-bold leading-tight tracking-tight flex-1 text-center capitalize">{translations[language]?.nav?.wishlist || "İstek Listesi"}</h1>
                <div style={{ width: 40 }} className="flex w-10"></div>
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
                            <div key={item.id} style={{ background: '#fff', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', position: 'relative', display: 'flex', flexDirection: 'column' }}>
                                <div style={{ position: 'relative', height: '180px' }}>
                                    <img src={item.imageUrl} alt="wishlist-item" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    <button onClick={() => handleRemove(item.id)} style={{ position: 'absolute', top: '8px', right: '8px', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', cursor: 'pointer', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' }}>
                                        <Trash2 size={16} color="#ef4444" />
                                    </button>
                                </div>
                                <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                                    <p style={{ fontSize: '0.85rem', color: '#0f172a', fontWeight: '600', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{item.caption || "Harika bir görünüm!"}</p>
                                    <button style={{ marginTop: 'auto', background: 'linear-gradient(135deg, #E91E8C, #FF6BB5)', color: '#fff', border: 'none', padding: '10px', borderRadius: '12px', fontWeight: '700', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer', boxShadow: '0 4px 12px rgba(233, 30, 140, 0.25)' }}>
                                        <ShoppingBag size={14} />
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
