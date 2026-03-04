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
        <div className="bg-background-light dark:bg-background-dark text-slate-900 dark:text-slate-100 flex-1 flex flex-col font-display w-full h-full relative overflow-hidden">
            <header className="sticky top-0 z-10 bg-background-light/80 dark:bg-background-dark/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between p-4">
                    <button className="flex items-center justify-center size-10 rounded-full hover:bg-primary/10 transition-colors opacity-0 pointer-events-none">
                        <span className="material-symbols-outlined">arrow_back</span>
                    </button>
                    <h1 className="text-lg font-bold tracking-tight">{translations[language]?.nav?.verdict || "Sonuçlar"}</h1>
                    <button onClick={() => auth.signOut()} className="flex items-center justify-center size-10 rounded-full hover:bg-primary/10 transition-colors text-red-500">
                        <span className="material-symbols-outlined">logout</span>
                    </button>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto pb-48 w-full max-w-md mx-auto">
                <section className="p-6 text-center">
                    <h4 className="text-primary text-xs font-bold uppercase tracking-widest mb-2">Özet Sonuçlar</h4>
                    <h2 className="text-3xl font-bold mb-6">Karar: %{lovePercent} Evet!</h2>
                    <div className="max-w-md mx-auto bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                        <div className="flex justify-between items-end mb-2">
                            <span className="text-sm font-semibold text-slate-500">Genel Onay</span>
                            <span className="text-2xl font-bold text-primary">%{lovePercent}</span>
                        </div>
                        <div className="w-full bg-primary/20 h-3 rounded-full overflow-hidden">
                            <div className="bg-primary h-full rounded-full" style={{ width: `${lovePercent}%` }}></div>
                        </div>
                        <p className="mt-4 text-sm text-slate-500 italic">"Bu görünüm yakın çevren arasında tam bir hit oldu."</p>
                    </div>
                </section>

                <section className="px-6 py-4 grid grid-cols-2 gap-4">
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                        <p className="text-xs text-slate-500 font-medium uppercase">Bayıldım</p>
                        <p className="text-2xl font-bold">{look.votes?.love || 0}</p>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                        <p className="text-xs text-slate-500 font-medium uppercase">Geç</p>
                        <p className="text-2xl font-bold">{look.votes?.pass || 0}</p>
                    </div>
                </section>

                <section className="px-6 py-4">
                    <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">En İyi Yorumlar</h3>
                    <div className="space-y-3">
                        {look.comments && look.comments.length > 0 ? (
                            look.comments.map((c, index) => (
                                <div key={index} className="flex gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                                    <div className="size-10 rounded-full bg-slate-200 overflow-hidden shrink-0 flex items-center justify-center font-bold" style={{ backgroundColor: c.color }}>
                                        {c.avatar}
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold">{c.author}</p>
                                        <p className="text-sm text-slate-600 dark:text-slate-400">"{c.text}"</p>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="text-center text-slate-500 text-sm py-4">Henüz yorum yok.</p>
                        )}
                    </div>
                </section>
            </main>

            <div className="absolute bottom-[90px] left-0 w-full p-4 bg-gradient-to-t from-background-light dark:from-background-dark via-background-light dark:via-background-dark to-transparent z-10 pointer-events-none">
                <div className="max-w-md mx-auto flex flex-col gap-3 pointer-events-auto px-2">
                    <button onClick={handleSaveToWishlist} className="w-full bg-primary text-black font-bold py-4 rounded-xl shadow-lg shadow-primary/20 hover:opacity-90 transition-all flex items-center justify-center gap-2">
                        <span className="material-symbols-outlined font-bold">bookmark</span>
                        {t.save || "İSTEK LİSTESİNE EKLE"}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DashboardScreen;
