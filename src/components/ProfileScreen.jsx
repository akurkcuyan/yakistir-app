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
    const [username, setUsername] = useState('');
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
                if (docSnap.exists()) {
                    if (docSnap.data().photoURL) setPhotoURL(docSnap.data().photoURL);
                    if (docSnap.data().username) setUsername(docSnap.data().username);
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
            // 1. Önce Firestore'daki verileri güncelleyelim (Kullanıcı adı ve Fotoğraf)
            // Bu kısım "re-authentication" gerektirmez, hemen başarılı olur.
            await setDoc(doc(db, 'users', auth.currentUser.uid), {
                photoURL: photoURL,
                username: username
            }, { merge: true });

            // 2. Auth Profile Güncellemesi (Ad Soyad)
            if (displayName !== auth.currentUser.displayName) {
                await updateProfile(auth.currentUser, {
                    displayName: displayName
                });
            }

            // 3. E-Posta Güncellemesi (Sadece gerçekten değiştiyse)
            const currentEmail = auth.currentUser.email?.toLowerCase().trim();
            const newEmail = email.toLowerCase().trim();

            if (newEmail !== currentEmail && newEmail !== '') {
                await updateEmail(auth.currentUser, newEmail);
            }

            // 4. Şifre Güncellemesi
            if (password.trim() !== '') {
                await updatePassword(auth.currentUser, password);
                setPassword(''); // Başarılıysa alanı temizle
            }

            alert("Profil başarıyla güncellendi!");
        } catch (error) {
            console.error("Error updating profile:", error);
            if (error.code === 'auth/requires-recent-login') {
                alert("E-posta veya şifre değişikliği için güvenlik nedeniyle lütfen çıkış yapıp tekrar giriş yaptıktan sonra deneyin. (Kullanıcı adınız kaydedilmiş olabilir)");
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
                    {translations[language]?.nav?.profile || "Profilim"}
                </h1>
            </header>

            <main className="flex-1 overflow-y-auto p-4 space-y-8 pb-40">

                {/* My Looks Section */}
                <section>
                    <h2 className="text-xl font-bold mb-4 px-2">Paylaştıklarım</h2>
                    {isLoading ? (
                        <p className="text-center text-slate-500 my-8">Yükleniyor...</p>
                    ) : myLooks.length === 0 ? (
                        <div style={{ background: '#fff', padding: '32px', borderRadius: '24px', textAlign: 'center', border: '1px solid rgba(233,30,140,0.08)', boxShadow: '0 4px 20px rgba(233,30,140,0.08)' }}>
                            <Camera size={48} className="mx-auto mb-4" style={{ color: '#E91E8C', opacity: 0.4 }} />
                            <p style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>Henüz hiçbir görünüm paylaşmadınız.</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {myLooks.map(look => (
                                <div key={look.id} style={{ background: '#fff', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 4px 20px rgba(233,30,140,0.08)', border: '1px solid rgba(233,30,140,0.08)', display: 'flex', flexDirection: 'column' }}>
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
                <section style={{ background: '#fff', padding: '24px', borderRadius: '24px', boxShadow: '0 4px 20px rgba(233,30,140,0.08)', border: '1px solid rgba(233,30,140,0.08)' }}>
                    <h2 className="text-xl font-bold mb-6 text-center" style={{ color: 'var(--text-dark)' }}>Bilgilerim</h2>

                    <div className="flex flex-col items-center mb-6 relative">
                        <div onClick={() => fileInputRef.current?.click()} style={{ position: 'relative', width: '96px', height: '96px', borderRadius: '50%', background: 'rgba(233,30,140,0.05)', overflow: 'hidden', marginBottom: '16px', border: '3px solid #fff', boxShadow: '0 4px 15px rgba(233,30,140,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                            {photoURL ? (
                                <img src={photoURL} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <User size={40} style={{ color: '#C9A8D9' }} />
                            )}
                            <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                                <Camera size={24} className="text-white" />
                            </div>
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>Resmi değiştirmek için tıkla</p>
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
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-light)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Ad Soyad</label>
                            <input
                                type="text"
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                style={{ width: '100%', height: '48px', padding: '0 16px', borderRadius: '14px', background: 'rgba(233,30,140,0.04)', border: 'none', outline: 'none', color: 'var(--text-dark)', fontSize: '0.9rem' }}
                                placeholder="Adınız"
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-light)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Kullanıcı Adı</label>
                            <div className="relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-primary font-bold">@</span>
                                <input
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))}
                                    style={{ width: '100%', height: '48px', padding: '0 16px 0 32px', borderRadius: '14px', background: 'rgba(233,30,140,0.04)', border: 'none', outline: 'none', color: 'var(--text-dark)', fontSize: '0.9rem' }}
                                    placeholder="kullanici_adi"
                                />
                            </div>
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-light)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>E-Posta</label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                style={{ width: '100%', height: '48px', padding: '0 16px', borderRadius: '14px', background: 'rgba(233,30,140,0.04)', border: 'none', outline: 'none', color: 'var(--text-dark)', fontSize: '0.9rem' }}
                                placeholder="E-Posta Adresiniz"
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-light)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Yeni Şifre</label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                style={{ width: '100%', height: '48px', padding: '0 16px', borderRadius: '14px', background: 'rgba(233,30,140,0.04)', border: 'none', outline: 'none', color: 'var(--text-dark)', fontSize: '0.9rem' }}
                                placeholder="(Değiştirmek istemiyorsanız boş bırakın)"
                            />
                        </div>

                        <button
                            disabled={isSaving}
                            onClick={handleSaveProfile}
                            style={{
                                width: '100%', height: '52px', marginTop: '16px', fontWeight: '700', borderRadius: '16px',
                                background: isSaving ? '#ccc' : 'linear-gradient(135deg, #E91E8C, #FF6BB5)',
                                color: '#fff', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                                boxShadow: isSaving ? 'none' : '0 6px 20px rgba(233,30,140,0.3)', transition: 'all 0.2s'
                            }}
                        >
                            <Save size={20} />
                            {isSaving ? "Kaydediliyor..." : "Kaydet"}
                        </button>
                    </div>

                    <div style={{ marginTop: '32px', paddingTop: '24px', borderTop: '1px solid rgba(233,30,140,0.1)' }}>
                        <button onClick={() => auth.signOut()} style={{ width: '100%', height: '52px', background: '#2D1B47', color: '#fff', fontWeight: '700', borderRadius: '16px', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}>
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
