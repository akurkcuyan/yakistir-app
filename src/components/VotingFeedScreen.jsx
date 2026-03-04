import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot, doc, updateDoc, arrayUnion, setDoc, serverTimestamp, where } from 'firebase/firestore';
import { UserPlus } from 'lucide-react';

const VotingFeedScreen = ({ onNavigate, language, translations }) => {
    const t = translations[language]?.voting || {};
    const [looks, setLooks] = useState([]);
    const [commentTexts, setCommentTexts] = useState({});

    useEffect(() => {
        if (!auth.currentUser) return;

        let unsubscribeLooks = null;

        const friendsRef = collection(db, 'users', auth.currentUser.uid, 'friends');
        const unsubscribeFriends = onSnapshot(friendsRef, (snapshot) => {
            const friendIds = snapshot.docs.map(doc => doc.id);
            const allowedIds = [auth.currentUser.uid, ...friendIds];

            // Cleanup previous looks listener if it exists
            if (unsubscribeLooks) unsubscribeLooks();

            const q = query(
                collection(db, 'looks'),
                where('authorId', 'in', allowedIds),
                orderBy('createdAt', 'desc'),
                limit(20)
            );

            unsubscribeLooks = onSnapshot(q, (snapshot) => {
                const fetchedLooks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setLooks(fetchedLooks);
            }, (err) => {
                console.error("Looks query error:", err);
            });
        });

        return () => {
            unsubscribeFriends();
            if (unsubscribeLooks) unsubscribeLooks();
        };
    }, []);

    const handleVote = async (lookId, type) => {
        if (!auth.currentUser) return;
        const userId = auth.currentUser.uid;

        // Get recent look data from the current state (Avoid closure staleness issues)
        const currentLook = looks.find(l => l.id === lookId);
        if (!currentLook) return;

        const currentVotes = currentLook.votes || { love: 0, pass: 0 };
        const voters = currentLook.voters || {};
        const previousVote = voters[userId];

        if (previousVote === type) {
            return;
        }

        const newVotes = { ...currentVotes };
        const newVoters = { ...voters };

        if (previousVote) {
            newVotes[previousVote] = Math.max(0, newVotes[previousVote] - 1);
        }

        newVotes[type] = (newVotes[type] || 0) + 1;
        newVoters[userId] = type;

        // --- Optimistic Update ---
        setLooks(prevLooks => prevLooks.map(l =>
            l.id === lookId ? { ...l, votes: newVotes, voters: newVoters } : l
        ));

        // --- Firebase Update ---
        try {
            const lookRef = doc(db, 'looks', lookId);
            await updateDoc(lookRef, {
                votes: newVotes,
                voters: newVoters
            });
        } catch (error) {
            console.error("Voting update error:", error);
            // Optional: Revert local state if error occurs? 
            // In most cases, the next snapshot will fix it.
        }
    };

    const handleComment = async (lookId) => {
        const text = commentTexts[lookId];
        if (!text || !text.trim()) return;

        const lookRef = doc(db, 'looks', lookId);
        const newComment = {
            author: auth.currentUser?.displayName || "Misafir",
            text: text,
            color: '#80e619',
            avatar: auth.currentUser?.displayName ? auth.currentUser.displayName[0].toUpperCase() : 'M',
            timestamp: new Date().toISOString()
        };
        await updateDoc(lookRef, {
            comments: arrayUnion(newComment)
        });
        setCommentTexts(prev => ({ ...prev, [lookId]: '' }));
    };

    const updateCommentText = (lookId, text) => {
        setCommentTexts(prev => ({ ...prev, [lookId]: text }));
    };

    const handleSaveToWishlist = async (look) => {
        if (!look || !auth.currentUser) return;
        try {
            await setDoc(doc(db, 'users', auth.currentUser.uid, 'wishlist', look.id), {
                lookId: look.id,
                imageUrl: look.imageUrl,
                caption: look.caption,
                addedAt: serverTimestamp()
            });
            alert("İstek listesine eklendi!");
        } catch (error) {
            console.error("Wishlist error:", error);
            alert("Kaydedilemedi!");
        }
    };

    if (!auth.currentUser) return null;

    if (looks.length === 0) {
        return (
            <div className="bg-background-light dark:bg-background-dark font-display text-slate-900 dark:text-slate-100 min-h-screen flex flex-col items-center justify-center p-8 text-center">
                <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mb-6">
                    <UserPlus size={40} className="text-primary" />
                </div>
                <h2 className="text-2xl font-bold mb-4">Henüz Gönderi Yok</h2>
                <p className="text-slate-500 mb-8 max-w-xs">
                    Akışında içerik görebilmek için arkadaş eklemelisin veya kendi görünümünü paylaşmalısın.
                </p>
                <button
                    onClick={() => onNavigate('friends')}
                    className="stitch-btn-primary px-8 py-3 rounded-full font-bold shadow-lg shadow-primary/20"
                >
                    Arkadaş Bul
                </button>
            </div>
        );
    }

    return (
        <div className="bg-background-light dark:bg-background-dark font-display text-slate-900 dark:text-slate-100 min-h-screen relative flex h-auto w-full max-w-md mx-auto flex-col overflow-x-hidden shadow-2xl">
            <header className="sticky top-0 z-50 bg-white/70 dark:bg-[#192111]/70 backdrop-blur-md border border-white/30 dark:border-primary/10 flex items-center p-4 justify-between min-h-[64px]">
                <div style={{ width: 40 }} className="flex size-10 items-center justify-center"></div>
                <h1 className="text-lg font-bold leading-tight tracking-tight flex-1 text-center capitalize">Akış</h1>
                <div style={{ width: 40 }} className="flex w-10"></div>
            </header>



            <main className="flex-1 overflow-y-auto p-4 space-y-12 pb-32">
                {looks.map((lookItem) => (
                    <div key={lookItem.id} className="space-y-6 block">
                        <div className="rounded-xl overflow-hidden shadow-xl bg-white dark:bg-slate-800/50 border border-primary/5">
                            <div className="relative w-full aspect-[3/4] bg-center bg-cover" style={{ backgroundImage: `url(${lookItem.imageUrl})` }}>
                                <div className="absolute top-4 left-4 flex items-center gap-2 bg-white/70 dark:bg-[#192111]/70 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/30">
                                    <div className="size-6 rounded-full bg-primary/20 overflow-hidden font-bold flex items-center justify-center text-xs dark:text-white">
                                        {lookItem.groupRequested ? lookItem.groupRequested[0].toUpperCase() : 'A'}
                                    </div>
                                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{lookItem.groupRequested || 'Anonim'}</span>
                                </div>
                                <button onClick={() => handleSaveToWishlist(lookItem)} className="absolute top-4 right-4 flex items-center justify-center size-10 rounded-full bg-white/70 dark:bg-[#192111]/70 backdrop-blur-md border border-white/30 text-slate-900 dark:text-slate-100 hover:bg-white/90 transition-colors z-10 cursor-pointer shadow-lg hover:text-primary">
                                    <span className="material-symbols-outlined text-xl">bookmark</span>
                                </button>
                            </div>
                            <div className="p-5 space-y-4">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h3 className="text-xl font-bold leading-tight">{lookItem.caption}</h3>
                                        <p className="text-slate-500 dark:text-slate-400 text-sm">Grup: {lookItem.groupRequested || 'Tümü'}</p>
                                    </div>
                                    <span className="text-xs text-slate-400">Yeni</span>
                                </div>
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-xs font-black tracking-widest text-slate-400 uppercase">Toplam Oy: {(lookItem.votes?.love || 0) + (lookItem.votes?.pass || 0)}</h4>
                                        <div className="flex gap-1">
                                            {[1, 2, 3, 4, 5].map((star) => {
                                                const totalVotes = (lookItem.votes?.love || 0) + (lookItem.votes?.pass || 0);
                                                const loveVotes = lookItem.votes?.love || 0;
                                                const rating = totalVotes > 0 ? (loveVotes / totalVotes) * 5 : 0;
                                                const isFilled = star <= Math.round(rating);

                                                return (
                                                    <span
                                                        key={star}
                                                        className={`material-symbols-outlined text-xl transition-colors ${isFilled ? 'text-primary' : 'text-slate-300 dark:text-slate-600'}`}
                                                        style={{ fontVariationSettings: isFilled ? "'FILL' 1" : "'FILL' 0" }}
                                                    >
                                                        star
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    {lookItem.authorId !== auth.currentUser?.uid && (
                                        <div className="flex gap-3">
                                            <button onClick={() => handleVote(lookItem.id, 'love')} className={`flex-1 h-12 rounded-full font-bold flex items-center justify-center gap-2 transition-transform ${lookItem.voters?.[auth.currentUser?.uid] === 'love' ? 'bg-primary text-slate-900 shadow-lg shadow-primary/20 scale-[1.02] border-transparent' : 'bg-transparent border-2 border-primary/20 text-slate-900 dark:text-slate-100 hover:bg-primary/5'}`}>
                                                <span className="material-symbols-outlined" style={{ fontVariationSettings: lookItem.voters?.[auth.currentUser?.uid] === 'love' ? "'FILL' 1" : "'FILL' 0" }}>favorite</span>
                                                {t.love || "Bayıldım"} ({lookItem.votes?.love || 0})
                                            </button>
                                            <button onClick={() => handleVote(lookItem.id, 'pass')} className={`flex-1 h-12 rounded-full font-bold flex items-center justify-center gap-2 transition-transform ${lookItem.voters?.[auth.currentUser?.uid] === 'pass' ? 'bg-slate-800 text-white shadow-lg border-transparent scale-[1.02]' : 'bg-transparent border-2 border-primary/20 text-slate-900 dark:text-slate-100 hover:bg-primary/5'}`}>
                                                <span className="material-symbols-outlined">close</span>
                                                {t.pass || "Geç"} ({lookItem.votes?.pass || 0})
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-bold">Yorumlar</h3>
                            </div>
                            <div className="space-y-3">
                                {lookItem.comments && lookItem.comments.length > 0 ? (
                                    lookItem.comments.slice(-3).map((c, index) => (
                                        <div key={index} className="flex gap-3 p-3 rounded-lg bg-white/70 dark:bg-[#192111]/70 backdrop-blur-md border border-white/30 dark:border-primary/10">
                                            <div className="size-10 rounded-full shrink-0 overflow-hidden bg-slate-200 flex items-center justify-center font-bold" style={{ backgroundColor: c.color }}>
                                                {c.avatar}
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex justify-between items-center mb-0.5">
                                                    <span className="text-sm font-bold">{c.author}</span>
                                                    <span className="text-[10px] text-slate-400">Az önce</span>
                                                </div>
                                                <p className="text-sm text-slate-600 dark:text-slate-300">{c.text}</p>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-center text-slate-500 italic text-sm">İlk yorumu sen yap...</p>
                                )}

                                <div className="flex gap-2 items-center px-2 mt-4">
                                    <div className="flex-1 relative">
                                        <input
                                            className="w-full h-10 rounded-full bg-slate-100 dark:bg-slate-800 border-none focus:ring-2 focus:ring-primary text-sm px-4 outline-none"
                                            placeholder={t.commentPlaceholder || "Yorum ekle..."}
                                            type="text"
                                            value={commentTexts[lookItem.id] || ''}
                                            onChange={(e) => updateCommentText(lookItem.id, e.target.value)}
                                        />
                                    </div>
                                    <button onClick={() => handleComment(lookItem.id)} className="size-10 flex items-center justify-center rounded-full bg-primary text-slate-900 cursor-pointer hover:bg-green-400">
                                        <span className="material-symbols-outlined text-xl">send</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </main>
        </div>
    );
};

export default VotingFeedScreen;
