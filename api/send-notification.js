import admin from 'firebase-admin';

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  });
}

const db = admin.firestore();

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId, title, message, chatId } = req.body;

    if (!userId || !message) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const notifTitle = title || 'New Message';
    const targetUrl = chatId ? `/chat/${chatId}` : '/notifications';

    await db.collection('notifications').add({
      userId,
      title: notifTitle,
      message,
      desc: message,
      chatId: chatId || null,
      isRead: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    let pushSent = false;
    const userRef = db.collection('users').doc(userId);
    const userSnap = await userRef.get();
    const fcmToken = userSnap.exists ? userSnap.data()?.fcmToken : null;

    if (fcmToken) {
      try {
        await admin.messaging().send({
          token: fcmToken,
          notification: {
            title: notifTitle,
            body: message,
          },
          data: {
            chatId: chatId ? String(chatId) : '',
            url: targetUrl,
            title: notifTitle,
            body: message,
          },
          android: {
            priority: 'high',
            notification: {
              channelId: 'alx_chat_messages',
              sound: 'default',
            },
          },
          webpush: {
            fcmOptions: {
              link: targetUrl,
            },
          },
        });
        pushSent = true;
      } catch (fcmError) {
        console.warn('FCM send failed:', fcmError?.code || fcmError?.message || fcmError);
        const invalidCodes = [
          'messaging/registration-token-not-registered',
          'messaging/invalid-registration-token',
        ];
        if (invalidCodes.includes(fcmError?.code)) {
          await userRef.set(
            { fcmToken: admin.firestore.FieldValue.delete() },
            { merge: true }
          );
        }
      }
    }

    return res.status(200).json({
      success: true,
      pushSent,
      message: 'Notification processed successfully',
    });
  } catch (error) {
    console.error('Error sending notification:', error);
    return res.status(500).json({ error: error.message });
  }
}
