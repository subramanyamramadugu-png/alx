import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Heart, Loader2 } from 'lucide-react';
import { db, auth } from '../utils/firebase';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import AdCard from '../components/AdCard';

const Favorites = () => {
  const navigate = useNavigate();
  const [favoriteAds, setFavoriteAds] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchFavoriteAds = async () => {
    setLoading(true);
    try {
      let favIds = JSON.parse(localStorage.getItem('alx_favorites') || '[]');

      if (auth.currentUser) {
        const userRef = doc(db, "users", auth.currentUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists() && Array.isArray(userSnap.data().favorites)) {
          const userFavs = userSnap.data().favorites;
          favIds = Array.from(new Set([...favIds, ...userFavs]));
        }
      }

      if (favIds.length === 0) {
        setFavoriteAds([]);
        setLoading(false);
        return;
      }

      const adsRef = collection(db, "ads");
      const querySnapshot = await getDocs(adsRef);
      const adsList = [];

      querySnapshot.forEach((docSnap) => {
        if (favIds.includes(docSnap.id)) {
          adsList.push({
            id: docSnap.id,
            ...docSnap.data()
          });
        }
      });

      setFavoriteAds(adsList);
    } catch (error) {
      console.error("Error fetching favorites:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchFavoriteAds();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="bg-white border-b sticky top-0 z-30 p-4 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1 hover:bg-gray-100 rounded-full">
          <ArrowLeft size={24} />
        </button>
        <div className="flex items-center gap-2">
          <Heart size={22} className="text-red-500 fill-red-500" />
          <h1 className="text-lg font-black text-gray-900 uppercase">Favorites & Wishlist</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="animate-spin text-blue-900 mb-2" size={36} />
            <p className="text-xs font-bold text-gray-500">Loading Favorites...</p>
          </div>
        ) : favoriteAds.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-gray-200 p-6 mt-4">
            <Heart size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-base font-bold text-gray-700">ఇప్పటికీ ఏ ఫోటోలు/యాడ్స్‌ని ఫేవరెట్స్‌గా ఎంచుకోలేదు.</p>
            <p className="text-xs text-gray-400 mt-1">యాడ్స్‌పై ఉండే హార్ట్ సింబల్ నొక్కి ఫేవరెట్‌గా సేవ్ చేసుకోండి.</p>
            <button
              onClick={() => navigate('/')}
              className="mt-5 px-6 py-2.5 bg-blue-900 text-white rounded-lg font-bold text-xs hover:bg-blue-950 transition"
            >
              Explore Ads
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {favoriteAds.map((ad) => (
              <AdCard key={ad.id} ad={ad} onFavoriteToggle={fetchFavoriteAds} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Favorites;
