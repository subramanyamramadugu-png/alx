import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, MapPin, Calendar, MessageSquare, Loader2, Edit, Trash2, Tag, X } from 'lucide-react';
import { db, auth } from '../utils/firebase';
import {
  doc,
  getDoc,
  deleteDoc,
  addDoc,
  updateDoc,
  setDoc,
  collection,
  serverTimestamp,
  query,
  where,
  getDocs,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

import { MapContainer, TileLayer, Circle } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const AdDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [ad, setAd] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const [favToast, setFavToast] = useState('');

  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [sendingOffer, setSendingOffer] = useState(false);
  const [startingChat, setStartingChat] = useState(false);

  const showToast = (msg) => {
    setFavToast(msg);
    setTimeout(() => {
      setFavToast((prev) => (prev === msg ? '' : prev));
    }, 2200);
  };

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user || null);
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!id) return;

    const fetchAdDetail = async () => {
      try {
        const docRef = doc(db, 'ads', id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = { id: docSnap.id, ...docSnap.data() };
          setAd(data);
          if (data.price) {
            const suggested = Math.max(1, Math.round(Number(data.price) * 0.9));
            setOfferAmount(String(suggested));
          }
        }
      } catch (err) {
        console.error('Error fetching ad detail:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAdDetail();
  }, [id]);

  useEffect(() => {
    const checkFavoriteStatus = async () => {
      if (!currentUser?.uid || !id) {
        setIsFavorite(false);
        return;
      }
      try {
        const userSnap = await getDoc(doc(db, 'users', currentUser.uid));
        if (userSnap.exists()) {
          const favs = userSnap.data()?.favorites || [];
          setIsFavorite(Array.isArray(favs) && favs.includes(id));
        }
      } catch (err) {
        console.error('Error checking favorite status:', err);
      }
    };

    checkFavoriteStatus();
  }, [currentUser?.uid, id]);

  const getSellerId = () => ad?.userId || ad?.uid || ad?.sellerId || '';

  const getSellerDisplayName = () => {
    return ad?.sellerName || 'Seller';
  };

  const handleToggleFavorite = async () => {
    if (!currentUser && !auth.currentUser) {
      alert('Please log in first.');
      navigate('/login');
      return;
    }
    const uid = auth.currentUser?.uid || currentUser?.uid;
    if (!id || favLoading) return;

    setFavLoading(true);
    const nextFav = !isFavorite;
    setIsFavorite(nextFav);

    try {
      const userRef = doc(db, 'users', uid);
      await setDoc(
        userRef,
        {
          favorites: nextFav ? arrayUnion(id) : arrayRemove(id),
        },
        { merge: true }
      );
      showToast(nextFav ? 'Added to Favourites' : 'Removed from Favourites');
    } catch (err) {
      console.error('Error toggling favorite:', err);
      setIsFavorite(!nextFav);
      showToast('Could not update Favourite');
    } finally {
      setFavLoading(false);
    }
  };

  const handleDeleteAd = async () => {
    if (window.confirm('Are you sure you want to delete this ad?')) {
      try {
        await deleteDoc(doc(db, 'ads', id));
        alert('Ad deleted successfully.');
        navigate('/my-ads');
      } catch (err) {
        console.error('Error deleting ad:', err);
      }
    }
  };

  const handleEditAd = () => {
    navigate(`/post-ad/${id}`);
  };

  const getOrCreateChatId = async (initialText = 'Chat started...') => {
    const activeUser = auth.currentUser || currentUser;
    if (!activeUser?.uid) {
      throw new Error('User session not found. Please log in again.');
    }

    const sellerId = getSellerId();
    if (!sellerId) {
      throw new Error('Seller ID is missing on this ad.');
    }

    if (activeUser.uid === sellerId) {
      throw new Error('You cannot chat or send offers on your own ad.');
    }

    const chatsRef = collection(db, 'chats');
    const q = query(
      chatsRef,
      where('adId', '==', ad.id),
      where('participants', 'array-contains', activeUser.uid)
    );

    const querySnapshot = await getDocs(q);
    const existingChat = querySnapshot.docs.find((d) => {
      const parts = d.data()?.participants || [];
      return Array.isArray(parts) && parts.includes(sellerId);
    });

    if (existingChat) {
      return existingChat.id;
    }

    const newChatRef = await addDoc(chatsRef, {
      participants: [activeUser.uid, sellerId],
      adId: ad.id,
      adTitle: ad.title || 'Ad',
      adImage: ad.imageUrl || ad.image || '',
      lastMessage: initialText,
      lastMessageSenderId: activeUser.uid,
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastUpdated: serverTimestamp(),
    });

    return newChatRef.id;
  };

  const handleChatWithSeller = async () => {
    if (!currentUser && !auth.currentUser) {
      alert('Please log in first.');
      navigate('/login');
      return;
    }

    setStartingChat(true);
    try {
      const chatId = await getOrCreateChatId('Chat started...');
      navigate(`/chat/${chatId}`);
    } catch (err) {
      console.error('Error creating chat:', err);
      const msg = err?.code === 'permission-denied'
        ? 'Chat is allowed only for ACTIVE and PAID ads.'
        : (err?.message || 'Unable to open chat.');
      alert(msg);
    } finally {
      setStartingChat(false);
    }
  };

  const handleOpenOfferModal = () => {
    if (!currentUser && !auth.currentUser) {
      alert('Please log in first.');
      navigate('/login');
      return;
    }
    const sellerId = getSellerId();
    const uid = auth.currentUser?.uid || currentUser?.uid;
    if (sellerId && uid === sellerId) {
      alert('You cannot send an offer on your own ad.');
      return;
    }
    setOfferModalOpen(true);
  };

  const handleSendOffer = async (e) => {
    e.preventDefault();
    const numericOffer = Number(offerAmount);
    if (!numericOffer || numericOffer <= 0) {
      alert('Please enter a valid offer amount.');
      return;
    }

    setSendingOffer(true);
    try {
      const activeUser = auth.currentUser || currentUser;
      const offerText = `Offer: ₹${numericOffer.toLocaleString('en-IN')} for "${ad.title || 'Ad'}"`;
      const chatId = await getOrCreateChatId(offerText);

      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        senderId: activeUser.uid,
        senderEmail: activeUser.email || '',
        text: offerText,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'chats', chatId), {
        lastMessage: offerText,
        lastMessageSenderId: activeUser.uid,
        isRead: false,
        updatedAt: serverTimestamp(),
        lastUpdated: serverTimestamp(),
      });

      setOfferModalOpen(false);
      navigate(`/chat/${chatId}`);
    } catch (err) {
      console.error('Error sending offer:', err);
      const msg = err?.code === 'permission-denied'
        ? 'Permission denied: Make sure the ad is ACTIVE & PAID.'
        : (err?.message || 'Failed to send offer. Please try again.');
      alert(msg);
    } finally {
      setSendingOffer(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-white">
        <Loader2 className="animate-spin text-blue-900" size={36} />
        <p className="mt-2 font-bold text-xs text-gray-600">Loading details...</p>
      </div>
    );
  }

  if (!ad) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-white p-4 text-center">
        <p className="text-sm font-bold text-gray-800 mb-2">Ad not found.</p>
        <button
          onClick={() => navigate('/')}
          className="bg-blue-900 text-white px-5 py-2 rounded-lg font-bold text-xs"
        >
          Go to Home
        </button>
      </div>
    );
  }

  const sellerId = getSellerId();
  const activeUid = auth.currentUser?.uid || currentUser?.uid;
  const isOwner = Boolean(activeUid && sellerId && activeUid === sellerId);
  const position = [ad.lat || ad.latitude || 16.441, ad.lng || ad.longitude || 80.9927];

  const mainImg = ad.imageUrl || ad.image || 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?q=80&w=600&auto=format&fit=crop';

  return (
    <div className="min-h-screen bg-gray-50 pb-24 w-full overflow-x-hidden relative">
      {favToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white text-xs font-bold px-4 py-2 rounded-full shadow-lg flex items-center gap-2">
          <Heart size={14} className={isFavorite ? 'fill-red-500 text-red-500' : 'text-gray-300'} />
          <span>{favToast}</span>
        </div>
      )}

      <div className="bg-white sticky top-0 z-30 px-4 py-2.5 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-700">
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-2">
            <img
              src={mainImg}
              alt="Thumbnail"
              className="w-8 h-8 object-cover rounded-md border border-gray-200"
            />
            <div>
              <h1 className="text-xs font-bold text-gray-900 truncate max-w-[170px] sm:max-w-xs">{ad.title}</h1>
              <p className="text-[10px] text-gray-500 truncate">Seller: {getSellerDisplayName()}</p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleFavorite}
          disabled={favLoading}
          aria-label="Toggle Favourite"
          className="text-gray-600 p-1.5 rounded-full hover:bg-gray-100 active:scale-95 transition"
        >
          <Heart size={20} className={isFavorite ? 'fill-red-500 text-red-500' : ''} />
        </button>
      </div>

      <div className="max-w-3xl mx-auto space-y-2.5 mt-2">
        <div className="w-full h-64 sm:h-80 bg-gray-900 flex items-center justify-center overflow-hidden sm:rounded-xl shadow-sm">
          <img
            src={mainImg}
            alt={ad.title}
            className="w-full h-full object-contain"
          />
        </div>

        <div className="bg-white p-3.5 sm:p-4 sm:rounded-xl shadow-sm border border-gray-100 space-y-2">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900">₹ {Number(ad.price).toLocaleString('en-IN')}</h2>
              <p className="text-xs sm:text-sm text-gray-800 font-medium mt-0.5">{ad.title}</p>
            </div>
            <span className="bg-blue-50 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
              {ad.category || 'General'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-gray-500 pt-2 border-t border-gray-100">
            <div className="flex items-center gap-1">
              <MapPin size={14} className="text-blue-600" />
              <span className="font-semibold text-gray-700">{ad.location || ad.city || ad.state || 'Location'}</span>
            </div>
            <div className="flex items-center gap-1">
              <Calendar size={14} className="text-gray-400" />
              <span>Today</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-4 sm:rounded-xl shadow-sm border border-gray-100 space-y-1.5">
          <h3 className="text-xs font-bold text-gray-900">Description</h3>
          <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-line bg-gray-50 p-2.5 rounded-lg border border-gray-100">
            {ad.description || 'No additional details provided.'}
          </p>
        </div>

        <div className="bg-white p-3.5 sm:p-4 sm:rounded-xl shadow-sm border border-gray-100 space-y-2">
          <h3 className="text-xs font-bold text-gray-900">Approximate Location</h3>
          <div className="w-full h-44 rounded-lg overflow-hidden border border-gray-200 relative z-10">
            <MapContainer
              center={position}
              zoom={13}
              scrollWheelZoom={false}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Circle
                center={position}
                radius={400}
                pathOptions={{ fillColor: '#2563eb', color: '#1d4ed8', weight: 1.5, fillOpacity: 0.3 }}
              />
            </MapContainer>
          </div>
          <p className="text-[10px] text-gray-500 font-medium">
            Location: <span className="text-gray-800 font-bold">{ad.location || ad.city || ad.state}</span> (Approximate area)
          </p>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-3 py-2 z-40 flex gap-2.5 shadow-xl max-w-lg mx-auto sm:rounded-t-xl">
        {isOwner ? (
          <>
            <button
              onClick={handleEditAd}
              className="flex-1 bg-amber-500 hover:bg-amber-600 text-gray-900 font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 text-xs transition-all"
            >
              <Edit size={15} />
              <span>Edit</span>
            </button>

            <button
              onClick={handleDeleteAd}
              className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 text-xs border border-red-100 transition-all"
            >
              <Trash2 size={15} />
              <span>Delete</span>
            </button>
          </>
        ) : (
          <>
            <button
              onClick={handleChatWithSeller}
              disabled={startingChat}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 text-xs transition-all shadow-sm disabled:opacity-60"
            >
              {startingChat ? <Loader2 className="animate-spin" size={16} /> : <MessageSquare size={16} />}
              <span>{startingChat ? 'Opening...' : 'Chat'}</span>
            </button>

            <button
              onClick={handleOpenOfferModal}
              className="flex-1 bg-gray-900 hover:bg-black text-white font-bold py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 text-xs transition-all shadow-sm"
            >
              <Tag size={16} />
              <span>Make Offer</span>
            </button>
          </>
        )}
      </div>

      {offerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="text-sm font-black text-gray-900">Make an Offer</h3>
              <button
                type="button"
                onClick={() => setOfferModalOpen(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="text-xs text-gray-600 space-y-1">
              <p className="font-bold text-gray-900 truncate">{ad.title}</p>
              <p>Asking Price: <span className="font-bold text-blue-900">₹ {Number(ad.price).toLocaleString('en-IN')}</span></p>
            </div>

            <form onSubmit={handleSendOffer} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">
                  Your Offer Price (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm font-bold text-gray-900 focus:outline-none focus:border-blue-900"
                  placeholder="Enter your offer"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOfferModalOpen(false)}
                  className="flex-1 py-2.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingOffer}
                  className="flex-1 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {sendingOffer ? <Loader2 className="animate-spin" size={15} /> : null}
                  <span>{sendingOffer ? 'Sending...' : 'Send Offer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdDetail;
