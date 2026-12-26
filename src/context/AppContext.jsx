import React, { createContext, useContext, useState, useEffect } from 'react';
import { db, auth } from '../utils/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { registerPushToken } from '../utils/notificationHelper';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Global Auth Listener + Push Token Registration
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user?.uid) {
        registerPushToken(user.uid);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  // Global Notifications Listener (Deduplicated by chatId / adId)
  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs = [];
      const uniqueUnreadKeys = new Set();

      snapshot.forEach((docSnap) => {
        const data = { id: docSnap.id, ...docSnap.data() };
        notifs.push(data);

        if (!data.isRead) {
          const groupKey = data.chatId || data.adId || data.id;
          uniqueUnreadKeys.add(groupKey);
        }
      });

      // కొత్తవి ముందుగా ఉండేలా sort చేయడం
      notifs.sort((a, b) => {
        const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
        const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
        return tB - tA;
      });

      setNotifications(notifs);
      setUnreadCount(uniqueUnreadKeys.size);
    });

    return () => unsubscribe();
  }, [currentUser]);

  return (
    <AppContext.Provider value={{ currentUser, notifications, unreadCount }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
