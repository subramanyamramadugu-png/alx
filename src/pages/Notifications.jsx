import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { db } from '../utils/firebase';
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

const toMillis = (val) => {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  const parsed = new Date(val).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const NotificationsPage = () => {
  const { currentUser, notifications } = useApp();
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const processNotifications = async () => {
      if (!currentUser?.uid) return;

      try {
        const q = query(
          collection(db, 'notifications'),
          where('userId', '==', currentUser.uid)
        );

        const snapshot = await getDocs(q);
        const now = Date.now();

        await Promise.all(
          snapshot.docs.map(async (document) => {
            const data = document.data() || {};
            const notifRef = doc(db, 'notifications', document.id);

            // 1. Read అయిన నోటిఫికేషన్ 2 రోజులు దాటితే ఆటోమేటిక్‌గా డిలీట్ చేయడం
            if (data.isRead) {
              const readTime = toMillis(data.readAt) || toMillis(data.updatedAt) || toMillis(data.createdAt);
              if (readTime > 0 && now - readTime >= TWO_DAYS_MS) {
                await deleteDoc(notifRef);
                return;
              }
            } else {
              // 2. Unread నోటిఫికేషన్‌ని read గా మార్చడం (readAt timestamp తో)
              await updateDoc(notifRef, {
                isRead: true,
                readAt: serverTimestamp(),
              });
            }
          })
        );
      } catch (error) {
        console.error('Error processing notifications:', error);
      }
    };

    processNotifications();
  }, [currentUser?.uid]);

  const sortedNotifications = useMemo(() => {
    const list = Array.isArray(notifications) ? [...notifications] : [];
    return list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  }, [notifications]);

  const handleDelete = async (notifId) => {
    if (!notifId) return;
    try {
      setDeletingId(notifId);
      await deleteDoc(doc(db, 'notifications', notifId));
    } catch (error) {
      console.error('Error deleting notification:', error);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <h2 className="text-xl font-bold mb-4 text-gray-900">Notifications</h2>

      {sortedNotifications.length === 0 ? (
        <p className="text-gray-500 text-sm">No notifications yet</p>
      ) : (
        <div className="space-y-2.5">
          {sortedNotifications.map((notif) => {
            const isUnread = !notif.isRead;
            return (
              <div
                key={notif.id}
                className={`p-3.5 rounded-lg shadow-sm border flex items-start justify-between gap-3 ${
                  isUnread
                    ? 'bg-blue-50/50 border-blue-200'
                    : 'bg-white border-gray-100'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <h4
                    className={`text-gray-900 ${
                      isUnread ? 'font-extrabold' : 'font-medium'
                    }`}
                  >
                    {notif.title}
                  </h4>
                  <p
                    className={`text-sm mt-0.5 ${
                      isUnread ? 'font-bold text-gray-800' : 'font-normal text-gray-600'
                    }`}
                  >
                    {notif.desc || notif.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(notif.id)}
                  disabled={deletingId === notif.id}
                  aria-label="Delete notification"
                  className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
