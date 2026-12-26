import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Loader2, Trash2 } from 'lucide-react';
import { auth, db } from '../utils/firebase';
import { collection, query, where, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import BottomNav from '../components/BottomNav';

const ChatList = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(user);
        
        const chatsRef = collection(db, 'chats');
        const q = query(chatsRef, where('participants', 'array-contains', user.uid));

        const unsubscribeChats = onSnapshot(q, (snapshot) => {
          const chatList = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));

          // Unread సంభాషణలను పైన (Top) ఉంచడం
          chatList.sort((a, b) => {
            const isUnreadA = a.lastMessageSenderId !== user.uid && a.isRead === false;
            const isUnreadB = b.lastMessageSenderId !== user.uid && b.isRead === false;
            
            if (isUnreadA && !isUnreadB) return -1;
            if (!isUnreadA && isUnreadB) return 1;
            return (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0);
          });

          setChats(chatList);
          setLoading(false);
        });

        return () => unsubscribeChats();
      } else {
        setLoading(false);
        navigate('/login');
      }
    });

    return () => unsubscribeAuth();
  }, [navigate]);

  // చాట్ తొలగించే ఫంక్షన్
  const handleDeleteChat = async (e, chatId) => {
    e.stopPropagation(); // చాట్ పేజీకి రిడైరెక్ట్ అవ్వకుండా ఆపడం
    if (window.confirm("ఈ చాట్‌ను నిజంగా డిలీట్ చేయాలనుకుంటున్నారా?")) {
      try {
        await deleteDoc(doc(db, 'chats', chatId));
      } catch (err) {
        console.error("చాట్ తొలగించడంలో లోపం:", err);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      {/* హెడర్ */}
      <div className="bg-white px-4 py-3 shadow-sm flex items-center gap-3 sticky top-0 z-20">
        <button onClick={() => navigate('/')} className="text-gray-700">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-base font-bold text-gray-900">నా చాట్లు (Chats)</h1>
      </div>

      <div className="max-w-xl mx-auto p-4 space-y-3">
        {chats.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <MessageSquare size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-sm font-bold text-gray-750">ఎలాంటి చాట్‌లు లేవు</p>
            <p className="text-xs text-gray-400 mt-1">మీరు ప్రొడక్ట్స్ గురించి సెల్లర్స్‌తో మాట్లాడినప్పుడు ఇక్కడ కనిపిస్తాయి.</p>
          </div>
        ) : (
          chats.map((chat) => {
            const isUnread = currentUser && chat.lastMessageSenderId !== currentUser.uid && chat.isRead === false;

            return (
              <div 
                key={chat.id}
                onClick={() => navigate(`/chat/${chat.id}`)}
                className={`p-3.5 rounded-2xl shadow-sm border transition-all flex items-center gap-3 cursor-pointer relative ${
                  isUnread 
                    ? 'bg-blue-50/70 border-blue-200' 
                    : 'bg-white border-gray-100 hover:bg-gray-50'
                }`}
              >
                <div className="relative flex-shrink-0">
                  <img 
                    src={chat.adImage || 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?q=80&w=100&auto=format&fit=crop'} 
                    alt="Ad" 
                    className="w-12 h-12 object-cover rounded-xl border border-gray-200"
                  />
                  {isUnread && (
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-blue-600 rounded-full border-2 border-white"></span>
                  )}
                </div>

                <div className="flex-1 min-w-0 pr-8">
                  <h3 className={`text-xs truncate ${isUnread ? 'font-black text-gray-900' : 'font-semibold text-gray-700'}`}>
                    {chat.adTitle || 'ప్రకటన చాట్'}
                  </h3>
                  <p className={`text-xs truncate mt-0.5 ${isUnread ? 'font-extrabold text-blue-900' : 'font-normal text-gray-500'}`}>
                    {chat.lastMessage || 'చాట్ ప్రారంభించబడింది...'}
                  </p>
                </div>

                {/* చాట్ డిలీట్ బటన్ */}
                <button 
                  onClick={(e) => handleDeleteChat(e, chat.id)}
                  className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all absolute right-2 top-1/2 -translate-y-1/2"
                  title="చాట్ డిలీట్ చేయండి"
                >
                  <Trash2 size={17} />
                </button>
              </div>
            );
          })
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default ChatList;
