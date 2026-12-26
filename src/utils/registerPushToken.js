import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export async function registerPushToken(userId) {
  if (!userId) return null;

  try {
    if (Capacitor.isNativePlatform()) {
      let permStatus = await PushNotifications.checkPermissions();

      if (permStatus.receive === 'prompt') {
        permStatus = await PushNotifications.requestPermissions();
      }

      if (permStatus.receive !== 'granted') {
        console.warn('Android notification permission not granted');
        return null;
      }

      await PushNotifications.register();

      return new Promise((resolve) => {
        PushNotifications.addListener('registration', async (token) => {
          try {
            await setDoc(
              doc(db, 'users', userId),
              {
                fcmToken: token.value,
                platform: 'android',
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
            resolve(token.value);
          } catch (err) {
            console.error('Error saving FCM token:', err);
            resolve(null);
          }
        });

        PushNotifications.addListener('registrationError', (err) => {
          console.error('Push registration error:', err);
          resolve(null);
        });

        PushNotifications.addListener('pushNotificationReceived', (notification) => {
          console.log('Push received in foreground:', notification);
        });

        PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
          console.log('Push action performed:', action);
        });
      });
    }

    return null;
  } catch (error) {
    console.error('registerPushToken failed:', error);
    return null;
  }
}
