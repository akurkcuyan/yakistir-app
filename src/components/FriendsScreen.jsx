import React, { useState } from 'react';
import { Search, UserPlus, QrCode, Phone, ChevronRight, LogOut, MailPlus, Edit2, Trash2, Save, X } from 'lucide-react';
import { db, auth } from '../firebase';
import { collection, query, where, getDocs, addDoc, serverTimestamp, onSnapshot, doc, deleteDoc, setDoc } from 'firebase/firestore';

const FriendsScreen = ({ language, translations, highlightEmail = false }) => {
    const t = translations[language]?.friends || {};
    const [friendEmail, setFriendEmail] = useState('');

    const [isLoading, setIsLoading] = useState(false);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [friends, setFriends] = useState([]);
    const [selectedFriends, setSelectedFriends] = useState({});
    const [groupName, setGroupName] = useState('');

    const [groups, setGroups] = useState([]);
    const [editingGroup, setEditingGroup] = useState(null);
    const [editGroupMembers, setEditGroupMembers] = useState({});
    const [editGroupName, setEditGroupName] = useState('');
    const emailRef = React.useRef(null);

    React.useEffect(() => {
        if (highlightEmail && emailRef.current) {
            emailRef.current.focus();
            emailRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [highlightEmail]);

    React.useEffect(() => {
        if (!auth.currentUser) return;

        const requestsRef = collection(db, 'users', auth.currentUser.uid, 'friendRequests');
        const q = query(requestsRef, where('status', '==', 'pending'));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const requests = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setPendingRequests(requests);
        });

        return () => unsubscribe();
    }, []);

    React.useEffect(() => {
        if (!auth.currentUser) return;
        const friendsRef = collection(db, 'users', auth.currentUser.uid, 'friends');
        const unsubscribe = onSnapshot(friendsRef, (snapshot) => {
            const fList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setFriends(fList);
        });
        return () => unsubscribe();
    }, []);

    React.useEffect(() => {
        if (!auth.currentUser) return;
        const colRef = collection(db, 'users', auth.currentUser.uid, 'groups');
        const unsubscribe = onSnapshot(colRef, (snapshot) => {
            setGroups(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });
        return () => unsubscribe();
    }, []);

    const handleEditGroupClick = (group) => {
        setEditingGroup(group.id);
        setEditGroupName(group.name);
        const memberMap = {};
        group.members.forEach(mId => { memberMap[mId] = true; });
        setEditGroupMembers(memberMap);
    };

    const handleUpdateGroup = async () => {
        if (!editingGroup) return;
        const selectedIds = Object.keys(editGroupMembers).filter(id => editGroupMembers[id]);
        if (selectedIds.length === 0 || !editGroupName.trim()) {
            alert("Lütfen en az 1 kişi seçin ve grup adını girin.");
            return;
        }
        setIsLoading(true);
        try {
            await setDoc(doc(db, 'users', auth.currentUser.uid, 'groups', editingGroup), {
                name: editGroupName.trim(),
                members: selectedIds
            }, { merge: true });
            alert("Grup güncellendi!");
            setEditingGroup(null);
            setEditGroupMembers({});
            setEditGroupName('');
        } catch (e) {
            console.error(e);
            alert("Hata oluştu.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeleteGroup = async (groupId) => {
        if (!window.confirm("Bu grubu silmek istediğinden emin misin?")) return;
        try {
            await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'groups', groupId));
        } catch (e) { console.error(e); }
    };

    const handleCreateGroup = async () => {
        const selectedIds = Object.keys(selectedFriends).filter(id => selectedFriends[id]);
        if (selectedIds.length === 0 || !groupName.trim()) {
            alert("Lütfen en az 1 kişi seçin ve grup adını girin.");
            return;
        }
        setIsLoading(true);
        try {
            await addDoc(collection(db, 'users', auth.currentUser.uid, 'groups'), {
                name: groupName.trim(),
                members: selectedIds,
                createdAt: serverTimestamp()
            });
            alert("Grup başarıyla oluşturuldu!");
            setGroupName('');
            setSelectedFriends({});
        } catch (error) {
            console.error("Error creating group:", error);
            alert("Grup oluşturulurken hata meydan geldi.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleAccept = async (request) => {
        try {
            // Add to current user's friends
            await setDoc(doc(db, 'users', auth.currentUser.uid, 'friends', request.fromUserId), {
                userId: request.fromUserId,
                email: request.fromEmail,
                name: request.fromName,
                addedAt: serverTimestamp()
            });

            // Add to other user's friends
            await setDoc(doc(db, 'users', request.fromUserId, 'friends', auth.currentUser.uid), {
                userId: auth.currentUser.uid,
                email: auth.currentUser.email,
                name: auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
                addedAt: serverTimestamp()
            });

            // Delete the request
            await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'friendRequests', request.id));
        } catch (error) {
            console.error("Error accepting request:", error);
            alert("İstek kabul edilirken hata oluştu.");
        }
    };

    const handleReject = async (requestId) => {
        try {
            await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'friendRequests', requestId));
        } catch (error) {
            console.error("Error rejecting request:", error);
        }
    };

    const handleAddFriend = async () => {
        if (!friendEmail.trim() || !auth.currentUser) return;
        setIsLoading(true);

        try {
            // Find user by email
            const usersRef = collection(db, 'users');
            const q = query(usersRef, where('email', '==', friendEmail.trim().toLowerCase()));
            const querySnapshot = await getDocs(q);

            if (querySnapshot.empty) {
                alert("Bu e-posta adresiyle kayıtlı bir kullanıcı bulunamadı.");
                setIsLoading(false);
                return;
            }

            const targetUserDoc = querySnapshot.docs[0];
            const targetUserId = targetUserDoc.id;

            if (targetUserId === auth.currentUser.uid) {
                alert("Kendinize arkadaşlık isteği gönderemezsiniz.");
                setIsLoading(false);
                return;
            }

            // check if request already sent could be done here, but skipping for simplicity

            await addDoc(collection(db, 'users', targetUserId, 'friendRequests'), {
                fromUserId: auth.currentUser.uid,
                fromEmail: auth.currentUser.email,
                fromName: auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
                status: 'pending',
                createdAt: serverTimestamp()
            });

            alert(`${friendEmail} kullanıcısına arkadaşlık isteği gönderildi!`);
            setFriendEmail('');
        } catch (error) {
            console.error("Error sending friend request: ", error);
            alert("İstek gönderilirken bir hata oluştu.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="bg-background-light dark:bg-background-dark font-display text-slate-900 dark:text-slate-100 h-full relative flex w-full flex-col overflow-x-hidden">
            <header className="sticky top-0 z-50 bg-white/70 dark:bg-[#192111]/70 backdrop-blur-md border border-white/30 dark:border-primary/10 flex items-center p-4 justify-between min-h-[64px]">
                <div style={{ width: 40 }} className="flex size-10 items-center justify-center"></div>
                <h1 className="text-lg font-bold leading-tight tracking-tight flex-1 text-center capitalize">{t.title || "Arkadaşlar"}</h1>
                <div style={{ width: 40 }} className="flex w-10"></div>
            </header>

            <main className="stitch-main" style={{ paddingBottom: '120px' }}>
                <div
                    ref={emailRef}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        background: '#fff',
                        borderRadius: '9999px',
                        padding: '8px 12px 8px 16px',
                        margin: '8px 0 24px 0',
                        border: highlightEmail ? '2px solid #80e619' : '1px solid #e2e8f0',
                        boxShadow: highlightEmail ? '0 0 15px rgba(128, 230, 25, 0.4)' : '0 4px 6px -1px rgba(0,0,0,0.05)',
                        transition: 'all 0.3s ease'
                    }}
                >
                    <MailPlus size={20} color={highlightEmail ? "#80e619" : "#94a3b8"} style={{ marginRight: '12px' }} />
                    <input
                        type="email"
                        placeholder={t.searchByEmail || "E-posta ile ekle..."}
                        value={friendEmail}
                        onChange={(e) => setFriendEmail(e.target.value)}
                        style={{ border: 'none', background: 'transparent', outline: 'none', flex: 1, fontSize: '0.95rem', color: '#0f172a' }}
                    />
                    <button onClick={handleAddFriend} disabled={isLoading} style={{ background: isLoading ? '#ccc' : '#80e619', color: '#0f172a', border: 'none', padding: '8px 16px', borderRadius: '9999px', fontWeight: '700', fontSize: '0.85rem', cursor: isLoading ? 'not-allowed' : 'pointer', marginLeft: '8px', boxShadow: '0 4px 10px rgba(128, 230, 25, 0.3)' }}>
                        {isLoading ? 'Gönderiliyor...' : 'Ekle'}
                    </button>
                </div>


                <h3 className="stitch-qs-header" style={{ padding: 0, marginBottom: '16px' }}>{t.pending || "Bekleyen İstekler"}</h3>
                {pendingRequests.length === 0 ? (
                    <p style={{ textAlign: 'center', color: '#64748b', fontSize: '0.9rem', marginBottom: '32px' }}>Henüz bir arkadaşlık isteği yok.</p>
                ) : (
                    pendingRequests.map(req => (
                        <div key={req.id} style={{ background: '#fff', borderRadius: '24px', padding: '16px', marginBottom: '12px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ width: '48px', height: '48px', background: '#f1f5f9', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontWeight: 'bold' }}>
                                {req.fromName.charAt(0).toUpperCase()}
                            </div>
                            <div style={{ flex: 1 }}>
                                <strong style={{ display: 'block', fontSize: '0.95rem', color: '#0f172a' }}>{req.fromName}</strong>
                                <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{req.fromEmail}</span>
                            </div>
                            <button onClick={() => handleReject(req.id)} style={{ background: '#f1f5f9', color: '#64748b', border: 'none', padding: '10px 14px', borderRadius: '9999px', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer' }}>Reddet</button>
                            <button onClick={() => handleAccept(req)} style={{ background: '#80e619', color: '#0f172a', border: 'none', padding: '10px 14px', borderRadius: '9999px', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', boxShadow: '0 4px 10px rgba(128, 230, 25, 0.3)' }}>Kabul Et</button>
                        </div>
                    ))
                )}


                <h3 className="stitch-qs-header" style={{ padding: 0, marginBottom: '16px', marginTop: '32px' }}>{t.friendsList || "Arkadaşlarım"}</h3>
                {friends.length === 0 ? (
                    <p style={{ textAlign: 'center', color: '#64748b', fontSize: '0.9rem', marginBottom: '32px' }}>Henüz ekli arkadaşın yok.</p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '32px' }}>
                        {friends.map(f => (
                            <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: '16px', background: '#fff', padding: '16px', borderRadius: '20px', border: '1px solid #e2e8f0', cursor: 'pointer' }} onClick={() => setSelectedFriends(prev => ({ ...prev, [f.id]: !prev[f.id] }))}>
                                <input type="checkbox" checked={!!selectedFriends[f.id]} readOnly style={{ width: '20px', height: '20px', accentColor: '#80e619' }} />
                                <div style={{ width: '40px', height: '40px', background: '#f1f5f9', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontWeight: 'bold' }}>
                                    {f.name.charAt(0).toUpperCase()}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <strong style={{ display: 'block', fontSize: '0.95rem', color: '#0f172a' }}>{f.name}</strong>
                                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{f.email}</span>
                                </div>
                            </div>
                        ))}
                        {Object.values(selectedFriends).some(v => v) && (
                            <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '24px', border: '1px border #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '16px' }}>
                                <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>Yeni Grup Oluştur</strong>
                                <input
                                    type="text"
                                    placeholder="Grup Adı (Örn: Stil Ekibim)"
                                    value={groupName}
                                    onChange={e => setGroupName(e.target.value)}
                                    style={{ padding: '12px 16px', borderRadius: '12px', border: '1px solid #cbd5e1', outline: 'none', width: '100%', fontSize: '0.9rem' }}
                                />
                                <button disabled={isLoading} onClick={handleCreateGroup} style={{ background: '#80e619', color: '#0f172a', border: 'none', padding: '12px', borderRadius: '9999px', fontWeight: '700', cursor: 'pointer', boxShadow: '0 4px 10px rgba(128,230,25,0.3)' }}>
                                    {isLoading ? 'Oluşturuluyor...' : 'Grubu Kaydet'}
                                </button>
                            </div>
                        )}
                    </div>
                )}


                <h3 className="stitch-qs-header" style={{ padding: 0, marginBottom: '16px', marginTop: '32px' }}>Gruplarım</h3>
                {groups.length === 0 ? (
                    <p style={{ textAlign: 'center', color: '#64748b', fontSize: '0.9rem', marginBottom: '32px' }}>Henüz aktif bir grubun yok.</p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {groups.map(g => (
                            <div key={g.id} style={{ background: '#fff', padding: '16px', borderRadius: '20px', border: editingGroup === g.id ? '2px solid #80e619' : '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>

                                {editingGroup === g.id ? (
                                    <>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                                            <input
                                                type="text"
                                                value={editGroupName}
                                                onChange={e => setEditGroupName(e.target.value)}
                                                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none', flex: 1, marginRight: '12px', fontSize: '0.9rem' }}
                                            />
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <button onClick={handleUpdateGroup} disabled={isLoading} style={{ background: '#80e619', color: '#0f172a', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer' }}><Save size={18} /></button>
                                                <button onClick={() => setEditingGroup(null)} style={{ background: '#f1f5f9', color: '#64748b', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer' }}><X size={18} /></button>
                                            </div>
                                        </div>

                                        <div style={{ maxHeight: '150px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '8px' }}>
                                            {friends.map(f => (
                                                <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '8px', cursor: 'pointer' }} onClick={() => setEditGroupMembers(prev => ({ ...prev, [f.id]: !prev[f.id] }))}>
                                                    <input type="checkbox" checked={!!editGroupMembers[f.id]} readOnly style={{ width: '16px', height: '16px', accentColor: '#80e619' }} />
                                                    <span style={{ fontSize: '0.9rem', color: '#334155' }}>{f.name}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <strong style={{ fontSize: '1rem', color: '#0f172a' }}>{g.name}</strong>
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <button onClick={() => handleEditGroupClick(g)} style={{ background: 'transparent', color: '#94a3b8', border: 'none', cursor: 'pointer' }}><Edit2 size={18} /></button>
                                                <button onClick={() => handleDeleteGroup(g.id)} style={{ background: 'transparent', color: '#ef4444', border: 'none', cursor: 'pointer' }}><Trash2 size={18} /></button>
                                            </div>
                                        </div>
                                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                            {g.members.length} Üye
                                        </div>
                                    </>
                                )}

                            </div>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
};

export default FriendsScreen;
