import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, ArrowRight, Home } from 'lucide-react';

const PaymentSuccess = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const adId = searchParams.get('udf1') || searchParams.get('adId') || searchParams.get('txnid');

  // Automatically redirect to Home Page after 4 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      navigate('/');
    }, 4000);

    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-6 text-center space-y-5 border border-gray-100">
        <div className="flex justify-center">
          <CheckCircle2 size={70} className="text-green-500 animate-bounce" />
        </div>

        <div>
          <h2 className="text-2xl font-black text-gray-900 mb-1">
            Payment Successful!
          </h2>
          <p className="text-blue-600 font-bold text-lg mb-2">
            Your Ad is Live
          </p>
          <p className="text-gray-600 text-sm font-semibold">
            Your payment was completed successfully. Your advertisement is now live.
          </p>
        </div>

        <p className="text-xs text-gray-400">
          Redirecting to homepage automatically in a few seconds...
        </p>

        <div className="pt-2 space-y-3">
          <button
            onClick={() => navigate('/')}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition duration-200 flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <Home size={20} /> Go to Homepage
          </button>

          <button
            onClick={() => navigate('/my-ads')}
            className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 rounded-xl transition duration-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            View My Ads <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default PaymentSuccess;
