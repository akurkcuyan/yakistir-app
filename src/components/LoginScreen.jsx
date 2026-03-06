import React, { useState } from 'react';
import { Mail, Lock } from 'lucide-react';
import { auth, db } from '../firebase';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    GoogleAuthProvider,
    signInWithPopup,
    sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

const LoginScreen = ({ language, translations }) => {
    const t = translations[language].login;
    const [isSignup, setIsSignup] = useState(false);
    const [useEmailAuth, setUseEmailAuth] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [phone, setPhone] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const saveUserToDB = async (user, extraPhone = '') => {
        try {
            const data = {
                email: user.email,
                displayName: user.displayName || user.email.split('@')[0],
                createdAt: serverTimestamp()
            };
            // Telefon numarasını normalize ederek kaydet (boşluk/tire temizle)
            const cleanPhone = extraPhone.replace(/[\s\-().]/g, '');
            if (cleanPhone) data.phone = cleanPhone;
            await setDoc(doc(db, 'users', user.uid), data, { merge: true });
        } catch (e) {
            console.error("Error saving user to DB:", e);
        }
    };

    const handleEmailAuth = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        setSuccessMsg('');
        try {
            if (isSignup) {
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                await saveUserToDB(userCredential.user, phone);
            } else {
                await signInWithEmailAndPassword(auth, email, password);
            }
        } catch (error) {
            if (error.code === 'auth/email-already-in-use') {
                setErrorMsg(language === 'tr' ? 'Bu e-posta adresi zaten kullanımda.' : 'Email already in use.');
            } else if (error.code === 'auth/weak-password') {
                setErrorMsg(language === 'tr' ? 'Şifre çok zayıf (en az 6 karakter olmalı).' : 'Password is too weak (minimum 6 characters).');
            } else if (error.code === 'auth/invalid-email') {
                setErrorMsg(language === 'tr' ? 'Geçersiz e-posta adresi.' : 'Invalid email format.');
            } else if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
                setErrorMsg(language === 'tr' ? `E-posta veya şifre hatalı. (Hata: ${error.code})` : `Incorrect email or password. (Error: ${error.code})`);
            } else {
                setErrorMsg((language === 'tr' ? 'Bir hata oluştu: ' : 'An error occurred: ') + error.message);
            }
        }
    };

    const handleGoogleAuth = async () => {
        setErrorMsg('');
        setSuccessMsg('');
        try {
            const provider = new GoogleAuthProvider();
            const result = await signInWithPopup(auth, provider);
            await saveUserToDB(result.user);
        } catch (error) {
            setErrorMsg((language === 'tr' ? 'Giriş başarısız: ' : 'Login failed: ') + error.message);
        }
    };

    const handleResetPassword = async () => {
        setErrorMsg('');
        setSuccessMsg('');
        if (!email) {
            setErrorMsg(language === 'tr' ? 'Lütfen önce e-posta adresinizi girin.' : 'Please enter your email address first.');
            return;
        }
        try {
            await sendPasswordResetEmail(auth, email);
            setSuccessMsg(t.resetEmailSent);
        } catch (error) {
            setErrorMsg((language === 'tr' ? 'Şifre sıfırlama hatası: ' : 'Reset error: ') + error.message);
        }
    };

    return (
        <div className="screen-container login-screen">
            <div className="login-content">
                <div className="logo-section">
                    <div className="app-logo">👗</div>
                    <h1 className="app-title">{t.title}</h1>
                    <p className="app-subtitle">{t.subtitle}</p>
                </div>

                {errorMsg && <p style={{ color: 'var(--danger)', fontSize: '0.85rem', textAlign: 'center', marginBottom: '10px' }}>{errorMsg}</p>}
                {successMsg && <p style={{ color: 'var(--success)', fontSize: '0.85rem', textAlign: 'center', marginBottom: '10px' }}>{successMsg}</p>}

                {!useEmailAuth ? (
                    <div className="auth-actions">
                        <button className="btn-social google" onClick={handleGoogleAuth}>
                            <img src="https://www.gstatic.com/images/branding/product/1x/gsa_512dp.png" alt="Google" width="20" />
                            {t.google}
                        </button>

                        <button className="btn-social email" onClick={() => setUseEmailAuth(true)}>
                            <Mail size={20} />
                            {t.email}
                        </button>
                    </div>
                ) : (
                    <form className="auth-actions" onSubmit={handleEmailAuth}>
                        <input
                            type="email"
                            placeholder={t.emailPlaceholder}
                            style={{ padding: '16px', borderRadius: '18px', border: '1px solid #ddd', outline: 'none', fontFamily: 'inherit' }}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                        <input
                            type="password"
                            placeholder={t.passwordPlaceholder}
                            style={{ padding: '16px', borderRadius: '18px', border: '1px solid #ddd', outline: 'none', fontFamily: 'inherit' }}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            minLength="6"
                        />
                        {isSignup && (
                            <input
                                type="tel"
                                placeholder="Telefon numarası (opsiyonel)"
                                style={{ padding: '16px', borderRadius: '18px', border: '1px solid #ddd', outline: 'none', fontFamily: 'inherit' }}
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                            />
                        )}
                        {!isSignup && (
                            <div style={{ textAlign: 'right', marginTop: '-10px', marginBottom: '5px' }}>
                                <span
                                    onClick={handleResetPassword}
                                    style={{ fontSize: '0.8rem', color: '#E91E8C', cursor: 'pointer', fontWeight: 'bold' }}
                                >
                                    {t.forgotPassword}
                                </span>
                            </div>
                        )}
                        <button type="submit" className="btn-social" style={{ background: 'var(--text-dark)', color: 'white', border: 'none' }}>
                            {isSignup ? t.signupBtn : t.loginBtn}
                        </button>
                        <p
                            onClick={() => setIsSignup(!isSignup)}
                            style={{ fontSize: '0.85rem', color: 'var(--text-light)', cursor: 'pointer', margin: '5px 0' }}
                        >
                            {isSignup ? t.toggleToLogin : t.toggleToSignup}
                        </p>
                    </form>
                )}

                <p className="terms-text">{t.terms}</p>
            </div>
        </div>
    );
};

export default LoginScreen;
