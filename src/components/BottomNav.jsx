import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, MessageSquare, PlusCircle, User, Package } from 'lucide-react';
import { auth, db } from '../utils/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setUnreadCount(0);
        return;
      }

      const chatsRef = collection(db, 'chats');
      const q = query(chatsRef, where('participants', 'array-contains', user.uid));

      const unsubscribeChats = onSnapshot(q, (snapshot) => {
        let totalUnread = 0;
        snapshot.docs.forEach((doc) => {
          const data = doc.data();
          if (data.lastMessageSenderId !== user.uid && data.isRead === false) {
            totalUnread += 1;
          }
        });
        setUnreadCount(totalUnread);
      });

      return () => unsubscribeChats();
    });

    return () => unsubscribeAuth();
  }, []);

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 py-2 px-4 flex justify-around items-center z-50 shadow-2xl max-w-lg mx-auto sm:rounded-t-2xl">
      
      {/* 1. Home */}
      <button 
        onClick={() => navigate('/')} 
        className={`flex flex-col items-center transition-all cursor-pointer ${currentPath === '/' ? 'text-blue-600 font-bold' : 'text-gray-500 hover:text-blue-600'}`}
      >
        <Home size={22} />
        <span className="text-[10px] mt-1 font-semibold">Home</span>
      </button>

      {/* 2. Chats */}
      <button 
        onClick={() => navigate('/chats')} 
        className={`flex flex-col items-center transition-all relative cursor-pointer ${currentPath.startsWith('/chat') ? 'text-blue-600 font-bold' : 'text-gray-500 hover:text-blue-600'}`}
      >
        <div className="relative">
          <MessageSquare size={22} />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-2.5 bg-red-500 text-white text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center border border-white shadow-sm animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </div>
        <span className="text-[10px] mt-1 font-semibold">Chats</span>
      </button>

      {/* 3. Sell (+ Button) */}
      <button 
        onClick={() => navigate('/post-ad')} 
        className="flex flex-col items-center -mt-5 bg-amber-400 hover:bg-amber-500 text-gray-900 p-3 rounded-full shadow-lg border-4 border-white transition-transform active:scale-95 cursor-pointer"
        title="Post Ad"
      >
        <PlusCircle size={26} className="text-gray-900" />
      </button>

      {/* 4. My Ads */}
      <button 
        onClick={() => navigate('/my-ads')} 
        className={`flex flex-col items-center transition-all cursor-pointer ${currentPath === '/my-ads' ? 'text-blue-600 font-bold' : 'text-gray-500 hover:text-blue-600'}`}
      >
        <Package size={22} />
        <span className="text-[10px] mt-1 font-semibold">My Ads</span>
      </button>

      {/* 5. Account */}
      <button 
        onClick={() => navigate('/account')} 
        className={`flex flex-col items-center transition-all cursor-pointer ${currentPath === '/account' ? 'text-blue-600 font-bold' : 'text-gray-500 hover:text-blue-600'}`}
      >
        <User size={22} />
        <span className="text-[10px] mt-1 font-semibold">Account</span>
      </button>

    </div>
  );
};

export default BottomNav;
