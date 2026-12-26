import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, MapPin, Calendar, MessageSquare, Phone, Loader2, User, Edit, Trash2, Tag } from 'lucide-react';
import { db, auth } from '../utils/firebase';
import { doc, getDoc, deleteDoc, addDoc, collection, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

// Leaflet Map Imports
import { MapContainer, TileLayer, Marker, Circle } from 'react-leaflet';
import "leaflet/dist/leaflet.css";
import L from 'leaflet';

// లీఫ్లెట్ మార్కర్ ఐకాన్ ఫిక్స్
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const AdDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [ad, setAd] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(user);
      }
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
          setAd({ id: docSnap.id, ...docSnap.data() });
        } else {
          console.error("ప్రకటన కనుగొనబడలేదు!");
        }
      } catch (err) {
        console.error("యాడ్ వివరాలు పొందడంలో లోపం:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAdDetail();
  }, [id]);

  const handleDeleteAd = async () => {
    if (window.confirm("ఈ ప్రకటనను నిజంగా తొలగించాలనుకుంటున్నారా?")) {
      try {
        await deleteDoc(doc(db, 'ads', id));
        alert("ప్రకటన విజయవంతంగా తొలగించబడింది!");
        navigate('/my-ads');
      } catch (err) {
        console.error("ప్రకటన తొలగించడంలో లోపం:", err);
      }
    }
  };

  const handleEditAd = () => {
    navigate(`/post-ad?edit=${id}`);
  };

  const handleChatWithSeller = async () => {
    if (!currentUser) {
      alert("దయచేసి ముందుగా లాగిన్ అవ్వండి.");
      navigate('/login');
      return;
    }

    if (currentUser.uid === ad.userId) {
      alert("ఇది మీ స్వంత ప్రకటన!");
      return;
    }

    try {
      const chatsRef = collection(db, 'chats');
      const q = query(
        chatsRef,
        where('adId', '==', ad.id),
        where('participants', 'array-contains', currentUser.uid)
      );
      
      const querySnapshot = await getDocs(q);
      let chatId = '';

      if (!querySnapshot.empty) {
        chatId = querySnapshot.docs[0].id;
      } else {
        const newChatRef = await addDoc(chatsRef, {
          adId: ad.id,
          adTitle: ad.title,
          adImage: ad.imageUrl || ad.image || '',
          participants: [currentUser.uid, ad.userId],
          lastMessage: 'చాట్ ప్రారంభించబడింది...',
          lastUpdated: serverTimestamp()
        });
        chatId = newChatRef.id;
      }

      navigate(`/chat/${chatId}`);
    } catch (err) {
      console.error("చాట్ ప్రారంభించడంలో లోపం:", err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-blue-600" />
      </div>
    );
  }

  if (!ad) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <p className="text-gray-600 font-medium mb-3">ప్రకటన కనుగొనబడలేదు లేదా తొలగించబడింది.</p>
        <button 
          onClick={() => navigate('/')}
          className="bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold"
        >
          హోమ్ పేజీకి వెళ్ళండి
        </button>
      </div>
    );
  }

  const isOwner = currentUser && currentUser.uid === ad.userId;
  
  // లొకేషన్ కోఆర్డినేట్స్ (సేవ్ అయి ఉంటే అవి వాడతాము, లేదంటే డిఫాల్ట్ గుడివాడ/ఇండియా కోఆర్డినేట్స్)
  const position = [ad.lat || 16.3101, ad.lng || 80.9897];

  return (
    <div className="min-h-screen bg-gray-50 pb-28 w-full overflow-x-hidden relative">
      
      {/* హెడర్ (థంబ్‌నైట్ మరియు సెల్లర్ పేరుతో) */}
      <div className="bg-white sticky top-0 z-30 px-4 py-3 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-700">
            <ArrowLeft size={22} />
          </button>
          <div className="flex items-center gap-2.5">
            <img 
              src={ad.imageUrl || ad.image || 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?q=80&w=100&auto=format&fit=crop'} 
              alt="Thumbnail" 
              className="w-9 h-9 object-cover rounded-lg border border-gray-200"
            />
            <div>
              <h1 className="text-xs font-bold text-gray-900 truncate max-w-[180px] sm:max-w-xs">{ad.title}</h1>
              <p className="text-[10px] text-gray-500 truncate">సెల్లర్: {ad.userEmail ? ad.userEmail.split('@')[0] : 'ALX User'}</p>
            </div>
          </div>
        </div>

        <button onClick={() => setIsFavorite(!isFavorite)} className="text-gray-600 p-1">
          <Heart size={22} className={isFavorite ? "fill-red-500 text-red-500" : ""} />
        </button>
      </div>

      <div className="max-w-3xl mx-auto space-y-3 mt-2 sm:mt-4">
        
        {/* మెయిన్ ఇమేజ్ */}
        <div className="w-full h-72 sm:h-96 bg-gray-900 flex items-center justify-center overflow-hidden sm:rounded-2xl shadow-sm">
          <img 
            src={ad.imageUrl || ad.image || 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?q=80&w=600&auto=format&fit=crop'} 
            alt={ad.title} 
            className="w-full h-full object-contain"
          />
        </div>

        {/* ప్రైస్ & టైటిల్ కార్డ్ */}
        <div className="bg-white p-4 sm:p-5 sm:rounded-2xl shadow-sm border border-gray-100 space-y-3">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900">₹ {ad.price}</h2>
              <p className="text-sm sm:text-base text-gray-800 font-medium mt-1">{ad.title}</p>
            </div>
            <span className="bg-blue-50 text-blue-700 text-xs font-bold px-2.5 py-1 rounded-lg uppercase">
              {ad.segment || 'General'}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs text-gray-500 pt-3 border-t border-gray-100">
            <div className="flex items-center gap-1.5">
              <MapPin size={16} className="text-blue-600" />
              <span className="font-semibold text-gray-700">{ad.city || ad.location || ad.state || 'లొకేషన్'}</span>
            </div>
            <div className="flex items-center gap-1">
              <Calendar size={16} className="text-gray-400" />
              <span>{ad.date || 'ఈరోజు'}</span>
            </div>
          </div>
        </div>

        {/* వివరణ (Description) */}
        <div className="bg-white p-4 sm:p-5 sm:rounded-2xl shadow-sm border border-gray-100 space-y-2">
          <h3 className="text-sm font-bold text-gray-900">వివరణ (Description)</h3>
          <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line bg-gray-50 p-3.5 rounded-xl border border-gray-100">
            {ad.description || 'ఎలాంటి అదనపు వివరాలు అందించబడలేదు.'}
          </p>
        </div>

        {/* రియల్ లీఫ్లెట్ మ్యాప్ మరియు 3 కి.మీ రేడియస్ సర్కిల్ */}
        <div className="bg-white p-4 sm:p-5 sm:rounded-2xl shadow-sm border border-gray-100 space-y-3">
          <h3 className="text-sm font-bold text-gray-900">ప్రకటనదారు లొకేషన్ (3 కి.మీ రేడియస్ సర్కిల్)</h3>
          
          <div className="w-full h-52 rounded-xl overflow-hidden border border-gray-200 relative z-10">
            <MapContainer 
              center={position} 
              zoom={13} 
              scrollWheelZoom={false} 
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Marker position={position}></Marker>
              {/* 3 కి.మీ రేడియస్ సర్కిల్ (3000 మీటర్లు) */}
              <Circle 
                center={position} 
                radius={3000} 
                pathOptions={{ fillColor: 'blue', color: 'blue', fillOpacity: 0.2 }} 
              />
            </MapContainer>
          </div>
          <p className="text-[11px] text-gray-500 font-medium">
            లొకేషన్: <span className="text-gray-800 font-bold">{ad.city || ad.state}</span> (సుమారు 3 కి.మీ పరిధి ప్రాంతం)
          </p>
        </div>

        {/* సెల్లర్ ప్రొఫైల్ కార్డ్ */}
        <div className="bg-white p-4 sm:p-5 sm:rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3.5">
          <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg shadow-inner">
            <User size={24} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-gray-900">సెల్లర్: {ad.userEmail ? ad.userEmail.split('@')[0] : 'ALX యూజర్'}</h4>
            <p className="text-xs text-gray-500">ALX భారత్ వెరిఫైడ్ మెంబర్</p>
          </div>
        </div>

      </div>

      {/* బాటమ్ ఫిక్డ్ యాక్షన్ బటన్స్ */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-3 z-40 flex gap-3 shadow-2xl max-w-lg mx-auto sm:rounded-t-2xl">
        {isOwner ? (
          <>
            <button 
              onClick={handleEditAd}
              className="flex-1 bg-amber-500 hover:bg-amber-600 text-gray-900 font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm text-sm"
            >
              <Edit size={18} />
              <span>సవరించండి (Edit)</span>
            </button>

            <button 
              onClick={handleDeleteAd}
              className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm border border-red-200 text-sm"
            >
              <Trash2 size={18} />
              <span>తొలగించండి (Delete)</span>
            </button>
          </>
        ) : (
          <>
            <button 
              onClick={handleChatWithSeller}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm text-sm"
            >
              <MessageSquare size={18} />
              <span>చాట్ చేయండి (Chat)</span>
            </button>

            <button 
              onClick={() => alert("ఆఫర్ పంపే ఫీచర్ త్వరలో అందుబాటులోకి వస్తుంది!")}
              className="flex-1 bg-gray-900 hover:bg-black text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm text-sm"
            >
              <Tag size={18} />
              <span>ఆఫర్ చేయండి (Make Offer)</span>
            </button>
          </>
        )}
      </div>

    </div>
  );
};

export default AdDetail;
