import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../utils/firebase';

const PaymentPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();

  const [loading, setLoading] = useState(false);
  const [adDetails, setAdDetails] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [pageError, setPageError] = useState(null);

  const AMOUNT = 100.0;
  const RAZORPAY_KEY_ID = 'rzp_test_U0nVSNL3yuYywK';
  const API_BASE_URL = 'https://alxbharat.vercel.app';

  const adId = params?.adId || new URLSearchParams(location?.search || '').get('adId') || location?.state?.adId;

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  useEffect(() => {
    try {
      if (!adId) {
        setErrorMessage('Invalid Advertisement ID. Please select again.');
        return;
      }

      const fetchAdDetails = async () => {
        try {
          setLoading(true);
          const adRef = doc(db, 'ads', adId);
          const adSnap = await getDoc(adRef);

          if (adSnap.exists()) {
            setAdDetails({ id: adSnap.id, ...adSnap.data() });
          } else {
            setErrorMessage('Ad details not found.');
          }
        } catch (err) {
          console.error('Error fetching ad details:', err);
          setErrorMessage('Failed to load ad details. Please try again.');
        } finally {
          setLoading(false);
        }
      };

      fetchAdDetails();
    } catch (err) {
      console.error('Effect initialization error:', err);
      setPageError(err.message);
    }
  }, [adId]);

  const handleRazorpayPayment = async () => {
    try {
      if (!adDetails) return;

      const currentUser = auth.currentUser;
      if (!currentUser) {
        navigate('/login');
        return;
      }

      setLoading(true);
      setErrorMessage('');

      // Firebase ID Token పొందడం
      const idToken = await currentUser.getIdToken();

      // 1. సెక్యూర్డ్ Vercel API నుండి ఆర్డర్ క్రియేట్ చేయడం
      const response = await fetch(`${API_BASE_URL}/api/create-razorpay-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          adId: adId,
        }),
      });

      const responseText = await response.text();
      let orderData;
      try {
        orderData = JSON.parse(responseText);
      } catch (e) {
        throw new Error(`Server Error: ${responseText}`);
      }

      if (!response.ok || !orderData.id) {
        throw new Error(orderData.error || 'Failed to create payment order.');
      }

      // 2. Razorpay Script లోడ్ చేయడం
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded || !window.Razorpay) {
        throw new Error('Razorpay SDK failed to load. Please check your network connection.');
      }

      const options = {
        key: RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: 'INR',
        name: 'ALX Bharat',
        description: `Ad Activation: ${adDetails.title || 'Featured Listing'}`,
        order_id: orderData.id,
        handler: async function (rzpResponse) {
          try {
            setLoading(true);
            const freshToken = await currentUser.getIdToken();

            // 3. సర్వర్-సైడ్ పేమెంట్ వెరిఫికేషన్ (Token + Order Link చెక్)
            const verifyRes = await fetch(`${API_BASE_URL}/api/verify-payment`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${freshToken}`,
              },
              body: JSON.stringify({
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
                adId: adId,
              }),
            });

            const verifyResponseText = await verifyRes.text();
            let verifyData;
            try {
              verifyData = JSON.parse(verifyResponseText);
            } catch (parseErr) {
              throw new Error(`Server returned invalid response: ${verifyResponseText}`);
            }

            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.error || 'Payment signature verification failed on server.');
            }

            navigate(`/payment-success?adId=${adId}&payment_id=${rzpResponse.razorpay_payment_id}`);
          } catch (err) {
            console.error('Error during payment verification:', err);
            setErrorMessage(err.message || 'Payment verification failed.');
            setLoading(false);
          }
        },
        prefill: {
          name: adDetails.userName || currentUser.displayName || 'ALX User',
          email: adDetails.userEmail || currentUser.email || 'user@alxbharat.com',
          contact: currentUser.phoneNumber || '7382551245',
        },
        theme: {
          color: '#2563EB',
        },
      };

      const paymentObject = new window.Razorpay(options);

      paymentObject.on('payment.failed', function (failedResp) {
        console.error('Payment Failed Event:', failedResp.error);
        setErrorMessage(failedResp.error.description || 'Payment failed or cancelled.');
        setLoading(false);
      });

      paymentObject.open();
      setLoading(false);

    } catch (err) {
      console.error('Payment initiation error:', err);
      setErrorMessage(err.message || 'Unable to process payment right now.');
      setLoading(false);
    }
  };

  if (pageError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-red-50 border border-red-200 p-6 rounded-xl max-w-md w-full text-center">
          <h3 className="text-lg font-bold text-red-800">Something went wrong</h3>
          <p className="text-sm text-red-600 mt-2">{pageError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8 flex flex-col justify-center items-center">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 px-6 py-6 text-white text-center">
          <h2 className="text-2xl font-bold tracking-tight">Checkout</h2>
          <p className="text-blue-100 text-sm mt-1">
            Complete payment to activate your advertisement
          </p>
        </div>

        <div className="p-6 space-y-6">
          {errorMessage && (
            <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-md">
              <p className="text-sm text-red-700 font-medium">{errorMessage}</p>
            </div>
          )}

          {adDetails ? (
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">
                    Ad Title
                  </span>
                  <h3 className="text-base font-bold text-gray-800 line-clamp-1">
                    {adDetails.title || 'Featured Listing'}
                  </h3>
                </div>
                <span className="px-2.5 py-1 bg-yellow-100 text-yellow-800 text-xs font-semibold rounded-full">
                  Payment Pending
                </span>
              </div>

              <div className="border-t border-gray-200 pt-3 flex justify-between items-center">
                <span className="text-sm font-medium text-gray-600">
                  30 Days Premium Listing
                </span>
                <span className="text-xl font-extrabold text-gray-900">
                  ₹{AMOUNT.toFixed(2)}
                </span>
              </div>
            </div>
          ) : (
            <div className="animate-pulse space-y-3">
              <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              <div className="h-10 bg-gray-200 rounded"></div>
            </div>
          )}

          <div className="space-y-3 pt-2">
            <button
              onClick={handleRazorpayPayment}
              disabled={loading || !adDetails}
              className={`w-full py-3.5 px-4 rounded-xl text-white font-semibold shadow-lg transition-all duration-200 flex justify-center items-center space-x-2 cursor-pointer ${
                loading || !adDetails
                  ? 'bg-blue-300 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.99]'
              }`}
            >
              {loading ? (
                <span>Processing Payment...</span>
              ) : (
                <span>Pay ₹{AMOUNT.toFixed(2)} with Razorpay</span>
              )}
            </button>

            <button
              onClick={() => navigate(-1)}
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl text-gray-600 font-medium hover:bg-gray-100 transition-colors text-sm cursor-pointer"
            >
              Cancel and Go Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentPage;
