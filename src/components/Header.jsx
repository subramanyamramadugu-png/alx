import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, MapPin, Heart, Bell, X, Loader2 } from 'lucide-react';
import { db, auth } from '../utils/firebase';
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc, writeBatch } from 'firebase/firestore';
import alxLogo from '../assets/alx.jpg';

export const SEGMENTS = [
  { id: 'cars', name: 'Cars', icon: '🚗' },
  { id: 'properties', name: 'Properties', icon: '🏠' },
  { id: 'mobiles', name: 'Mobiles', icon: '📱' },
  { id: 'bikes', name: 'Bikes', icon: '🏍️' },
  { id: 'electronics', name: 'Electronics', icon: '💻' },
  { id: 'furniture', name: 'Furniture', icon: '🪑' },
  { id: 'fashion', name: 'Fashion', icon: '👕' },
  { id: 'jobs', name: 'Jobs', icon: '💼' },
];

const Header = ({
  locationLoading,
  currentLocation,
  openLocationModal,
  searchQuery,
  setSearchQuery,
  favoritesCount = 0,
  selectedSegment,
  setSelectedSegment
}) => {
  const navigate = useNavigate();
  const [showNotificationsPopup, setShowNotificationsPopup] = useState(false);
  const [notificationsList, setNotificationsList] = useState([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const popupRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (popupRef.current && !popupRef.current.contains(event.target)) {
        setShowNotificationsPopup(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!auth.currentUser) return;

    setLoadingNotifs(true);
    const notifRef = collection(db, 'notifications');
    const q = query(
      notifRef,
      where('userId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));
      setNotificationsList(list);
      setLoadingNotifs(false);
    }, (error) => {
      console.error("Error fetching notifications:", error);
      setLoadingNotifs(false);
    });

    return () => unsubscribe();
  }, []);

  const groupedNotifications = useMemo(() => {
    const map = new Map();
    for (const notif of notificationsList) {
      const groupKey = notif.chatId || notif.adId || notif.id;
      if (!map.has(groupKey)) {
        map.set(groupKey, notif);
      }
    }
    return Array.from(map.values());
  }, [notificationsList]);

  const unreadCount = useMemo(() => {
    const uniqueUnreadChats = new Set(
      notificationsList
        .filter(n => !n.isRead)
        .map(n => n.chatId || n.adId || n.id)
    );
    return uniqueUnreadChats.size;
  }, [notificationsList]);

  const handleNotificationClick = async (notif) => {
    try {
      const groupKey = notif.chatId || notif.adId;
      const matchingDocs = groupKey
        ? notificationsList.filter(n => !n.isRead && (n.chatId === notif.chatId || (notif.adId && n.adId === notif.adId)))
        : [notif];

      if (matchingDocs.length > 0) {
        const batch = writeBatch(db);
        matchingDocs.forEach(item => {
          batch.update(doc(db, 'notifications', item.id), { isRead: true });
        });
        await batch.commit();
      } else if (!notif.isRead) {
        await updateDoc(doc(db, 'notifications', notif.id), { isRead: true });
      }
    } catch (err) {
      console.error("Error updating notification status:", err);
    }

    setShowNotificationsPopup(false);
    if (notif.chatId) {
      navigate(`/chat/${notif.chatId}`);
    }
  };

  // హెడర్‌లో "Area, City" ఫార్మాట్‌లో కనిపించేలా టెక్స్ట్ సిద్ధం చేయడం
  const formattedHeaderLocation = useMemo(() => {
    if (!currentLocation) return '';
    if (currentLocation.label && currentLocation.label.trim()) {
      return currentLocation.label.trim();
    }
    const area = (currentLocation.area || '').trim();
    const city = (currentLocation.city || '').trim();
    const state = (currentLocation.state || '').trim();

    if (area && city && area.toLowerCase() !== city.toLowerCase()) {
      return `${area}, ${city}`;
    }
    if (area) return area;
    if (city && state && city.toLowerCase() !== state.toLowerCase()) {
      return `${city}, ${state}`;
    }
    return city || state || '';
  }, [currentLocation]);

  return (
    <div className="bg-white sticky top-0 z-40 px-3 pt-2.5 pb-3 shadow-sm w-full border-b border-gray-200">
      <div className="max-w-6xl mx-auto space-y-2.5">

        {/* Top Row: Logo & Location Button */}
        <div className="flex items-center justify-between w-full">
          <Link to="/" className="flex items-center h-8 w-14 flex-shrink-0">
            <img
              src={alxLogo}
              alt="ALX Bharat"
              className="h-full w-full object-contain object-left"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          </Link>

          <button
            onClick={openLocationModal}
            className="flex items-center gap-1.5 text-gray-800 hover:text-blue-600 transition-all text-left min-w-0 cursor-pointer py-1 px-2.5 rounded-lg border border-gray-100 bg-gray-50 hover:bg-gray-100 shadow-2xs max-w-[72%]"
          >
            <MapPin size={16} className="text-blue-600 flex-shrink-0" />
            <span className="font-semibold text-xs sm:text-sm text-gray-800 truncate">
              {locationLoading ? (
                <span className="text-gray-400 font-normal">Detecting location...</span>
              ) : formattedHeaderLocation ? (
                formattedHeaderLocation
              ) : (
                'Select Location'
              )}
            </span>
            <span className="text-[10px] text-gray-500 font-bold flex-shrink-0 ml-0.5">▼</span>
          </button>
        </div>

        {/* Second Row: Search Bar, Wishlist & Notification Bell with Popup */}
        <div className="flex items-center gap-2.5">
          <div className="flex-1 relative flex items-center">
            <Search size={18} className="absolute left-3 text-gray-500" />
            <input
              type="text"
              placeholder="Search cars, mobiles, properties, bikes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-gray-300 bg-gray-50/70 rounded-lg text-xs sm:text-sm outline-none focus:border-blue-600 focus:bg-white transition-all shadow-2xs"
            />
          </div>

          <button
            onClick={() => navigate('/wishlist')}
            className="relative p-2 text-gray-700 hover:text-red-500 transition flex items-center justify-center cursor-pointer flex-shrink-0"
            title="Favorites"
          >
            <Heart size={22} className={favoritesCount > 0 ? "fill-red-500 text-red-500" : ""} />
            {favoritesCount > 0 && (
              <span className="absolute top-0.5 right-0.5 bg-red-500 text-white text-[9px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                {favoritesCount}
              </span>
            )}
          </button>

          <div className="relative flex-shrink-0" ref={popupRef}>
            <button
              onClick={() => setShowNotificationsPopup(!showNotificationsPopup)}
              className="relative p-2 text-gray-700 hover:text-blue-600 transition flex items-center justify-center cursor-pointer"
              title="Notifications"
            >
              <Bell size={22} />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-blue-600 text-white text-[9px] font-bold rounded-full h-4 w-4 flex items-center justify-center animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>

            {showNotificationsPopup && (
              <div className="absolute right-0 top-11 w-72 sm:w-80 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                  <div className="flex items-center gap-1.5">
                    <Bell size={16} className="text-blue-600" />
                    <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wide">Notifications</h4>
                  </div>
                  <button
                    onClick={() => setShowNotificationsPopup(false)}
                    className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer rounded-full hover:bg-gray-100"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {loadingNotifs ? (
                    <div className="text-center py-6 text-gray-400 flex items-center justify-center gap-2">
                      <Loader2 size={16} className="animate-spin text-blue-600" />
                      <span className="text-xs">Loading notifications...</span>
                    </div>
                  ) : groupedNotifications.length === 0 ? (
                    <div className="text-center py-6 space-y-1">
                      <p className="text-xs font-medium text-gray-500">No notifications yet</p>
                      <p className="text-[10px] text-gray-400">Ad updates & messages will appear here</p>
                    </div>
                  ) : (
                    groupedNotifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => handleNotificationClick(notif)}
                        className={`p-2.5 rounded-lg border transition-all cursor-pointer space-y-1 ${
                          notif.isRead ? 'bg-gray-50 border-gray-100 opacity-75' : 'bg-blue-50/80 border-blue-200 shadow-2xs'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <p className={`text-xs ${notif.isRead ? 'font-semibold text-gray-800' : 'font-bold text-blue-900'}`}>
                            {notif.title}
                          </p>
                          {!notif.isRead && (
                            <span className="w-2 h-2 bg-blue-600 rounded-full flex-shrink-0 mt-1"></span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-600 leading-snug">{notif.message || notif.desc}</p>
                      </div>
                    ))
                  )}
                </div>

                {groupedNotifications.length > 0 && (
                  <button
                    onClick={() => {
                      setShowNotificationsPopup(false);
                      navigate('/notifications');
                    }}
                    className="w-full text-center text-xs font-bold text-blue-600 hover:text-blue-700 pt-1.5 border-t border-gray-100 cursor-pointer"
                  >
                    View All Notifications →
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Third Row: Category Segments Icons */}
        <div className="flex gap-2.5 overflow-x-auto scrollbar-hide pt-1 pb-0.5">
          {SEGMENTS.map((seg) => (
            <button
              key={seg.id}
              onClick={() => setSelectedSegment(prev => prev === seg.id ? '' : seg.id)}
              className="flex flex-col items-center flex-shrink-0 text-center min-w-[62px] cursor-pointer group"
            >
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl mb-1 transition-all border ${
                selectedSegment === seg.id
                  ? 'bg-blue-100 border-2 border-blue-600 shadow-xs'
                  : 'bg-gray-50 border-gray-200 group-hover:bg-gray-100'
              }`}>
                {seg.icon}
              </div>
              <span className={`text-[11px] tracking-tight truncate w-full ${
                selectedSegment === seg.id ? 'text-blue-700 font-bold' : 'text-gray-700 font-medium'
              }`}>
                {seg.name}
              </span>
            </button>
          ))}
        </div>

      </div>
    </div>
  );
};

export default Header;
