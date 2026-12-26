import React, { useState } from 'react';
import { ArrowLeft, ShieldCheck, FileText, HelpCircle, Mail, Phone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const HelpSupport = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('faq');

  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      {/* Top Header */}
      <div className="bg-blue-900 text-white p-4 flex items-center gap-3 shadow-md sticky top-0 z-10">
        <button onClick={() => navigate(-1)} className="p-1 hover:bg-blue-800 rounded-full transition">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-bold">Help & Support</h1>
      </div>

      <div className="max-w-3xl mx-auto p-4">
        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
          <button
            onClick={() => setActiveTab('faq')}
            className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition ${
              activeTab === 'faq' ? 'bg-blue-900 text-white border-blue-900 shadow-sm' : 'bg-white text-gray-700 border-gray-200'
            }`}
          >
            <HelpCircle size={20} />
            <span className="text-xs font-bold">FAQ</span>
          </button>

          <button
            onClick={() => setActiveTab('privacy')}
            className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition ${
              activeTab === 'privacy' ? 'bg-blue-900 text-white border-blue-900 shadow-sm' : 'bg-white text-gray-700 border-gray-200'
            }`}
          >
            <ShieldCheck size={20} />
            <span className="text-xs font-bold">Privacy Policy</span>
          </button>

          <button
            onClick={() => setActiveTab('terms')}
            className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition ${
              activeTab === 'terms' ? 'bg-blue-900 text-white border-blue-900 shadow-sm' : 'bg-white text-gray-700 border-gray-200'
            }`}
          >
            <FileText size={20} />
            <span className="text-xs font-bold">Terms</span>
          </button>

          <button
            onClick={() => setActiveTab('contact')}
            className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition ${
              activeTab === 'contact' ? 'bg-blue-900 text-white border-blue-900 shadow-sm' : 'bg-white text-gray-700 border-gray-200'
            }`}
          >
            <Mail size={20} />
            <span className="text-xs font-bold">Contact Us</span>
          </button>
        </div>

        {/* Content Box */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          
          {/* FAQ Section */}
          {activeTab === 'faq' && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-gray-900 border-b pb-2">Frequently Asked Questions</h2>
              
              <div className="space-y-3 text-xs text-gray-700">
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="font-bold text-gray-900">1. How do I post an ad?</p>
                  <p className="mt-1">Click on the (+) Sell button at the bottom, fill in the product details and photos, and submit to post your ad.</p>
                </div>

                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="font-bold text-gray-900">2. Are there any charges for posting an ad?</p>
                  <p className="mt-1">Posting basic ads on ALX Bharat is completely free of charge.</p>
                </div>

                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="font-bold text-gray-900">3. What should I do if I spot a fake ad?</p>
                  <p className="mt-1">You can immediately report it using the Report button located below the ad card.</p>
                </div>
              </div>
            </div>
          )}

          {/* Privacy Policy Section */}
          {activeTab === 'privacy' && (
            <div className="space-y-3 text-xs text-gray-700">
              <h2 className="text-base font-bold text-gray-900 border-b pb-2">Privacy Policy</h2>
              <p>ALX Bharat prioritizes your privacy and is committed to keeping your personal data secure.</p>
              
              <h3 className="font-bold text-gray-800 pt-2">1. Information We Collect</h3>
              <p>When you register an account, we only collect essential details such as your name, email address, and location details.</p>
              
              <h3 className="font-bold text-gray-800 pt-2">2. Data Security</h3>
              <p>Your information is stored and protected using robust Firebase security rules.</p>
            </div>
          )}

          {/* Terms & Conditions Section */}
          {activeTab === 'terms' && (
            <div className="space-y-3 text-xs text-gray-700">
              <h2 className="text-base font-bold text-gray-900 border-b pb-2">Terms & Conditions</h2>
              <p>Please read the following terms carefully before using the ALX Bharat app:</p>
              <ul className="list-disc pl-4 space-y-1 mt-2">
                <li>Unauthorized or illegal items are strictly prohibited from being listed.</li>
                <li>Users must post only accurate and truthful information.</li>
                <li>Violation of these terms may lead to immediate account suspension.</li>
              </ul>
            </div>
          )}

          {/* Contact Us Section */}
          {activeTab === 'contact' && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-gray-900 border-b pb-2">Contact Us</h2>
              <p className="text-xs text-gray-600">If you need any assistance, feel free to reach out via email or phone.</p>

              <div className="space-y-3 mt-4">
                <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-xl text-blue-900">
                  <Mail size={18} />
                  <div>
                    <p className="text-[10px] text-blue-700 font-semibold">Email Support</p>
                    <p className="text-xs font-bold">support@alxbharat.com</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 bg-green-50 rounded-xl text-green-900">
                  <Phone size={18} />
                  <div>
                    <p className="text-[10px] text-green-700 font-semibold">Customer Care</p>
                    <p className="text-xs font-bold">+91 98765 43210</p>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default HelpSupport;
