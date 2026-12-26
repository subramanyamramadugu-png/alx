import crypto from 'crypto';
import { createRequire } from 'module';
import { adminDb, authenticate, ensureAdminReady, FieldValue, setCors } from './_lib/firebaseAdmin.js';

const require = createRequire(import.meta.url);
const admin = require('firebase-admin');

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  try {
    ensureAdminReady();

    let decodedToken;
    try {
      decodedToken = await authenticate(req);
    } catch (authErr) {
      return res.status(authErr.status || 401).json({ success: false, error: authErr.message });
    }

    const userId = decodedToken.uid;

    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ success: false, error: 'Invalid JSON body.' });
      }
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, adId } = body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !adId) {
      return res.status(400).json({ success: false, error: 'Missing payment verification parameters.' });
    }

    const orderRef = adminDb.collection('orders').doc(razorpay_order_id);
    const orderSnap = await orderRef.get();

    if (!orderSnap.exists) {
      return res.status(404).json({ success: false, error: 'Order record not found on server.' });
    }

    const orderData = orderSnap.data();
    if (orderData.userId !== userId || orderData.adId !== adId) {
      return res.status(403).json({ success: false, error: 'Order mismatch: Unauthorized payment verification attempt.' });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return res.status(500).json({ success: false, error: 'RAZORPAY_KEY_SECRET is missing on server.' });
    }

    const generatedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (generatedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, error: 'Invalid payment signature.' });
    }

    const adRef = adminDb.collection('ads').doc(adId);
    const adSnap = await adRef.get();
    const adTitle = adSnap.exists ? (adSnap.data()?.title || 'Your Ad') : 'Your Ad';

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 30);

    await orderRef.update({
      status: 'PAID',
      paymentId: razorpay_payment_id,
      paidAt: FieldValue.serverTimestamp(),
    });

    await adRef.update({
      paymentStatus: 'PAID',
      status: 'ACTIVE',
      paidAt: FieldValue.serverTimestamp(),
      expiresAt: expiryDate.toISOString(),
      razorpayPaymentId: razorpay_payment_id,
      razorpayOrderId: razorpay_order_id,
    });

    const notifTitle = 'Ad Activated';
    const notifText = `Payment successful! "${adTitle}" is now ACTIVE for 30 days.`;

    // 1. Firestore notifications కలెక్షన్‌లో సేవ్ చేయడం
    try {
      await adminDb.collection('notifications').add({
        userId,
        title: notifTitle,
        message: notifText,
        desc: notifText,
        adId,
        isRead: false,
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch (notifErr) {
      console.error('Firestore notification write failed:', notifErr);
    }

    // 2. యూజర్ fcmToken ఉంటే FCM Push Notification పంపడం
    try {
      const userSnap = await adminDb.collection('users').doc(userId).get();
      const fcmToken = userSnap.exists ? userSnap.data()?.fcmToken : null;

      if (fcmToken) {
        await admin.messaging().send({
          token: fcmToken,
          notification: {
            title: notifTitle,
            body: notifText,
          },
          data: {
            adId: String(adId),
            type: 'AD_ACTIVATED',
          },
        });
      }
    } catch (pushErr) {
      console.error('FCM push notification failed:', pushErr);
    }

    return res.status(200).json({
      success: true,
      message: 'Payment verified and ad activated successfully!',
    });
  } catch (error) {
    console.error('Verify Payment Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Verification Error',
    });
  }
}
