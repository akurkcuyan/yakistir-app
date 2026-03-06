import React, { useState, useEffect, useRef } from 'react';
import { LogOut, User, Save, Trash2, Camera, LogOut as LogOutIcon, Heart } from 'lucide-react';
import { db, auth } from '../firebase';
import { collection, query, where, getDocs, doc, deleteDoc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { updateProfile, updateEmail, updatePassword } from 'firebase/auth';

const ProfileScreen = ({ language, translations }) => {
    const [myLooks, setMyLooks] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    // User profile state
    const [displayName, setDisplayName] = useState(auth.currentUser?.displayName || '');
    const [email, setEmail] = useState(auth.currentUser?.email || '');
    const [photoURL, setPhotoURL] = useState(auth.currentUser?.photoURL || '');
    const [password, setPassword] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const fileInputRef = useRef(null);

    const handleImageSelect = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 400; // smaller for profile pic
                    const scaleSize = MAX_WIDTH / img.width;
                    canvas.width = MAX_WIDTH;
                    canvas.height = img.height * scaleSize;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    const resizedBase64 = canvas.toDataURL('image/jpeg', 0.8);
                    setPhotoURL(resizedBase64);
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        }
    };

    useEffect(() => {
        const fetchMyLooks = async () => {
            if (!auth.currentUser) return;
            try {
                // To do this query, we need an index on authorId and createdAt. 
                // To avoid complex index errors for a simple demo, we can just query by authorId and sort in memory, or use a simple query.
                const q = query(
                    collection(db, 'looks'),
                    where('authorId', '==', auth.currentUser.uid)
                );

                const snapshot = await getDocs(q);
                const looks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                // Sort by createdAt descending locally
                looks.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
                setMyLooks(looks);
            } catch (error) {
                console.error("Error fetching my looks:", error);
            } finally {
                setIsLoading(false);
            }
        };

        const fetchCustomProfile = async () => {
            if (!auth.currentUser) return;
            try {
                const docRef = doc(db, 'users', auth.currentUser.uid);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists() && docSnap.data().photoURL) {
                    setPhotoURL(docSnap.data().photoURL);
                }
            } catch (error) {
                console.error("Error fetching profile photo:", error);
            }
        };

        fetchMyLooks();
        fetchCustomProfile();
    }, []);

    const handleSaveProfile = async () => {
        if (!auth.currentUser) return;
        setIsSaving(true);
        try {
            // Update Auth Profile (without photoURL to avoid limits)
            await updateProfile(auth.currentUser, {
                displayName: displayName
            });

            // Save photoURL in Firestore to avoid 'photoURL too long' error
            await setDoc(doc(db, 'users', auth.currentUser.uid), {
                photoURL: photoURL
            }, { merge: true });

            // Update Email
            if (email !== auth.currentUser.email) {
                await updateEmail(auth.currentUser, email);
            }

            // Update Password
            if (password.trim() !== '') {
                await updatePassword(auth.currentUser, password);
                setPassword(''); // clear after success
            }

            alert("Profil başarıyla güncellendi!");
        } catch (error) {
            console.error("Error updating profile:", error);
            if (error.code === 'auth/requires-recent-login') {
                alert("E-posta adresini değiştirmek için lütfen çıkış yapıp tekrar giriş yapın.");
            } else {
                alert("Profil güncellenirken bir hata oluştu: " + error.message);
            }
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteLook = async (lookId) => {
        if (!window.confirm("Bu paylaşımı silmek istediğinize emin misiniz?")) return;

        try {
            await deleteDoc(doc(db, 'looks', lookId));
            setMyLooks(prev => prev.filter(look => look.id !== lookId));
        } catch (error) {
            console.error("Error deleting look:", error);
            alert("Silinirken bir hata oluştu.");
        }
    };

    const handleSaveToWishlist = async (look) => {
        if (!auth.currentUser) return;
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

    return (
        <div className="bg-background-light dark:bg-background-dark font-display text-slate-900 dark:text-slate-100 h-full relative flex w-full max-w-md mx-auto flex-col overflow-x-hidden shadow-2xl">
            <header className="sticky top-0 z-50 bg-white/70 dark:bg-[#192111]/70 backdrop-blur-md border border-white/30 dark:border-primary/10 flex items-center p-4 justify-between min-h-[64px]">
                <div style={{ width: 40 }} className="flex size-10 items-center justify-center"></div>
                <h1 className="text-lg font-bold leading-tight tracking-tight flex-1 text-center capitalize">{translations[language]?.nav?.profile || "Profilim"}</h1>
                <div style={{ width: 40 }} className="flex w-10"></div>
            </header>

            <main className="flex-1 overflow-y-auto p-4 space-y-8 pb-40">

                {/* My Looks Section */}
                <section>
                    <h2 className="text-xl font-bold mb-4 px-2">Paylaştıklarım</h2>
                    {isLoading ? (
                        <p className="text-center text-slate-500 my-8">Yükleniyor...</p>
                    ) : myLooks.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800/50 p-8 rounded-3xl text-center border border-primary/10 shadow-lg" style={{ background: 'rgba(255, 255, 255, 0.6)' }}>
                            <Camera size={48} className="mx-auto mb-4" style={{ color: '#E91E8C', opacity: 0.4 }} />
                            <p className="text-slate-500" style={{ color: '#9B7BB0' }}>Henüz hiçbir görünüm paylaşmadınız.</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {myLooks.map(look => (
                                <div key={look.id} className="bg-white dark:bg-slate-800/50 rounded-2xl overflow-hidden shadow-lg border border-primary/10 flex flex-col">
                                    <div className="flex">
                                        <div className="w-1/3 aspect-[3/4] bg-cover bg-center" style={{ backgroundImage: `url(${look.imageUrl})` }}></div>
                                        <div className="w-2/3 p-4 flex flex-col gap-2 relative">

                                            <div className="absolute top-4 right-4 flex gap-2">
                                                <button
                                                    onClick={() => handleSaveToWishlist(look)}
                                                    className="text-slate-300 hover:text-primary transition-colors flex items-center justify-center bg-slate-800/10 dark:bg-slate-100/10 size-8 rounded-full"
                                                >
                                                    <Heart size={18} />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteLook(look.id)}
                                                    className="text-slate-300 hover:text-red-500 transition-colors flex items-center justify-center bg-slate-800/10 dark:bg-slate-100/10 size-8 rounded-full"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>

                                            <p className="font-bold text-sm line-clamp-2 pr-8">{look.caption}</p>
                                            <p className="text-xs text-slate-500">Hedef: {look.groupRequested || 'Tümü'}</p>

                                            <div className="mt-auto space-y-2">
                                                <div className="flex gap-2 text-sm font-bold w-full justify-between items-center px-3 py-2 rounded-lg" style={{ background: 'rgba(233,30,140,0.08)', color: '#E91E8C' }}>
                                                    <span>Bayıldım</span>
                                                    <span>{look.votes?.love || 0}</span>
                                                </div>
                                                <div className="flex gap-2 text-sm font-bold w-full justify-between items-center bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg text-slate-600 dark:text-slate-400">
                                                    <span>Geç</span>
                                                    <span>{look.votes?.pass || 0}</span>
                                                </div>
                                            </div>

                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <hr className="border-t border-slate-200 dark:border-slate-800" />

                {/* Profile Editor */}
                <section className="bg-white dark:bg-slate-800/50 p-6 rounded-3xl shadow-xl border border-primary/10">
                    <h2 className="text-xl font-bold mb-6 text-center">Bilgilerim</h2>

                    <div className="flex flex-col items-center mb-6 relative">
                        <div onClick={() => fileInputRef.current?.click()} className="relative size-24 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mb-4 border-4 border-primary/20 flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity">
                            {photoURL ? (
                                <img src={photoURL} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <User size={40} className="text-slate-400" />
                            )}
                            <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                                <Camera size={24} className="text-white" />
                            </div>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Resmi değiştirmek için tıkla</p>
                        <input
                            type="file"
                            accept="image/*"
                            ref={fileInputRef}
                            style={{ display: 'none' }}
                            onChange={handleImageSelect}
                        />
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-1">Ad Soyad</label>
                            <input
                                type="text"
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                className="w-full h-12 px-4 rounded-xl bg-slate-100 dark:bg-slate-900 border-none focus:ring-2 focus:ring-primary outline-none"
                                placeholder="Adınız"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-1">E-Posta</label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full h-12 px-4 rounded-xl bg-slate-100 dark:bg-slate-900 border-none focus:ring-2 focus:ring-primary outline-none"
                                placeholder="E-Posta Adresiniz"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-1">Yeni Şifre</label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full h-12 px-4 rounded-xl bg-slate-100 dark:bg-slate-900 border-none focus:ring-2 focus:ring-primary outline-none"
                                placeholder="(Değiştirmek istemiyorsanız boş bırakın)"
                            />
                        </div>

                        <button
                            disabled={isSaving}
                            onClick={handleSaveProfile}
                            className="w-full h-12 mt-4 font-bold rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50 text-white"
                            style={{ background: isSaving ? '#ccc' : 'linear-gradient(135deg, #E91E8C, #FF6BB5)', boxShadow: '0 4px 14px rgba(233,30,140,0.3)' }}
                        >
                            <Save size={20} />
                            {isSaving ? "Kaydediliyor..." : "Kaydet"}
                        </button>
                    </div>

                    <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700">
                        <button onClick={() => auth.signOut()} className="w-full h-12 bg-transparent text-red-500 font-bold rounded-xl border-2 border-red-500/20 flex items-center justify-center gap-2 hover:bg-red-500/10 transition-colors">
                            <LogOutIcon size={20} />
                            Çıkış Yap
                        </button>
                    </div>
                </section>

                <div className="h-20 w-full shrink-0"></div>
            </main>
        </div>
    );
};

export default ProfileScreen;
