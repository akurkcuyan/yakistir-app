import React, { useState } from 'react';
import { UserPlus, Phone, MailPlus, BookUser, Users, Check, X, Trash2, Edit2, Save, ChevronDown, ChevronUp } from 'lucide-react';
import { db, auth } from '../firebase';
import {
    collection, query, where, getDocs, addDoc,
    serverTimestamp, onSnapshot, doc, deleteDoc, setDoc
} from 'firebase/firestore';

const APP_INVITE_URL = 'https://yakistir.app';

// ── Küçük yardımcı bileşenler ─────────────────────────────────────

const PinkBtn = ({ children, onClick, disabled, style = {}, outline = false }) => (
    <button
        onClick={onClick}
        disabled={disabled}
        style={{
            background: outline ? 'transparent' : (disabled ? '#f0d4e8' : 'linear-gradient(135deg, #E91E8C, #FF6BB5)'),
            color: outline ? '#E91E8C' : '#fff',
            border: outline ? '1.5px solid rgba(233,30,140,0.3)' : 'none',
            borderRadius: '16px',
            fontWeight: '800',
            fontSize: '0.85rem',
            padding: '12px 24px',
            cursor: disabled ? 'not-allowed' : 'pointer',
            boxShadow: outline || disabled ? 'none' : '0 6px 18px rgba(233,30,140,0.25)',
            transition: 'all 0.2s',
            display: 'flex', alignItems: 'center', gap: '8px',
            whiteSpace: 'nowrap',
            ...style
        }}
    >
        {children}
    </button>
);

const Avatar = ({ name = '?', size = 42 }) => {
    const colors = ['#E91E8C', '#9B59B6', '#FF6BB5', '#C2157A', '#FF8C69'];
    const colorIdx = (name.charCodeAt(0) || 0) % colors.length;
    return (
        <div style={{
            width: size, height: size, borderRadius: '50%', flexShrink: 0,
            background: `linear-gradient(135deg, ${colors[colorIdx]}, ${colors[(colorIdx + 1) % colors.length]})`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: '800', fontSize: size * 0.4, color: '#fff',
            border: '2px solid #fff', boxShadow: '0 4px 10px rgba(0,0,0,0.1)'
        }}>
            {name.charAt(0).toUpperCase()}
        </div>
    );
};

const Section = ({ title, children }) => (
    <div style={{ marginBottom: '28px' }}>
        <h3 style={{ fontSize: '0.75rem', fontWeight: '800', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-light)', marginBottom: '12px', padding: '0 8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '4px', height: '14px', background: '#E91E8C', borderRadius: '4px' }}></span>
            {title}
        </h3>
        {children}
    </div>
);

const Card = ({ children, style = {} }) => (
    <div style={{ background: '#fff', borderRadius: '24px', border: '1px solid rgba(233,30,140,0.08)', boxShadow: '0 4px 20px rgba(233,30,140,0.06)', ...style }}>
        {children}
    </div>
);

const TextInput = ({ placeholder, value, onChange, onKeyDown, type = 'text', inputRef }) => (
    <input
        ref={inputRef}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        style={{
            flex: 1, border: 'none', outline: 'none', background: 'transparent',
            fontSize: '0.9rem', color: 'var(--text-dark)', caretColor: '#E91E8C'
        }}
    />
);

// ── Ana bileşen ───────────────────────────────────────────────────

const normalizePhone = (p) => p.replace(/[\s\-().]/g, '').replace(/^0/, '+90');

