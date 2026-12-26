import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

// పేజీల ఇంపోర్ట్స్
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

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50 text-gray-900">
        <Routes>
          {/* హోమ్ పేజీ */}
          <Route path="/" element={<Home />} />

          {/* ప్రకటన పోస్ట్ చేసే లేదా ఎడిట్ చేసే పేజీ */}
          <Route path="/post-ad" element={<PostAd />} />
          <Route path="/post-ad/:id" element={<PostAd />} />

          {/* ప్రకటన పూర్తి వివరాలు చూసే పేజీ */}
          <Route path="/ad/:id" element={<AdDetail />} />
          <Route path="/item/:id" element={<AdDetail />} />

          {/* యూజర్ ప్రొఫైల్ / అకౌంట్ పేజీలు */}
          <Route path="/account" element={<Account />} />
          <Route path="/edit-profile" element={<EditProfile />} />

          {/* లాగిన్ / సైన్ అప్ పేజీ */}
          <Route path="/login" element={<Login />} />

          {/* నిబంధనలు మరియు భద్రతా సూచనలు */}
          <Route path="/terms" element={<Terms />} />
          <Route path="/safety-tips" element={<SafetyTips />} />

          {/* చాట్ పేజీలు */}
          <Route path="/chats" element={<ChatList />} />
          <Route path="/chat/:chatId" element={<Chat />} />

          {/* నా ప్రకటనలు (My Ads) */}
          <Route path="/my-ads" element={<MyAds />} />

          {/* పేమెంట్ పేజీలు */}
          <Route path="/payment/:adId" element={<PaymentPage />} />
          <Route path="/payment-success" element={<PaymentSuccess />} />

          {/* ఇతర సపోర్ట్ పేజీలు */}
          <Route path="/wishlist" element={<Home />} />
          <Route path="/settings" element={<Account />} />
          <Route path="/help" element={<Account />} />
          <Route path="/language" element={<Account />} />

          {/* 404 / రీడైరెక్ట్ */}
          <Route path="*" element={<Home />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
