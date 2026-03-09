import React, { useState, useRef } from 'react';
import { LogOut, X, Plus, Camera } from 'lucide-react';
import { db, auth } from '../firebase';
import { collection, addDoc, serverTimestamp, onSnapshot, doc, getDoc } from 'firebase/firestore';

const CaptureScreen = ({ onNavigate, language, translations }) => {
    const t = translations[language]?.capture || {};
    const [caption, setCaption] = useState('');
    const [selectedImage, setSelectedImage] = useState(null);
    const [selectedGroupId, setSelectedGroupId] = useState('all');
    const [groups, setGroups] = useState([
        { id: 'all', name: 'Herkes', img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCH1giVI-StxPuaYnbMgcEzCVpk14du79QQWXGYvkqmORuu-uPXxoQoatNH9iHFuUi-B985zWopIcBz6AZxlk_hauPU93ANjEcIVFh0CE4KLCP0tkCl5K2sbHAWedi_O_4nSiV5XtK06cxiKvR2TA9wz7JyI1OW-VE7tk1MtxM5gE4hARukXxdlwcrTy_RyjXGrSFQCDC74A_OpmyL8mX0uaH4zb8fk94qHSGiPf9IHB0jHRDPdRb--r9qZvfYfdIlYYTO9gEtKNvE' }
    ]);
    const [authorUsername, setAuthorUsername] = useState('');
    const [authorPhotoURL, setAuthorPhotoURL] = useState('');
    const fileInputRef = useRef(null);

    React.useEffect(() => {
        if (!auth.currentUser) return;
        const groupsRef = collection(db, 'users', auth.currentUser.uid, 'groups');
        const unsubscribe = onSnapshot(groupsRef, (snapshot) => {
            const fetchedGroups = snapshot.docs.map(doc => ({
                id: doc.id,
                name: doc.data().name,
                img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA-WadvrJwMDNpNpupjc5P3t6PJpDxScVLJGalBiQbx1IiesM4yC6_e34vs_JQ8BdbcLRjLboGLuZ8Xpl1YuVVzmO8aj0oVUi6E9-CuDq_FV6Syl0qE66Dq6VgrjmwRgI5XnGbNaP-KE2mO3NvgC5-b-mBprNPHAmN7d_fz_IbnYThHDzi55IKgS2G1p9_wiOdDikHW-aKMAGyI53_tzdIt9fXcw9DSLKyovfHH02Bhobwhi3bir-0URWnArYIAJFw4K2NAZo7mvks'
            }));
            setGroups([
                { id: 'all', name: 'Herkes', img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCH1giVI-StxPuaYnbMgcEzCVpk14du79QQWXGYvkqmORuu-uPXxoQoatNH9iHFuUi-B985zWopIcBz6AZxlk_hauPU93ANjEcIVFh0CE4KLCP0tkCl5K2sbHAWedi_O_4nSiV5XtK06cxiKvR2TA9wz7JyI1OW-VE7tk1MtxM5gE4hARukXxdlwcrTy_RyjXGrSFQCDC74A_OpmyL8mX0uaH4zb8fk94qHSGiPf9IHB0jHRDPdRb--r9qZvfYfdIlYYTO9gEtKNvE' },
                ...fetchedGroups
            ]);
        });

        const fetchUserData = async () => {
            const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
            if (userDoc.exists()) {
                const data = userDoc.data();
                if (data.username) setAuthorUsername(data.username);
                else setAuthorUsername(auth.currentUser.displayName || auth.currentUser.email.split('@')[0]);

                if (data.photoURL) setAuthorPhotoURL(data.photoURL);
            } else {
                setAuthorUsername(auth.currentUser.displayName || auth.currentUser.email.split('@')[0]);
            }
        };
        fetchUserData();

        return () => unsubscribe();
    }, []);

    const handleImageSelect = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                // Resize image to prevent Firestore 1MB limit errors
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 800;
                    const scaleSize = MAX_WIDTH / img.width;
                    canvas.width = MAX_WIDTH;
                    canvas.height = img.height * scaleSize;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    const resizedBase64 = canvas.toDataURL('image/jpeg', 0.7);
                    setSelectedImage(resizedBase64);
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        }
    };

    const handleShare = async () => {
        try {
            const groupName = groups.find(c => c.id === selectedGroupId)?.name || 'Tümü';
            await addDoc(collection(db, 'looks'), {
                authorId: auth.currentUser.uid,
                authorEmail: auth.currentUser.email,
                authorName: auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
                authorUsername: authorUsername,
                authorPhotoURL: authorPhotoURL,
                imageUrl: selectedImage || "https://lh3.googleusercontent.com/aida-public/AB6AXuBtwLLhtJ8kUcHey7w3cXmZmcdy1bdQGDIkIPReIJOGkJ17AExRo0FpExS1Jf5VbHakvLN2UcBNACbw16X5S5gM60M4jqP2QUL4l4841MvrCZdo4PNkcAdIxXnMdpdG4ORykxAydvpOb77QmmL3t-XP4f1yVSj3QFriwTDQ1kjtp4wGArCFc5JxSSFxB_JllBnuBQyqfUNfKhI8dSTXSRDoLr2Lu6oDBBDvbSOeq4MHwYzgNcB7-1MbqNygxifZi9rLn3zZTkZJBbM",
                caption: caption || "Bu renk beni solgun mu gösterdi?",
                groupRequested: groupName,
                votes: { love: 0, pass: 0 },
                comments: [],
                createdAt: serverTimestamp()
            });
            onNavigate('voting');
        } catch (error) {
            console.error("Error adding document: ", error);
            alert("Hata: " + error.message);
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
                display: 'flex', alignItems: 'center', justifyContent: 'space-between'
            }}>
                <div style={{ width: 40 }} className="flex size-10 items-center justify-center">
                    <button className="flex items-center justify-center rounded-full text-slate-900 dark:text-slate-100 hover:bg-primary/10 transition-colors" onClick={() => onNavigate('voting')}>
                        <X size={24} color="#E91E8C" />
                    </button>
                </div>
                <h1 style={{ fontSize: '1.2rem', fontWeight: '800', background: 'linear-gradient(90deg, #E91E8C, #9B59B6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px', margin: 0, textAlign: 'center' }}>
                    Görünümü paylaş
                </h1>
                <div style={{ width: 40 }} className="flex w-10"></div>
            </header>

            <main className="stitch-main">
                <div className="stitch-hero">
                    <div className="stitch-hero-image-wrapper" style={{ position: 'relative' }}>
                        <img
                            src={selectedImage || "https://lh3.googleusercontent.com/aida-public/AB6AXuBtwLLhtJ8kUcHey7w3cXmZmcdy1bdQGDIkIPReIJOGkJ17AExRo0FpExS1Jf5VbHakvLN2UcBNACbw16X5S5gM60M4jqP2QUL4l4841MvrCZdo4PNkcAdIxXnMdpdG4ORykxAydvpOb77QmmL3t-XP4f1yVSj3QFriwTDQ1kjtp4wGArCFc5JxSSFxB_JllBnuBQyqfUNfKhI8dSTXSRDoLr2Lu6oDBBDvbSOeq4MHwYzgNcB7-1MbqNygxifZi9rLn3zZTkZJBbM"}
                            alt="Moda Görünümü"
                            className="stitch-hero-img"
                        />

                        <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            ref={fileInputRef}
                            style={{ display: 'none' }}
                            onChange={handleImageSelect}
                        />

                        {/* Circular camera button */}
                        <button
                            onClick={() => fileInputRef.current.click()}
                            style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(233, 30, 140, 0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '4px solid #fff', boxShadow: '0 8px 25px rgba(233, 30, 140, 0.3)', cursor: 'pointer', zIndex: 10 }}
                        >
                            <Camera size={40} color="#fff" />
                        </button>

                        <div className="stitch-comment-box">
                            <div className="stitch-comment-inner">
                                <div className="stitch-comment-text-group">
                                    <input
                                        className="stitch-caption-input"
                                        placeholder="Bir mesaj ekle..."
                                        value={caption}
                                        onChange={(e) => setCaption(e.target.value)}
                                    />
                                    <div className="stitch-user-meta">
                                        <div className="stitch-user-avatar">
                                            <img src="https://lh3.googleusercontent.com/aida-public/AB6AXuCH1giVI-StxPuaYnbMgcEzCVpk14du79QQWXGYvkqmORuu-uPXxoQoatNH9iHFuUi-B985zWopIcBz6AZxlk_hauPU93ANjEcIVFh0CE4KLCP0tkCl5K2sbHAWedi_O_4nSiV5XtK06cxiKvR2TA9wz7JyI1OW-VE7tk1MtxM5gE4hARukXxdlwcrTy_RyjXGrSFQCDC74A_OpmyL8mX0uaH4zb8fk94qHSGiPf9IHB0jHRDPdRb--r9qZvfYfdIlYYTO9gEtKNvE" alt="Avatar" />
                                        </div>
                                        <p>@ayse_stil • 2 dk önce</p>
                                    </div>
                                </div>
                                <button className="stitch-btn-primary" onClick={handleShare}>
                                    Gönder
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <section className="stitch-quick-share">
                    <div className="stitch-qs-header">
                        <h3>HIZLI PAYLAŞ</h3>
                        <span>Hepsini Gör</span>
                    </div>
                    <div className="stitch-qs-list">
                        {groups.map((contact) => (
                            <div key={contact.id} className="stitch-qs-item" onClick={() => setSelectedGroupId(contact.id)}>
                                <div className={`stitch-qs-avatar-ring ${selectedGroupId === contact.id ? 'active' : ''}`}>
                                    <div className="stitch-qs-avatar">
                                        <img src={contact.img} alt={contact.name} />
                                    </div>
                                    {selectedGroupId === contact.id && <div className="stitch-qs-badge"></div>}
                                </div>
                                <span className="stitch-qs-name" style={{ fontWeight: selectedGroupId === contact.id ? '700' : '500' }}>
                                    {contact.name.split(' ').join('\n').split('\n').map((l, i) => <React.Fragment key={i}>{l}<br /></React.Fragment>)}
                                </span>
                            </div>
                        ))}

                        <div className="stitch-qs-item" onClick={() => onNavigate('friends')}>
                            <button className="stitch-add-btn">
                                <Plus size={24} color="#94a3b8" />
                            </button>
                            <span className="stitch-qs-name">Yeni<br />Kişi</span>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default CaptureScreen;
