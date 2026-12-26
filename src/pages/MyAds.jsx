import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, Loader2, Package, CheckCircle2, AlertCircle, AlertTriangle, Clock, RefreshCw, CreditCard } from 'lucide-react';
import { db, auth } from '../utils/firebase';
import { collection, query, where, onSnapshot, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import BottomNav from '../components/BottomNav';

const MyAds = () => {
  const navigate = useNavigate();
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);

  // Check user authentication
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

  // Fetch user ads (Security: Removed client-side updateDoc calls, calculations are purely for UI display)
  useEffect(() => {
    if (!currentUser) return;

    setLoading(true);
    const adsRef = collection(db, 'ads');
    const q = query(
      adsRef, 
      where('userId', '==', currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const userAds = [];
      const now = new Date();

      snapshot.docs.forEach((docSnap) => {
        const adData = { id: docSnap.id, ...docSnap.data() };

        let currentStatus = (adData.status || 'ACTIVE').toUpperCase();
        const paymentStatus = (adData.paymentStatus || 'UNPAID').toUpperCase();

        // If payment is PAID but status was pending/expired, treat it as active on UI until server updates
        if (paymentStatus === 'PAID' && currentStatus === 'EXPIRED') {
          currentStatus = 'APPROVED';
        }

        adData.isUnpaid = currentStatus === 'PENDING_PAYMENT' || paymentStatus === 'UNPAID' || paymentStatus === 'FAILED';

        if (currentStatus === 'EXPIRED' && paymentStatus !== 'PAID') {
          adData.isLive = false;
          adData.remainingDays = 0;
        } else if (!adData.isUnpaid) {
          let isExpired = false;
          let remaining = 30;

          if (adData.expiresAt) {
            const expiryDate = new Date(adData.expiresAt);
            const diffInMs = expiryDate.getTime() - now.getTime();
            remaining = Math.ceil(diffInMs / (1000 * 60 * 60 * 24));

            if (remaining <= 0) {
              isExpired = true;
            }
          } else {
            const dateRaw = adData.paidAt || adData.createdAt;
            if (dateRaw) {
              const creationDate = dateRaw.toDate ? dateRaw.toDate() : new Date(dateRaw);
              const diffInMs = now.getTime() - creationDate.getTime();
              const diffDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

              if (diffDays >= 30) {
                isExpired = true;
              } else {
                remaining = 30 - diffDays;
              }
            }
          }

          if (isExpired && paymentStatus !== 'PAID') {
            adData.isLive = false;
            adData.remainingDays = 0;
          } else {
            adData.isLive = true;
            adData.remainingDays = Math.max(0, remaining);
          }
        } else {
          adData.isLive = false;
          adData.remainingDays = 0;
        }

        userAds.push(adData);
      });

      setAds(userAds);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching my ads:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser]);

  // Delete Ad Handler
  const handleDeleteAd = async (adId) => {
    if (window.confirm("Are you sure you want to delete this ad?")) {
      try {
        await deleteDoc(doc(db, 'ads', adId));
      } catch (err) {
        console.error("Error deleting ad:", err);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-28 w-full overflow-x-hidden relative">
      
      {/* Header */}
      <div className="bg-white sticky top-0 z-30 px-4 py-3.5 shadow-sm flex items-center gap-3">
        <button onClick={() => navigate('/account')} className="text-gray-700 cursor-pointer">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-base font-bold text-gray-800">My Ads</h1>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 mt-4">
        {loading ? (
          <div className="text-center py-20 flex flex-col items-center gap-2 text-gray-400">
            <Loader2 size={24} className="animate-spin text-blue-600" />
            <span className="text-sm">Loading your ads...</span>
          </div>
        ) : ads.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col items-center gap-3">
            <Package size={40} className="text-gray-300" />
            <p className="text-sm text-gray-600 font-medium">You haven't posted any ads yet.</p>
            <button 
              onClick={() => navigate('/post-ad')}
              className="mt-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-xs font-bold shadow hover:bg-blue-700 transition-all cursor-pointer"
            >
              Post New Ad
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {ads.map((ad) => (
              <div key={ad.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-3.5 flex flex-col justify-between relative">
                
                <div className="flex gap-3 items-start">
                  <img 
                    src={ad.imageUrl || ad.image || 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?q=80&w=300&auto=format&fit=crop'} 
                    alt={ad.title} 
                    className="w-20 h-20 object-cover rounded-lg bg-gray-100 flex-shrink-0"
                  />
                  
                  <div className="flex-1 min-w-0 pr-6">
                    <h4 className="text-sm font-bold text-gray-900 truncate">{ad.title}</h4>
                    <p className="text-sm font-black text-blue-600 mt-0.5">₹{ad.price}</p>
                    
                    {/* Status Badges */}
                    <div className="mt-1.5 flex items-center gap-2">
                      {ad.isUnpaid ? (
                        <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1">
                          <AlertTriangle size={11} /> PAYMENT PENDING
                        </span>
                      ) : ad.isLive ? (
                        <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1">
                          <CheckCircle2 size={11} /> LIVE
                        </span>
                      ) : (
                        <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1">
                          <AlertCircle size={11} /> EXPIRED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Delete Button */}
                  <button 
                    onClick={() => handleDeleteAd(ad.id)}
                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all absolute top-2 right-2 cursor-pointer"
                    title="Delete Ad"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {/* Expiry Notification & Actions */}
                <div className="mt-3 pt-2.5 border-t border-gray-100">
                  {ad.isLive && ad.remainingDays <= 3 && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-800 p-2 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 mb-2">
                      <AlertTriangle size={14} className="text-amber-600 shrink-0" />
                      <span>Warning: Your ad will expire in {ad.remainingDays} days!</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center text-xs">
                    {ad.isUnpaid ? (
                      <>
                        <span className="text-amber-600 font-bold text-[11px]">
                          Payment Pending
                        </span>
                        <button
                          onClick={() => navigate(`/payment?adId=${ad.id}`)}
                          className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm transition cursor-pointer"
                        >
                          <CreditCard size={13} /> Pay Now (₹100)
                        </button>
                      </>
                    ) : ad.isLive ? (
                      <span className="text-gray-400 font-semibold flex items-center gap-1 text-[11px]">
                        <Clock size={13} /> Expires in: {ad.remainingDays} days
                      </span>
                    ) : (
                      <>
                        <span className="text-red-500 font-semibold text-[11px]">
                          Ad Disabled / Expired
                        </span>
                        <button
                          onClick={() => navigate(`/payment?adId=${ad.id}`)}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm transition cursor-pointer"
                        >
                          <RefreshCw size={12} /> Renew (₹100)
                        </button>
                      </>
                    )}
                  </div>
                </div>

              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <BottomNav />

    </div>
  );
};

export default MyAds;
