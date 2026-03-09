import React, { useState, useEffect } from 'react';
import { Camera, LayoutList, UserPlus, Heart, BarChart2, User } from 'lucide-react';
import LoginScreen from './components/LoginScreen';
import CaptureScreen from './components/CaptureScreen';
import VotingFeedScreen from './components/VotingFeedScreen';
import FriendsScreen from './components/FriendsScreen';
import WishlistScreen from './components/WishlistScreen';
import ProfileScreen from './components/ProfileScreen';
import { translations } from './translations';
import { auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import './index.css';

function App() {
    const [user, setUser] = useState(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isAuthPending, setIsAuthPending] = useState(true);
    const [currentScreen, setCurrentScreen] = useState('voting');
    const [language, setLanguage] = useState('tr');
    const [highlightFriendsEmail, setHighlightFriendsEmail] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
            if (firebaseUser) {
                setUser(firebaseUser);
                setIsAuthenticated(true);
            } else {
                setUser(null);
                setIsAuthenticated(false);
            }
            setIsAuthPending(false);
        });
        return () => unsubscribe();
    }, []);

    if (isAuthPending) {
        return (
            <div className="mobile-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ color: '#E91E8C', fontWeight: 'bold' }}>Yükleniyor...</div>
            </div>
        );
    }

    const navigateTo = (screen) => {
        if (currentScreen === 'capture' && screen === 'friends') {
            setHighlightFriendsEmail(true);
        } else {
            setHighlightFriendsEmail(false);
        }
        setCurrentScreen(screen);
    };

    if (!isAuthenticated) {
        return (
            <div className="mobile-container">
                <div className="lang-switcher">
                    <button className={`lang-btn ${language === 'tr' ? 'active' : ''}`} onClick={() => setLanguage('tr')}>TR</button>
                    <button className={`lang-btn ${language === 'en' ? 'active' : ''}`} onClick={() => setLanguage('en')}>EN</button>
                </div>
                <LoginScreen
                    language={language}
                    translations={translations}
                />
            </div>
        );
    }

    return (
        <div className="mobile-container">

            {currentScreen === 'capture' && <CaptureScreen onNavigate={navigateTo} language={language} translations={translations} user={user} />}
            {currentScreen === 'voting' && <VotingFeedScreen onNavigate={navigateTo} language={language} translations={translations} user={user} />}
            {currentScreen === 'friends' && <FriendsScreen language={language} translations={translations} highlightEmail={highlightFriendsEmail} user={user} />}
            {currentScreen === 'wishlist' && <WishlistScreen language={language} translations={translations} user={user} />}
            {currentScreen === 'profile' && <ProfileScreen language={language} translations={translations} user={user} />}

            <div className="app-navigation">
                <button onClick={() => navigateTo('voting')} className={currentScreen === 'voting' ? 'active' : ''}>
                    <LayoutList size={20} />
                    <span>{translations[language].nav.feed}</span>
                </button>
                <button onClick={() => navigateTo('friends')} className={currentScreen === 'friends' ? 'active' : ''}>
                    <UserPlus size={20} />
                    <span>{translations[language].nav.addFriend}</span>
                </button>
                <button onClick={() => navigateTo('capture')} className={currentScreen === 'capture' ? 'active' : ''}>
                    <div style={{
                        width: '44px', height: '44px', borderRadius: '50%',
                        background: currentScreen === 'capture' ? '#fff' : 'linear-gradient(135deg, #E91E8C, #FF6BB5)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        marginTop: '-15px', boxShadow: '0 4px 15px rgba(233,30,140,0.3)',
                        color: currentScreen === 'capture' ? '#E91E8C' : '#fff',
                        transition: 'all 0.3s'
                    }}>
                        <Camera size={24} />
                    </div>
                    <span style={{ marginTop: '2px' }}>{translations[language].nav.share}</span>
                </button>
                <button onClick={() => setCurrentScreen('wishlist')} className={currentScreen === 'wishlist' ? 'active' : ''}>
                    <Heart size={20} />
                    <span>{translations[language].nav.wishlist}</span>
                </button>
                <button onClick={() => setCurrentScreen('profile')} className={currentScreen === 'profile' ? 'active' : ''}>
                    <User size={20} />
                    <span>{translations[language].nav.profile}</span>
                </button>
            </div>
        </div>
    );
}

export default App;
