import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';

// Component Import
import SplashLoader from './components/SplashLoader';

// Pages Imports
import Home from './pages/Home';
import PostAd from './pages/PostAd';
import AdDetail from './pages/AdDetail';
import Account from './pages/Account';
import EditProfile from './pages/EditProfile';
import Login from './pages/Login';
import Chat from './pages/Chat';
import ChatList from './pages/ChatList';
import MyAds from './pages/MyAds';
import PaymentPage from './pages/PaymentPage';
import PaymentSuccess from './pages/PaymentSuccess';
import Terms from './pages/Terms';
import SafetyTips from './pages/SafetyTips';
import Favorites from './pages/Favorites';
import Notifications from './pages/Notifications';
import Settings from './pages/Settings';
import Help from './pages/Help';
import SelectLanguage from './pages/SelectLanguage';
import Admin from './pages/Admin';

// Android Hardware Back Button Handler Component
const NativeBackButtonHandler = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let backListener = null;

    const setupListener = async () => {
      backListener = await CapacitorApp.addListener('backButton', ({ canGoBack }) => {
        if (location.pathname === '/') {
          CapacitorApp.exitApp();
        } else {
          navigate(-1);
        }
      });
    };

    setupListener();

    return () => {
      if (backListener) {
        backListener.remove();
      }
    };
  }, [location.pathname, navigate]);

  return null;
};

const RouteTransitionHandler = ({ children }) => {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    setLoading(true);
    
    const timerDuration = isInitialLoad ? 2500 : 1000;

    const timer = setTimeout(() => {
      setLoading(false);
      if (isInitialLoad) setIsInitialLoad(false);
    }, timerDuration);

    return () => clearTimeout(timer);
  }, [location.pathname]);

  return (
    <>
      {loading && <SplashLoader />}
      {children}
    </>
  );
};

function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <Router>
          <NativeBackButtonHandler />
          <RouteTransitionHandler>
            <div className="min-h-screen bg-gray-50 text-gray-900">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/post-ad" element={<PostAd />} />
                <Route path="/post-ad/:id" element={<PostAd />} />
                <Route path="/ad/:id" element={<AdDetail />} />
                <Route path="/item/:id" element={<AdDetail />} />
                <Route path="/account" element={<Account />} />
                <Route path="/edit-profile" element={<EditProfile />} />
                <Route path="/login" element={<Login />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/safety-tips" element={<SafetyTips />} />
                <Route path="/chats" element={<ChatList />} />
                <Route path="/chat/:chatId" element={<Chat />} />
                <Route path="/my-ads" element={<MyAds />} />
                <Route path="/payment/:adId" element={<PaymentPage />} />
                <Route path="/payment" element={<PaymentPage />} />
                <Route path="/payment-success" element={<PaymentSuccess />} />
                <Route path="/wishlist" element={<Favorites />} />
                <Route path="/favorites" element={<Favorites />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/admin" element={<Admin />} />
                
                <Route path="/settings" element={<Settings />} />
                <Route path="/help" element={<Help />} />
                <Route path="/select-language" element={<SelectLanguage />} />
                <Route path="/language" element={<SelectLanguage />} />

                <Route path="*" element={<Home />} />
              </Routes>
            </div>
          </RouteTransitionHandler>
        </Router>
      </LanguageProvider>
    </AuthProvider>
  );
}

export default App;
