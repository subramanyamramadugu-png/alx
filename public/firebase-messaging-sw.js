importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyByKaRz8uT8glyxUcVEhbBN1bQQbyJHJ1c",
  authDomain: "alxbharat-web.firebaseapp.com",
  projectId: "alxbharat-web",
  storageBucket: "alxbharat-web.firebasestorage.app",
  messagingSenderId: "664124520488",
  appId: "1:664124520488:web:b8d3904a509fa85ddc9d1d"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || payload.data?.title || 'ALX Bharat';
  const body = payload.notification?.body || payload.data?.body || 'You have a new update';
  const targetUrl = payload.data?.url || (payload.data?.chatId ? `/chat/${payload.data.chatId}` : '/notifications');

  self.registration.showNotification(title, {
    body,
    icon: '/favicon.svg',
    data: { url: targetUrl }
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/notifications';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
