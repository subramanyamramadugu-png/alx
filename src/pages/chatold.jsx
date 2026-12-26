import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send, Loader2 } from 'lucide-react';
import { db, auth } from '../utils/firebase';
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, doc, getDoc, updateDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

const Chat = () => {
  const { chatId } = useParams();
  const navigate = useNavigate();
  
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [chatDetails, setChatDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(user);
      } else {
        navigate('/login');
      }
    });
    return () => unsubscribeAuth();
  }, [navigate]);

  // చాట్ ఓపెన్ చేయగానే `isRead: true` అప్‌డేట్ చేయడం
  useEffect(() => {
    if (!chatId || !currentUser) return;

    const chatDocRef = doc(db, 'chats', chatId);

    const markAsRead = async () => {
      try {
        const chatSnap = await getDoc(chatDocRef);
        if (chatSnap.exists()) {
          const data = chatSnap.data();
          setChatDetails(data);

          // సందేశం ఎదుటివాళ్లు పంపితే దానిని Read గా మార్చడం
          if (data.lastMessageSenderId !== currentUser.uid && data.isRead === false) {
            await updateDoc(chatDocRef, { isRead: true });
          }
        }
      } catch (err) {
        console.error("చాట్ స్టేటస్ అప్‌డేట్ చేయడంలో లోపం:", err);
      }
    };

    markAsRead();
  }, [chatId, currentUser]);

  useEffect(() => {
    if (!chatId) return;

    const messagesRef = collection(db, 'chats', chatId, 'messages');
    const q = query(messagesRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setMessages(msgs);
      setLoading(false);
      scrollToBottom();
    }, (error) => {
      console.error("మెసేజ్‌లు లోడ్ అవ్వడంలో లోపం:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [chatId]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !currentUser) return;

    const messageText = newMessage.trim();
    setNewMessage('');

    try {
      // 1. మెసేజ్ సేవ్ చేయడం
      const messagesRef = collection(db, 'chats', chatId, 'messages');
      await addDoc(messagesRef, {
        text: messageText,
        senderId: currentUser.uid,
        senderEmail: currentUser.email,
        createdAt: serverTimestamp()
      });

      // 2. ప్రధాన చాట్ ڈاک్యూమెంట్‌లో lastMessage, SenderID, isRead: false గా అప్‌డేట్ చేయడం
      const chatDocRef = doc(db, 'chats', chatId);
      await updateDoc(chatDocRef, {
        lastMessage: messageText,
        lastMessageSenderId: currentUser.uid,
        isRead: false,
        updatedAt: serverTimestamp()
      });

    } catch (err) {
      console.error("మెసేజ్ పంపడంలో లోపం:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col h-screen overflow-hidden">
      
      {/* చాట్ హెడర్ */}
      <div className="bg-white sticky top-0 z-30 px-4 py-3 shadow-sm flex items-center gap-3 border-b border-gray-100">
        <button onClick={() => navigate('/chats')} className="text-gray-700">
          <ArrowLeft size={22} />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-gray-800 truncate">
            {chatDetails?.adTitle || 'చాట్ రూమ్'}
          </h1>
          <p className="text-[11px] text-green-600 font-medium">ఆన్‌లైన్</p>
        </div>
      </div>

      {/* మెసేజ్‌ల జాబితా */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
        {loading ? (
          <div className="text-center py-20 flex flex-col items-center gap-2 text-gray-400">
            <Loader2 size={24} className="animate-spin text-blue-600" />
            <span className="text-xs">మెసేజ్‌లు లోడ్ అవుతున్నాయి...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-10 text-xs text-gray-400">
            ఇక్కడ ఎలాంటి మెసేజ్‌లు లేవు. మీ సంభాషణను ప్రారంభించండి!
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = currentUser && msg.senderId === currentUser.uid;
            return (
              <div 
                key={msg.id} 
                className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                <div 
                  className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm shadow-sm ${
                    isMe 
                      ? 'bg-blue-600 text-white rounded-br-none' 
                      : 'bg-white text-gray-800 border border-gray-100 rounded-bl-none'
                  }`}
                >
                  <p className="break-words leading-relaxed">{msg.text}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* మెసేజ్ టైప్ చేసే బాటమ్ ఫారం */}
      <div className="bg-white border-t border-gray-200 px-4 py-3">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2 max-w-4xl mx-auto">
          <input
            type="text"
            placeholder="సందేశాన్ని టైప్ చేయండి..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            className="flex-1 bg-gray-100 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white transition-all"
          />
          <button 
            type="submit" 
            className="bg-blue-600 hover:bg-blue-700 text-white p-2.5 rounded-xl transition-all shadow flex items-center justify-center flex-shrink-0"
          >
            <Send size={18} />
          </button>
        </form>
      </div>

    </div>
  );
};

export default Chat;