const FriendsScreen = ({ language, translations, highlightEmail = false }) => {
    const t = translations[language]?.friends || {};

    // State
    const [friendEmail, setFriendEmail] = useState('');
    const [friendPhone, setFriendPhone] = useState('');
    const [addTab, setAddTab] = useState('email');
    const [isLoading, setIsLoading] = useState(false);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [friends, setFriends] = useState([]);
    const [groups, setGroups] = useState([]);
    const [groupName, setGroupName] = useState('');
    const [selectedFriends, setSelectedFriends] = useState({});
    const [editingGroup, setEditingGroup] = useState(null);
    const [editGroupName, setEditGroupName] = useState('');
    const [editGroupMembers, setEditGroupMembers] = useState({});
    const [inviteModal, setInviteModal] = useState(null);
    const [showCreateGroup, setShowCreateGroup] = useState(false);
    const [contactsSupported] = useState(() => 'contacts' in navigator && 'ContactsManager' in window);
    const emailRef = React.useRef(null);

    // ── Listeners ──────────────────────────────────────────────────
    React.useEffect(() => {
        if (highlightEmail && emailRef.current) {
            emailRef.current.focus();
            setAddTab('email');
        }
    }, [highlightEmail]);

    React.useEffect(() => {
        if (!auth.currentUser) return;
        const q = query(collection(db, 'users', auth.currentUser.uid, 'friendRequests'), where('status', '==', 'pending'));
        const unsub = onSnapshot(q, snap => setPendingRequests(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
        return unsub;
    }, []);

    React.useEffect(() => {
        if (!auth.currentUser) return;
        const unsub = onSnapshot(collection(db, 'users', auth.currentUser.uid, 'friends'), snap =>
            setFriends(snap.docs.map(d => ({ id: d.id, ...d.data() })))
        );
        return unsub;
    }, []);

    React.useEffect(() => {
        if (!auth.currentUser) return;
        const unsub = onSnapshot(collection(db, 'users', auth.currentUser.uid, 'groups'), snap =>
            setGroups(snap.docs.map(d => ({ id: d.id, ...d.data() })))
        );
        return unsub;
    }, []);

    // ── Handlers ───────────────────────────────────────────────────
    const sendFriendRequest = async (targetUserId, targetEmail = '') => {
        await addDoc(collection(db, 'users', targetUserId, 'friendRequests'), {
            fromUserId: auth.currentUser.uid,
            fromEmail: auth.currentUser.email,
            fromName: auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
            status: 'pending',
            sentAt: serverTimestamp()
        });
        alert('Arkadaşlık isteği gönderildi! 🎉');
    };

    const handleAddFriend = async () => {
        const input = friendEmail.trim();
        if (!input || !auth.currentUser) return;
        setIsLoading(true);
        try {
            let snap;
            if (input.startsWith('@')) {
                // Search by username
                const username = input.substring(1).toLowerCase();
                snap = await getDocs(query(collection(db, 'users'), where('username', '==', username)));
            } else {
                // Search by email
                snap = await getDocs(query(collection(db, 'users'), where('email', '==', input.toLowerCase())));
            }

            if (snap.empty) {
                alert(input.startsWith('@') ? 'Bu kullanıcı adına sahip birini bulamadık.' : 'Bu e-posta ile kayıtlı kullanıcı bulunamadı.');
                return;
            }
            const target = snap.docs[0];
            if (target.id === auth.currentUser.uid) { alert('Kendinize istek gönderemezsiniz.'); return; }
            await sendFriendRequest(target.id, target.data().email);
            setFriendEmail('');
        } catch (e) {
            console.error(e);
            alert('Bir hata oluştu.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleAddFriendByPhone = async () => {
        if (!friendPhone.trim() || !auth.currentUser) return;
        setIsLoading(true);
        const normalized = normalizePhone(friendPhone.trim());
        try {
            const snap = await getDocs(query(collection(db, 'users'), where('phone', '==', normalized)));
            if (snap.empty) { setInviteModal({ phone: normalized, name: '' }); return; }
            const target = snap.docs[0];
            if (target.id === auth.currentUser.uid) { alert('Kendinize istek gönderemezsiniz.'); return; }
            await sendFriendRequest(target.id);
            setFriendPhone('');
        } catch (e) { console.error(e); alert('Bir hata oluştu.'); }
        finally { setIsLoading(false); }
    };

    const handlePickContact = async () => {
        if (!contactsSupported) return;
        try {
            const contacts = await navigator.contacts.select(['name', 'tel', 'email'], { multiple: false });
            if (!contacts.length) return;
            const contact = contacts[0];
            const phone = contact.tel?.[0] ? normalizePhone(contact.tel[0]) : null;
            const email = contact.email?.[0] || null;

            if (phone) {
                const snap = await getDocs(query(collection(db, 'users'), where('phone', '==', phone)));
                if (!snap.empty) { await sendFriendRequest(snap.docs[0].id); return; }
            }
            if (email) {
                const snap = await getDocs(query(collection(db, 'users'), where('email', '==', email.toLowerCase())));
                if (!snap.empty) { await sendFriendRequest(snap.docs[0].id); return; }
            }
            setInviteModal({ phone: phone || '', name: contact.name?.[0] || '' });
        } catch (e) { console.error(e); }
    };

    const handleAccept = async (req) => {
        try {
            await setDoc(doc(db, 'users', auth.currentUser.uid, 'friends', req.fromUserId), { userId: req.fromUserId, email: req.fromEmail, name: req.fromName, addedAt: serverTimestamp() });
            await setDoc(doc(db, 'users', req.fromUserId, 'friends', auth.currentUser.uid), { userId: auth.currentUser.uid, email: auth.currentUser.email, name: auth.currentUser.displayName || auth.currentUser.email.split('@')[0], addedAt: serverTimestamp() });
            await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'friendRequests', req.id));
        } catch (e) { console.error(e); alert('Hata oluştu.'); }
    };

    const handleReject = async (reqId) => { await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'friendRequests', reqId)); };

    const handleCreateGroup = async () => {
        const ids = Object.keys(selectedFriends).filter(id => selectedFriends[id]);
        if (!groupName.trim() || ids.length === 0) { alert('Grup adı ve en az 1 kişi seçin.'); return; }
        setIsLoading(true);
        try {
            await addDoc(collection(db, 'users', auth.currentUser.uid, 'groups'), { name: groupName.trim(), members: ids, createdAt: serverTimestamp() });
            setGroupName(''); setSelectedFriends({}); setShowCreateGroup(false);
            alert('Grup oluşturuldu! 🎉');
        } catch (e) { alert('Hata oluştu.'); }
        finally { setIsLoading(false); }
    };

    const handleUpdateGroup = async () => {
        if (!editingGroup) return;
        const ids = Object.keys(editGroupMembers).filter(id => editGroupMembers[id]);
        if (!editGroupName.trim() || ids.length === 0) { alert('Grup adı ve en az 1 kişi seçin.'); return; }
        setIsLoading(true);
        try {
            await setDoc(doc(db, 'users', auth.currentUser.uid, 'groups', editingGroup), { name: editGroupName.trim(), members: ids }, { merge: true });
            setEditingGroup(null);
        } catch (e) { alert('Hata oluştu.'); }
        finally { setIsLoading(false); }
    };

    const handleDeleteGroup = async (gid) => { if (!window.confirm('Bu grubu silmek istediğine emin misin?')) return; await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'groups', gid)); };

    // ── Render ─────────────────────────────────────────────────────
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
                    {translations[language]?.nav?.addFriend || "Arkadaşlar"}
                </h1>
            </header>

            {/* Scrollable body */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 100px' }}>

                {/* ── Arkadaş Ekle ─────────────────────────────── */}
                <Section title="Arkadaş Ekle">
                    <Card>
                        {/* Tab switcher */}
                        <div style={{ display: 'flex', padding: '6px', borderBottom: '1px solid rgba(233,30,140,0.06)' }}>
                            {[{ key: 'email', icon: <MailPlus size={15} />, label: 'E-posta' }, { key: 'phone', icon: <Phone size={15} />, label: 'Telefon' }].map(tab => (
                                <button key={tab.key} onClick={() => setAddTab(tab.key)} style={{
                                    flex: 1, padding: '8px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontWeight: '700', fontSize: '0.82rem',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px',
                                    background: addTab === tab.key ? 'linear-gradient(135deg,#E91E8C,#FF6BB5)' : 'transparent',
                                    color: addTab === tab.key ? '#fff' : 'var(--text-light)',
                                    transition: 'all 0.2s'
                                }}>
                                    {tab.icon}{tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Input row */}
                        <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            {addTab === 'email' ? (
                                <>
                                    <MailPlus size={18} color={highlightEmail ? '#E91E8C' : '#C9A8D9'} />
                                    <TextInput
                                        inputRef={emailRef}
                                        type="email"
                                        placeholder="arkadas@email.com"
                                        value={friendEmail}
                                        onChange={e => setFriendEmail(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleAddFriend()}
                                    />
                                    <PinkBtn onClick={handleAddFriend} disabled={isLoading || !friendEmail.trim()}>
                                        {isLoading ? '...' : 'Ekle'}
                                    </PinkBtn>
                                </>
                            ) : (
                                <>
                                    <Phone size={18} color="#C9A8D9" />
                                    <TextInput
                                        type="tel"
                                        placeholder="05XX XXX XX XX"
                                        value={friendPhone}
                                        onChange={e => setFriendPhone(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleAddFriendByPhone()}
                                    />
                                    <PinkBtn onClick={handleAddFriendByPhone} disabled={isLoading || !friendPhone.trim()}>
                                        {isLoading ? '...' : 'Davet Et'}
                                    </PinkBtn>
                                </>
                            )}
                        </div>

                        {/* Rehberden Seç */}
                        {addTab === 'phone' && contactsSupported && (
                            <div style={{ padding: '0 16px 12px' }}>
                                <button onClick={handlePickContact} style={{
                                    width: '100%', padding: '10px', borderRadius: '10px', border: '1.5px dashed rgba(233,30,140,0.3)',
                                    background: 'rgba(233,30,140,0.04)', color: '#E91E8C', fontWeight: '700', fontSize: '0.85rem',
                                    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
                                }}>
                                    <BookUser size={16} /> Rehberden Seç & Davet Et
                                </button>
                            </div>
                        )}
                    </Card>
                </Section>

                {/* ── Bekleyen İstekler ─────────────────────────── */}
                {pendingRequests.length > 0 && (
                    <Section title={`İstekler (${pendingRequests.length})`}>
                        <Card>
                            {pendingRequests.map((req, i) => (
                                <div key={req.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', borderBottom: i < pendingRequests.length - 1 ? '1px solid rgba(233,30,140,0.06)' : 'none' }}>
                                    <Avatar name={req.fromName || req.fromEmail} />
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{ margin: 0, fontWeight: '700', fontSize: '0.875rem', color: 'var(--text-dark)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{req.fromName || req.fromEmail.split('@')[0]}</p>
                                        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-light)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{req.fromEmail}</p>
                                    </div>
                                    <div style={{ display: 'flex', gap: '6px' }}>
                                        <button onClick={() => handleReject(req.id)} style={{ width: '34px', height: '34px', borderRadius: '50%', border: '1.5px solid #f0d4e8', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#C9A8D9' }}>
                                            <X size={16} />
                                        </button>
                                        <button onClick={() => handleAccept(req)} style={{ width: '34px', height: '34px', borderRadius: '50%', border: 'none', background: 'linear-gradient(135deg,#E91E8C,#FF6BB5)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', boxShadow: '0 3px 10px rgba(233,30,140,0.3)' }}>
                                            <Check size={16} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </Card>
                    </Section>
                )}

                {/* ── Arkadaş Listesi ───────────────────────────── */}
                <Section title={`Arkadaşlarım (${friends.length})`}>
                    {friends.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-light)', fontSize: '0.875rem' }}>
                            Henüz arkadaşın yok. Yukarıdan ekleyebilirsin 👆
                        </div>
                    ) : (
                        <Card>
                            {friends.map((f, i) => (
                                <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', borderBottom: i < friends.length - 1 ? '1px solid rgba(233,30,140,0.06)' : 'none' }}>
                                    <Avatar name={f.name || f.email} />
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{ margin: 0, fontWeight: '700', fontSize: '0.875rem', color: 'var(--text-dark)' }}>{f.name || f.email.split('@')[0]}</p>
                                        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-light)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.email}</p>
                                    </div>
                                </div>
                            ))}
                        </Card>
                    )}
                </Section>

                {/* ── Gruplar ───────────────────────────────────── */}
                <Section title="Gruplarım">

                    {/* Yeni Grup Oluştur toggle */}
                    <button
                        onClick={() => setShowCreateGroup(v => !v)}
                        style={{ width: '100%', padding: '12px 16px', borderRadius: '14px', border: '1.5px dashed rgba(233,30,140,0.3)', background: showCreateGroup ? 'rgba(233,30,140,0.06)' : 'transparent', color: '#E91E8C', fontWeight: '700', fontSize: '0.875rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '12px', transition: 'all 0.2s' }}
                    >
                        <Users size={16} />
                        Yeni Grup Oluştur
                        {showCreateGroup ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>

                    {/* Grup oluşturma formu */}
                    {showCreateGroup && (
                        <Card style={{ marginBottom: '12px', padding: '16px' }}>
                            <input
                                type="text"
                                placeholder="Grup adı..."
                                value={groupName}
                                onChange={e => setGroupName(e.target.value)}
                                style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1.5px solid rgba(233,30,140,0.15)', outline: 'none', fontFamily: 'inherit', fontSize: '0.875rem', color: 'var(--text-dark)', marginBottom: '12px', boxSizing: 'border-box', background: 'rgba(233,30,140,0.03)' }}
                            />
                            <p style={{ margin: '0 0 8px', fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-light)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Üye Seç</p>
                            {friends.length === 0 ? (
                                <p style={{ color: 'var(--text-light)', fontSize: '0.82rem', textAlign: 'center', padding: '8px' }}>Önce arkadaş ekle</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                                    {friends.map(f => (
                                        <div key={f.id} onClick={() => setSelectedFriends(p => ({ ...p, [f.id]: !p[f.id] }))} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '10px', cursor: 'pointer', background: selectedFriends[f.id] ? 'rgba(233,30,140,0.08)' : '#faf0f7', border: `1.5px solid ${selectedFriends[f.id] ? 'rgba(233,30,140,0.3)' : 'transparent'}`, transition: 'all 0.15s' }}>
                                            <div style={{ width: '20px', height: '20px', borderRadius: '50%', border: `2px solid ${selectedFriends[f.id] ? '#E91E8C' : '#f0d4e8'}`, background: selectedFriends[f.id] ? '#E91E8C' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
                                                {selectedFriends[f.id] && <Check size={12} color="#fff" />}
                                            </div>
                                            <Avatar name={f.name || f.email} size={28} />
                                            <span style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text-dark)' }}>{f.name || f.email.split('@')[0]}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <PinkBtn
                                onClick={handleCreateGroup}
                                disabled={isLoading || !groupName.trim() || !Object.values(selectedFriends).some(Boolean)}
                                style={{ width: '100%', justifyContent: 'center' }}
                            >
                                {isLoading ? 'Oluşturuluyor...' : 'Grubu Oluştur'}
                            </PinkBtn>
                        </Card>
                    )}

                    {/* Mevcut gruplar */}
                    {groups.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-light)', fontSize: '0.875rem' }}>Henüz grup yok.</div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {groups.map(g => (
                                <Card key={g.id} style={{ padding: '14px 16px' }}>
                                    {editingGroup === g.id ? (
                                        // Düzenleme modu
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            <input type="text" value={editGroupName} onChange={e => setEditGroupName(e.target.value)} style={{ padding: '8px 12px', borderRadius: '10px', border: '1.5px solid rgba(233,30,140,0.2)', outline: 'none', fontFamily: 'inherit', fontSize: '0.875rem' }} />
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                {friends.map(f => (
                                                    <div key={f.id} onClick={() => setEditGroupMembers(p => ({ ...p, [f.id]: !p[f.id] }))} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', borderRadius: '8px', cursor: 'pointer', background: editGroupMembers[f.id] ? 'rgba(233,30,140,0.07)' : 'transparent' }}>
                                                        <div style={{ width: '16px', height: '16px', borderRadius: '4px', border: `2px solid ${editGroupMembers[f.id] ? '#E91E8C' : '#f0d4e8'}`, background: editGroupMembers[f.id] ? '#E91E8C' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                            {editGroupMembers[f.id] && <Check size={10} color="#fff" />}
                                                        </div>
                                                        <span style={{ fontSize: '0.82rem', color: 'var(--text-dark)' }}>{f.name || f.email.split('@')[0]}</span>
                                                    </div>
                                                ))}
                                            </div>
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <PinkBtn onClick={handleUpdateGroup} disabled={isLoading} style={{ flex: 1, justifyContent: 'center' }}>
                                                    <Save size={14} /> Kaydet
                                                </PinkBtn>
                                                <PinkBtn outline onClick={() => setEditingGroup(null)} style={{ flex: 1, justifyContent: 'center' }}>
                                                    <X size={14} /> Vazgeç
                                                </PinkBtn>
                                            </div>
                                        </div>
                                    ) : (
                                        // Normal görünüm
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'linear-gradient(135deg,rgba(233,30,140,0.15),rgba(155,89,182,0.15))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <Users size={18} color="#E91E8C" />
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <p style={{ margin: 0, fontWeight: '700', fontSize: '0.875rem', color: 'var(--text-dark)' }}>{g.name}</p>
                                                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-light)' }}>{g.members?.length || 0} üye</p>
                                            </div>
                                            <button onClick={() => { setEditingGroup(g.id); setEditGroupName(g.name); const m = {}; g.members?.forEach(id => { m[id] = true; }); setEditGroupMembers(m); }} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '6px', color: 'var(--text-light)' }}>
                                                <Edit2 size={16} />
                                            </button>
                                            <button onClick={() => handleDeleteGroup(g.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '6px', color: '#E27A7A' }}>
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    )}
                                </Card>
                            ))}
                        </div>
                    )}
                </Section>
            </div>

            {/* ── Davet Modal ───────────────────────────────────── */}
            {inviteModal && (
                <div style={{ position: 'absolute', inset: 0, background: 'rgba(45,27,71,0.5)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'flex-end', zIndex: 200 }}>
                    <div style={{ width: '100%', background: '#fff', borderRadius: '28px 28px 0 0', padding: '28px 24px 40px' }}>
                        <div style={{ width: '40px', height: '4px', borderRadius: '2px', background: '#f0d4e8', margin: '0 auto 20px' }} />
                        <h3 style={{ margin: '0 0 6px', fontWeight: '800', fontSize: '1.1rem', color: 'var(--text-dark)' }}>Uygulama Bulunamadı</h3>
                        <p style={{ margin: '0 0 20px', color: 'var(--text-light)', fontSize: '0.875rem' }}>
                            {inviteModal.name ? `${inviteModal.name} henüz` : 'Bu kişi henüz'} Yakıştır'da değil. Hemen davet et, aramıza katılsın!
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <a href={`https://wa.me/${inviteModal.phone.replace('+', '')}?text=${encodeURIComponent(`Selam! Sana harika bir uygulama önermek istiyorum. Seninle Yakıştır'da buluşalım, kombinlerimizi oylayalım! Hemen indir: ${APP_INVITE_URL}`)}`}
                                target="_blank" rel="noreferrer"
                                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '14px', borderRadius: '14px', background: '#25D366', color: '#fff', fontWeight: '700', textDecoration: 'none', fontSize: '0.9rem' }}>
                                💬 WhatsApp ile Davet Gönder
                            </a>
                            <a href={`sms:${inviteModal.phone}?body=${encodeURIComponent(`Selam! Seninle Yakıştır'da buluşalım, kombinlerimizi oylayalım! Hemen indir: ${APP_INVITE_URL}`)}`}
                                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '14px', borderRadius: '14px', background: 'linear-gradient(135deg,#E91E8C,#FF6BB5)', color: '#fff', fontWeight: '700', textDecoration: 'none', fontSize: '0.9rem', boxShadow: '0 4px 14px rgba(233,30,140,0.3)' }}>
                                📱 SMS ile Davet Gönder
                            </a>
                            <button onClick={() => setInviteModal(null)} style={{ padding: '14px', borderRadius: '14px', border: '1.5px solid rgba(233,30,140,0.2)', background: 'transparent', color: 'var(--text-light)', fontWeight: '700', fontSize: '0.9rem', cursor: 'pointer' }}>
                                Vazgeç
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FriendsScreen;
