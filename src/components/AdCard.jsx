import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Flag } from 'lucide-react';
import { db, auth } from '../utils/firebase';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';

const AdCard = ({ ad, onFavoriteToggle, onReportClick }) => {
  const [isFav, setIsFav] = useState(false);

  useEffect(() => {
    const checkFav = async () => {
      const localFavs = JSON.parse(localStorage.getItem('alx_favorites') || '[]');
      if (localFavs.includes(ad?.id)) {
        setIsFav(true);
      } else if (auth.currentUser) {
        try {
          const userRef = doc(db, "users", auth.currentUser.uid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists() && userSnap.data().favorites?.includes(ad?.id)) {
            setIsFav(true);
          }
        } catch (err) {
          console.error("Error checking favorite:", err);
        }
      }
    };
    if (ad?.id) checkFav();
  }, [ad?.id]);

  const handleHeartClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    let localFavs = JSON.parse(localStorage.getItem('alx_favorites') || '[]');
    let updatedFavs = [];

    if (isFav) {
      updatedFavs = localFavs.filter(id => id !== ad?.id);
      setIsFav(false);
    } else {
      updatedFavs = [...localFavs, ad?.id];
      setIsFav(true);
    }

    localStorage.setItem('alx_favorites', JSON.stringify(updatedFavs));

    if (auth.currentUser) {
      try {
        const userRef = doc(db, "users", auth.currentUser.uid);
        await updateDoc(userRef, {
          favorites: isFav ? arrayRemove(ad?.id) : arrayUnion(ad?.id)
        });
      } catch (err) {
        console.error("Firestore favorite update error:", err);
      }
    }

    if (onFavoriteToggle) onFavoriteToggle();
  };

  const handleReport = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onReportClick) {
      onReportClick(ad);
    }
  };

  const getImageUrl = (adData) => {
    if (!adData) return null;

    if (Array.isArray(adData.images) && adData.images.length > 0) {
      const img = adData.images[0];
      if (typeof img === 'string' && img.trim() !== '') return img;
      if (typeof img === 'object' && img?.url) return img.url;
    }

    if (typeof adData.imageUrl === 'string' && adData.imageUrl.trim() !== '') {
      return adData.imageUrl;
    }

    if (typeof adData.image === 'string' && adData.image.trim() !== '') {
      return adData.image;
    }

    return null;
  };

  const imgUrl = getImageUrl(ad);

  return (
    <div className="relative bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col hover:shadow-md transition duration-200 h-full w-[calc(100%+4mm)] -ml-[2mm]">
      
      {/* ఇమేజ్ మరియు క్లికబుల్ లింక్ */}
      <Link to={`/ad/${ad?.id}`} className="block flex-grow">
        <div className="relative w-full h-44 bg-gray-100 overflow-hidden flex items-center justify-center">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={ad?.title || "Ad Image"}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-gray-400">
              <svg className="w-10 h-10 mb-1 stroke-current" fill="none" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-xs">No Image</span>
            </div>
          )}
        </div>

        <div className="p-3 pb-1">
          <h3 className="text-lg font-bold text-gray-900">
            ₹{Number(ad?.price || 0).toLocaleString('en-IN')}
          </h3>
          <p className="text-sm font-semibold text-gray-800 line-clamp-1 mt-0.5">
            {ad?.title || "No Title"}
          </p>
        </div>
      </Link>

      {/* హార్ట్ (Favorite) బటన్ - Link బయట స్థానం */}
      <button
        type="button"
        onClick={handleHeartClick}
        title="Favorite"
        className="absolute top-2 right-2 p-1.5 bg-white/80 backdrop-blur-sm rounded-full text-gray-600 hover:text-red-500 transition shadow-sm z-20 cursor-pointer"
      >
        <Heart size={16} className={isFav ? "fill-red-500 text-red-500" : "text-gray-600"} />
      </button>

      {/* అడుగుభాగం - లొకేషన్ & రిపోర్ట్ బటన్ (Link కి బయట) */}
      <div className="px-3 pb-3 pt-2 border-t border-gray-100 flex items-center justify-between text-xs mt-auto relative z-20">
        <Link to={`/ad/${ad?.id}`} className="flex flex-col gap-0.5 min-w-0 flex-1 truncate">
          <span className="truncate font-medium text-gray-700">
            {ad?.location || ad?.city || ad?.district || "Gudivada"}
          </span>
          <span className="uppercase text-[10px] text-gray-400 font-semibold tracking-wider">
            {ad?.state || "ANDHRA PRADESH"}
          </span>
        </Link>

        {/* Report Button */}
        <button
          type="button"
          onClick={handleReport}
          className="flex items-center gap-1 text-[11px] font-bold text-gray-500 hover:text-red-600 transition ml-2 shrink-0 py-1 px-1.5 rounded hover:bg-red-50 cursor-pointer z-30"
          title="Report this Ad"
        >
          <Flag size={11} />
          <span>Report</span>
        </button>
      </div>

    </div>
  );
};

export default AdCard;
