import { adminDb, authenticate, ensureAdminReady, FieldValue, setCors } from './_lib/firebaseAdmin.js';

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

    const { adId } = body || {};
    if (!adId) {
      return res.status(400).json({ success: false, error: 'Ad ID is required.' });
    }

    const adRef = adminDb.collection('ads').doc(adId);
    const adSnap = await adRef.get();

    if (!adSnap.exists) {
      return res.status(404).json({ success: false, error: 'Advertisement not found.' });
    }

    const adData = adSnap.data() || {};
    const ownerId = adData.userId || adData.uid;
    if (!ownerId || ownerId !== userId) {
      return res.status(403).json({ success: false, error: 'Unauthorized: You are not the owner of this ad.' });
    }

    if (adData.paymentStatus === 'PAID' && adData.status === 'ACTIVE') {
      return res.status(400).json({ success: false, error: 'This ad is already paid and active.' });
    }

    const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_U0nVSNL3yuYywK';
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keySecret) {
      return res.status(500).json({ success: false, error: 'RAZORPAY_KEY_SECRET is missing on server.' });
    }

    const amountInRupees = Number(adData.listingFee) || 100;
    const amountInPaise = Math.round(amountInRupees * 100);

    const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `ad_${String(adId).slice(0, 20)}_${Date.now()}`,
        notes: { adId, userId },
      }),
    });

    const rzpOrder = await rzpResponse.json();
    if (!rzpResponse.ok || !rzpOrder.id) {
      return res.status(500).json({
        success: false,
        error: rzpOrder.error?.description || 'Failed to create order with Razorpay.',
      });
    }

    await adminDb.collection('orders').doc(rzpOrder.id).set({
      orderId: rzpOrder.id,
      adId,
      userId,
      amount: amountInRupees,
      currency: 'INR',
      status: 'CREATED',
      createdAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({
      id: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
    });
  } catch (error) {
    console.error('Create Order Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal Server Error',
    });
  }
}
