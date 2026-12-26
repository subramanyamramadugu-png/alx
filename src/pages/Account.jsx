import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  User, 
  Heart, 
  Settings, 
  HelpCircle, 
  Globe, 
  ChevronRight, 
  LogOut, 
  Loader2,
  Phone,
  MapPin,
  ShieldCheck
} from 'lucide-react';
import { auth, db } from '../utils/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import BottomNav from '../components/BottomNav';

const Account = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  // యూజర్ లాగిన్ స్టేటస్ మరియు ఫైర్‌స్టోర్ డేటా తెచ్చుకోవడం
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userDocRef);
          if (userSnap.exists()) {
            setUserData(userSnap.data());
          }
        } catch (err) {
          console.error("యూజర్ వివరాలు పొందడంలో లోపం:", err);
        }
      } else {
        navigate('/login');
      }
      setLoading(false);
    });

    return () => unsubscribeAuth();
  }, [navigate]);

  // లాగౌట్ హ్యాండ్లర్
  const handleLogout = async () => {
    if (window.confirm("మీరు నిజంగా లాగౌట్ అవ్వాలనుకుంటున్నారా?")) {
      try {
        await signOut(auth);
        navigate('/login');
      } catch (err) {
        console.error("లాగౌట్ చేయడంలో లోపం:", err);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-blue-600" />
      </div>
    );
  }

  const displayName = userData?.name || currentUser?.displayName || 'ALX User';
  const displayEmail = currentUser?.email || userData?.email || 'user@alxbharat.com';
  const displayPhone = userData?.phone || currentUser?.phoneNumber || 'నంబర్ జోడించలేదు';
  const userCity = userData?.city;
  const userState = userData?.state;
  const displayLocation = userCity && userState ? `${userCity}, ${userState}` : (userCity || userState || 'లొకేషన్ జోడించలేదు');

  return (
    <div className="min-h-screen bg-gray-50 pb-28 w-full overflow-x-hidden relative">
      
      {/* హెడర్ */}
      <div className="bg-white px-4 py-4 shadow-sm flex items-center justify-between sticky top-0 z-30">
        <h1 className="text-lg font-bold text-gray-900">నా అకౌంట్ (My Account)</h1>
        <button 
          onClick={() => navigate('/edit-profile')} 
          className="text-xs font-bold text-blue-600 hover:underline bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100"
        >
          View & Edit Profile
        </button>
      </div>

      <div className="max-w-2xl mx-auto px-4 mt-4 space-y-4">
        
        {/* యూజర్ ప్రొఫైల్ కార్డ్ */}
        <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-2xl flex-shrink-0 shadow-inner">
              <User size={32} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-gray-900 truncate">{displayName}</h2>
              <p className="text-xs text-gray-500 truncate mt-0.5">{displayEmail}</p>
            </div>
          </div>

          <div className="pt-2 border-t border-gray-100 flex flex-wrap gap-3 text-xs text-gray-600">
            <div className="flex items-center gap-1.5 font-medium">
              <Phone size={14} className="text-gray-400" />
              <span>{displayPhone}</span>
              {userData?.phone && <ShieldCheck size={14} className="text-green-600" />}
            </div>
            <div className="flex items-center gap-1.5 font-medium">
              <MapPin size={14} className="text-gray-400" />
              <span>{displayLocation}</span>
            </div>
          </div>
        </div>

        {/* ఆప్షన్స్ లిస్ట్ */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden divide-y divide-gray-100">
          
          {/* Wishlist */}
          <div 
            onClick={() => navigate('/wishlist')}
            className="flex items-center justify-between p-4 hover:bg-gray-50 cursor-pointer transition-all"
          >
            <div className="flex items-center gap-3">
              <Heart size={22} className="text-gray-700" />
              <div>
                <h3 className="text-sm font-bold text-gray-800">Wishlist</h3>
                <p className="text-[11px] text-gray-400">View your liked items here</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </div>

          {/* Settings Page */}
          <div 
            onClick={() => navigate('/settings')}
            className="flex items-center justify-between p-4 hover:bg-gray-50 cursor-pointer transition-all"
          >
            <div className="flex items-center gap-3">
              <Settings size={22} className="text-gray-700" />
              <div>
                <h3 className="text-sm font-bold text-gray-800">Settings</h3>
                <p className="text-[11px] text-gray-400">Privacy, password & notifications</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </div>

          {/* Help & Support Page */}
          <div 
            onClick={() => navigate('/help')}
            className="flex items-center justify-between p-4 hover:bg-gray-50 cursor-pointer transition-all"
          >
            <div className="flex items-center gap-3">
              <HelpCircle size={22} className="text-gray-700" />
              <div>
                <h3 className="text-sm font-bold text-gray-800">Help & Support</h3>
                <p className="text-[11px] text-gray-400">Help center and legal terms</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </div>

          {/* Select Language Page */}
          <div 
            onClick={() => navigate('/select-language')}
            className="flex items-center justify-between p-4 hover:bg-gray-50 cursor-pointer transition-all"
          >
            <div className="flex items-center gap-3">
              <Globe size={22} className="text-gray-700" />
              <div>
                <h3 className="text-sm font-bold text-gray-800">Select Language / భాష ఎంచుకోండి</h3>
                <p className="text-[11px] text-gray-400">English / తెలుగు / हिंदी</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </div>

        </div>

        {/* లాగౌట్ బటన్ */}
        <div className="pt-2">
          <button 
            onClick={handleLogout}
            className="w-full bg-red-50 hover:bg-red-100 text-red-600 font-bold py-3 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-sm border border-red-100 text-xs"
          >
            <LogOut size={18} />
            <span>లాగౌట్ అవ్వండి (Logout)</span>
          </button>
        </div>

      </div>

      {/* బాటమ్ నావిగేషన్ */}
      <BottomNav />

    </div>
  );
};

export default Account;
