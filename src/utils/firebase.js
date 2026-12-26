import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, setPersistence, browserLocalPersistence } from "firebase/auth";
import { getStorage } from "firebase/storage";
import { getFirestore, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyByKaRz8uT8glyxUcVEhbBN1bQQbyJHJ1c",
  authDomain: "alxbharat-web.firebaseapp.com",
  projectId: "alxbharat-web",
  storageBucket: "alxbharat-web.firebasestorage.app",
  messagingSenderId: "664124520488",
  appId: "1:664124520488:web:b8d3904a509fa85ddc9d1d",
};

export const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(console.error);

export const googleProvider = new GoogleAuthProvider();
export const storage = getStorage(app);
export const db = getFirestore(app);
export { signInWithPopup };

let messagingInstance = null;

export const getFirebaseMessaging = async () => {
  if (messagingInstance) return messagingInstance;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    messagingInstance = getMessaging(app);
    return messagingInstance;
  } catch (err) {
    console.warn("Firebase Messaging not supported:", err);
    return null;
  }
};

export const saveUserPushToken = async (userId, token, platform = "web") => {
  if (!userId || !token) return;
  await setDoc(
    doc(db, "users", userId),
    {
      fcmToken: token,
      pushPlatform: platform,
      fcmUpdatedAt: serverTimestamp(),
    },
    { merge: true }
  );
};

export const registerWebPushToken = async (userId) => {
  if (!userId) return null;
  try {
    if (typeof window === "undefined" || !("Notification" in window)) return null;

    const permission = await Notification.requestPermission();
    if (permission !== "granted") return null;

    const messaging = await getFirebaseMessaging();
    if (!messaging) return null;

    let swRegistration;
    if ("serviceWorker" in navigator) {
      swRegistration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    }

    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY || "";
    const token = await getToken(messaging, {
      ...(vapidKey ? { vapidKey } : {}),
      ...(swRegistration ? { serviceWorkerRegistration: swRegistration } : {}),
    });

    if (token) {
      await saveUserPushToken(userId, token, "web");
      return token;
    }
    return null;
  } catch (err) {
    console.warn("Error registering web push token:", err);
    return null;
  }
};

export { onMessage };
