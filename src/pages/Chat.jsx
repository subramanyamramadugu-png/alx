import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send, Loader2, Image as ImageIcon, X, Store, AlertCircle } from 'lucide-react';
import { db, auth } from '../utils/firebase';
import {
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  doc,
  updateDoc,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

const Chat = () => {
  const { chatId } = useParams();
  const navigate = useNavigate();

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [chatDetails, setChatDetails] = useState(null);
  const [adInfo, setAdInfo] = useState(null);
  const [adChecked, setAdChecked] = useState(false);
  const [isAdUnavailable, setIsAdUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [selectedImagePreview, setSelectedImagePreview] = useState('');
  const [previewModalImage, setPreviewModalImage] = useState('');

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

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

  useEffect(() => {
    if (!chatId || !currentUser) return;

    const chatDocRef = doc(db, 'chats', chatId);
    let unsubscribeAd = null;

    const unsubscribeChat = onSnapshot(
      chatDocRef,
      async (chatSnap) => {
        if (chatSnap.exists()) {
          const data = chatSnap.data();
          setChatDetails(data);

          const targetAdId = data.adId || data.productId;
          if (targetAdId) {
            if (unsubscribeAd) {
              unsubscribeAd();
            }
            const adDocRef = doc(db, 'ads', targetAdId);
            unsubscribeAd = onSnapshot(
              adDocRef,
              (adSnap) => {
                setAdChecked(true);
                if (!adSnap.exists()) {
                  setAdInfo(null);
                  setIsAdUnavailable(true);
                  setSelectedImagePreview('');
                  return;
                }
                const adData = { id: adSnap.id, ...adSnap.data() };
                setAdInfo(adData);

                const available =
                  adData.status === 'ACTIVE' && adData.paymentStatus === 'PAID';
                setIsAdUnavailable(!available);
                if (!available) {
                  setSelectedImagePreview('');
                }
              },
              (err) => {
                console.error('Error listening to ad status:', err);
                setAdChecked(true);
                setIsAdUnavailable(true);
              }
            );
          } else {
            setAdChecked(true);
            setIsAdUnavailable(true);
          }

          if (data.lastMessageSenderId !== currentUser.uid && data.isRead === false) {
            try {
              await updateDoc(chatDocRef, { isRead: true });
            } catch (err) {
              console.error('Error marking chat as read:', err);
            }
          }
        }
      },
      (err) => {
        console.error('Error listening to chat:', err);
      }
    );

    return () => {
      unsubscribeChat();
      if (unsubscribeAd) unsubscribeAd();
    };
  }, [chatId, currentUser]);

  useEffect(() => {
    if (!chatId) return;

    const messagesRef = collection(db, 'chats', chatId, 'messages');
    const q = query(messagesRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const msgs = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setMessages(msgs);
        setLoading(false);
        scrollToBottom();
      },
      (error) => {
        console.error('Error loading messages:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [chatId]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const formatTime = (ts) => {
    if (!ts) return '';
    try {
      const date = ts.toDate ? ts.toDate() : new Date(ts);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const formatDayLabel = (ts) => {
    if (!ts) return '';
    try {
      const date = ts.toDate ? ts.toDate() : new Date(ts);
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const yesterdayStart = new Date(todayStart);
      yesterdayStart.setDate(todayStart.getDate() - 1);
      const msgStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());

      if (msgStart.getTime() === todayStart.getTime()) return 'Today';
      if (msgStart.getTime() === yesterdayStart.getTime()) return 'Yesterday';
      return date.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return '';
    }
  };

  const compressImageToDataUrl = (file, maxWidth = 800, quality = 0.7) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedDataUrl);
        };
        img.onerror = reject;
        img.src = event.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleImageSelect = async (e) => {
    if (isAdUnavailable) return;
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file.');
      return;
    }

    try {
      const compressed = await compressImageToDataUrl(file);
      setSelectedImagePreview(compressed);
    } catch (err) {
      console.error('Image processing error:', err);
      alert('Could not process image.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (isAdUnavailable) return;
    if ((!newMessage.trim() && !selectedImagePreview) || !currentUser || sending) return;

    const messageText = newMessage.trim();
    const imageToSend = selectedImagePreview;

    setNewMessage('');
    setSelectedImagePreview('');
    setSending(true);

    try {
      const messagesRef = collection(db, 'chats', chatId, 'messages');
      await addDoc(messagesRef, {
        text: messageText,
        imageUrl: imageToSend || '',
        senderId: currentUser.uid,
        senderEmail: currentUser.email || '',
        createdAt: serverTimestamp(),
      });

      const previewLabel = messageText || (imageToSend ? '📷 Photo' : '');

      const chatDocRef = doc(db, 'chats', chatId);
      await updateDoc(chatDocRef, {
        lastMessage: previewLabel,
        lastMessageSenderId: currentUser.uid,
        isRead: false,
        updatedAt: serverTimestamp(),
        lastUpdated: serverTimestamp(),
      });

      if (chatDetails && Array.isArray(chatDetails.participants)) {
        const recipientId = chatDetails.participants.find((id) => id !== currentUser.uid);
        if (recipientId) {
          await fetch('/api/send-notification', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: recipientId,
              title: 'New Chat Message',
              message: `${currentUser.displayName || 'User'}: ${previewLabel}`,
              chatId: chatId,
            }),
          }).catch((err) => console.error('Error triggering notification API:', err));
        }
      }
    } catch (err) {
      console.error('Error sending message:', err);
      alert('Failed to send message: ' + (err.message || 'Please try again.'));
    } finally {
      setSending(false);
    }
  };

  const thumbnailUrl =
    adInfo?.imageUrls?.[0] ||
    adInfo?.imageUrl ||
    adInfo?.image ||
    chatDetails?.adImage ||
    chatDetails?.imageUrl ||
    '';

  const adTitle = adInfo?.title || chatDetails?.adTitle || 'Chat';
  const adPrice = adInfo?.price ?? chatDetails?.adPrice;

  let lastDayLabel = '';

  return (
    <div className="fixed inset-0 bg-[#efeae2] flex flex-col overflow-hidden">
      {/* Top Header with Ad Thumbnail */}
      <div className="bg-white border-b border-stone-200 px-3 py-2 flex items-center gap-2.5 shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
        <button
          type="button"
          onClick={() => navigate('/chats')}
          className="p-1.5 text-stone-700 hover:bg-stone-100 rounded-full cursor-pointer transition"
          aria-label="Back"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="w-10 h-10 rounded-full bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center shrink-0">
          {thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt={adTitle}
              onClick={() => setPreviewModalImage(thumbnailUrl)}
              className="w-full h-full object-cover cursor-pointer"
            />
          ) : (
            <Store size={18} className="text-stone-400" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-[15px] font-semibold text-stone-900 truncate leading-tight">
            {adTitle}
          </h1>
          {adChecked && isAdUnavailable ? (
            <p className="text-[11px] text-red-600 font-medium truncate leading-tight mt-0.5">
              This ad is no longer available
            </p>
          ) : (
            adPrice !== undefined &&
            adPrice !== null &&
            adPrice !== '' && (
              <p className="text-xs text-stone-600 font-medium truncate leading-tight mt-0.5">
                ₹{Number(adPrice).toLocaleString('en-IN')}
              </p>
            )
          )}
        </div>
      </div>

      {/* Scrollable Messages Area */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2">
        {loading ? (
          <div className="h-full flex items-center justify-center text-stone-500 gap-2 text-xs">
            <Loader2 size={18} className="animate-spin text-stone-700" />
            <span>Loading messages...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-stone-500 text-xs">
            No messages yet.
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = Boolean(currentUser && msg.senderId === currentUser.uid);
            const timeStr = formatTime(msg.createdAt);
            const dayLabel = formatDayLabel(msg.createdAt);
            const showDayDivider = dayLabel && dayLabel !== lastDayLabel;
            if (dayLabel) {
              lastDayLabel = dayLabel;
            }

            return (
              <React.Fragment key={msg.id}>
                {showDayDivider && (
                  <div className="flex justify-center my-2">
                    <span className="bg-white/90 text-stone-600 text-[11px] font-medium px-3 py-1 rounded-lg shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
                      {dayLabel}
                    </span>
                  </div>
                )}

                <div className={`flex w-full ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[78%] rounded-xl px-3 py-1.5 text-[14px] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
                      isMe
                        ? 'bg-[#d9fdd3] text-stone-900 rounded-tr-none'
                        : 'bg-white text-stone-900 rounded-tl-none'
                    }`}
                  >
                    {msg.imageUrl && (
                      <img
                        src={msg.imageUrl}
                        alt="Shared"
                        onClick={() => setPreviewModalImage(msg.imageUrl)}
                        className="max-h-60 w-auto rounded-lg object-cover mb-1 cursor-pointer"
                      />
                    )}
                    <div className="flex items-end gap-2 flex-wrap">
                      {msg.text && (
                        <p className="text-[14px] text-stone-900 break-words whitespace-pre-wrap leading-[1.35]">
                          {msg.text}
                        </p>
                      )}
                      {timeStr && (
                        <span className="text-[10px] text-stone-500 ml-auto leading-none pb-0.5 select-none">
                          {timeStr}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Selected Image Preview Strip */}
      {selectedImagePreview && !isAdUnavailable && (
        <div className="bg-white border-t border-stone-200 px-3 py-2 flex items-center gap-3 shrink-0">
          <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-stone-200">
            <img
              src={selectedImagePreview}
              alt="Selected"
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => setSelectedImagePreview('')}
              className="absolute top-0.5 right-0.5 bg-stone-800/80 text-white rounded-full p-0.5 cursor-pointer"
              aria-label="Remove image"
            >
              <X size={11} />
            </button>
          </div>
          <span className="text-xs text-stone-600">Photo selected</span>
        </div>
      )}

      {/* Bottom Input Bar or Unavailable Notice */}
      {adChecked && isAdUnavailable ? (
        <div className="bg-white border-t border-stone-200 px-4 py-3 shrink-0 text-center">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-stone-700 bg-stone-100 px-4 py-2 rounded-full">
            <AlertCircle size={16} className="text-red-500 shrink-0" />
            <span>This ad is no longer available</span>
          </div>
        </div>
      ) : (
        <div className="bg-[#f0f2f5] px-2.5 py-2 shrink-0">
          <form onSubmit={handleSendMessage} className="flex items-center gap-2 max-w-4xl mx-auto">
            <div className="flex-1 bg-white rounded-full px-3.5 py-1.5 flex items-center gap-2 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
              <input
                type="text"
                placeholder="Message"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                disabled={sending}
                className="flex-1 bg-transparent text-[14px] text-stone-900 outline-none py-0.5"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                className="text-stone-500 hover:text-stone-800 p-1 rounded-full transition cursor-pointer shrink-0"
                title="Attach Photo"
                aria-label="Attach Photo"
              >
                <ImageIcon size={20} />
              </button>
            </div>

            <button
              type="submit"
              disabled={sending || (!newMessage.trim() && !selectedImagePreview)}
              className="bg-[#008069] hover:bg-[#006d59] disabled:opacity-40 text-white p-2.5 rounded-full transition cursor-pointer flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
              aria-label="Send"
            >
              {sending ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
            </button>
          </form>
        </div>
      )}

      {/* Full Image Viewer Modal */}
      {previewModalImage && (
        <div
          onClick={() => setPreviewModalImage('')}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setPreviewModalImage('')}
            className="absolute top-4 right-4 bg-white/90 text-stone-900 p-2 rounded-full cursor-pointer"
            aria-label="Close"
          >
            <X size={20} />
          </button>
          <img
            src={previewModalImage}
            alt="Full view"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-full rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};

export default Chat;
