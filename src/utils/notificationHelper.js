import { collection, addDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';
import { Capacitor } from '@capacitor/core';
import { app, db } from './firebase';

export const sendNotification = async (recipientUid, title, desc) => {
  if (!recipientUid) return;
  try {
    await addDoc(collection(db, 'notifications'), {
      userId: recipientUid,
      title,
      desc,
      message: desc,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('Error sending notification:', err);
  }
};

export const registerPushToken = async (userId) => {
  if (!userId) return null;

  try {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return null;
    }

    if (Capacitor.isNativePlatform()) {
      return null;
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return null;
    }

    const messaging = getMessaging(app);

    onMessage(messaging, (payload) => {
      const title = payload.notification?.title || payload.data?.title || 'ALX Bharat';
      const body = payload.notification?.body || payload.data?.body || 'You have a new update';
      if (Notification.permission === 'granted') {
        new Notification(title, {
          body,
          icon: '/favicon.svg',
        });
      }
    });

    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    const token = vapidKey
      ? await getToken(messaging, { vapidKey })
      : await getToken(messaging);

    if (token) {
      await setDoc(
        doc(db, 'users', userId),
        {
          fcmToken: token,
          fcmUpdatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    return token || null;
  } catch (err) {
    console.error('Error registering push token:', err);
    return null;
  }
};
