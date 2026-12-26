import React, { useState } from 'react';
import { X, AlertTriangle, CheckCircle } from 'lucide-react';
import { db, auth } from '../utils/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

const REPORT_REASONS = [
  "Spam or Misleading (స్పామ్ / తప్పుదోవ పట్టించేది)",
  "Fraud or Scam (మోసం / ఫ్రాడ్)",
  "Sexual or Nudity (లైంగిక కంటెంట్ / అశ్లీలత)",
  "Violence or Harmful Content (హింస / హానికరమైనది)",
  "Prohibited or Illegal Item (నిషేధించబడిన వస్తువు)",
  "Duplicate Ad (నకిలీ / రెండవ సారి వేసిన యాడ్)",
  "Other (ఇతరము)"
];

const ReportModal = ({ isOpen, onClose, ad, onReportSuccess }) => {
  const [selectedReason, setSelectedReason] = useState('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen || !ad) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedReason) {
      alert("Please select a reason.");
      return;
    }

    setSubmitting(true);

    try {
      await addDoc(collection(db, 'reports'), {
        adId: ad.id,
        adTitle: ad.title || '',
        adPrice: ad.price || 0,
        sellerId: ad.userId || ad.sellerId || '',
        reporterId: auth.currentUser ? auth.currentUser.uid : 'anonymous',
        reporterEmail: auth.currentUser ? auth.currentUser.email : 'anonymous',
        reason: selectedReason,
        details: additionalDetails,
        reportedAt: serverTimestamp(),
        status: 'PENDING'
      });

      const localReported = JSON.parse(localStorage.getItem('alx_reported_ads') || '[]');
      if (!localReported.includes(ad.id)) {
        localReported.push(ad.id);
        localStorage.setItem('alx_reported_ads', JSON.stringify(localReported));
      }

      setSubmitted(true);
      setTimeout(() => {
        setSubmitted(false);
        setSelectedReason('');
        setAdditionalDetails('');
        setSubmitting(false);
        if (onReportSuccess) onReportSuccess(ad.id);
        onClose();
      }, 1500);

    } catch (error) {
      console.error("Report submission error:", error);
      alert("Report send cheyadam lo problem vachindi. Malli try cheyandi.");
      setSubmitting(false);
    }
  };

  return (
    /* z-[100] mariyu items-center valana Modal BottomNav paina Screen Center lo kanipistundi */
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl p-5 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col my-auto">
        
        {/* Header */}
        <div className="flex justify-between items-center pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2 text-red-600 font-bold text-base">
            <AlertTriangle size={20} />
            <span>Ad Report Cheyandi (Report Ad)</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-gray-400 hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 flex flex-col items-center text-center space-y-3">
            <CheckCircle size={48} className="text-green-500 animate-bounce" />
            <h3 className="text-lg font-bold text-gray-800">Report Submit Aindi!</h3>
            <p className="text-xs text-gray-500 max-w-xs">
              Report chesinanduku dhanyavadalu. Ee ad mee feed nundi hide aindi.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4 overflow-y-auto pr-1">
            <div>
              <p className="text-xs font-semibold text-gray-500 mb-1">Report chestunna ad:</p>
              <p className="text-sm font-bold text-gray-800 bg-gray-50 p-2.5 rounded-lg border border-gray-100 line-clamp-1">
                {ad.title || "No Title"}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-2">
                Karanam enukondi (Select Reason) <span className="text-red-500">*</span>
              </label>
              <div className="space-y-2">
                {REPORT_REASONS.map((reason, idx) => (
                  <label 
                    key={idx} 
                    className={`flex items-center p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                      selectedReason === reason 
                        ? 'border-red-500 bg-red-50/50 text-red-900 font-semibold' 
                        : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <input 
                      type="radio" 
                      name="reportReason" 
                      value={reason} 
                      checked={selectedReason === reason} 
                      onChange={(e) => setSelectedReason(e.target.value)}
                      className="w-4 h-4 text-red-600 focus:ring-red-500 border-gray-300"
                    />
                    <span className="ml-2.5">{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Marinni vivaralu (Optional):
              </label>
              <textarea 
                rows={3}
                value={additionalDetails}
                onChange={(e) => setAdditionalDetails(e.target.value)}
                placeholder="Samasya gurinchi marinni vivaralu rayandi..."
                className="w-full text-xs p-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none resize-none"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <button 
                type="button" 
                onClick={onClose} 
                className="flex-1 py-2.5 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                disabled={submitting}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition flex justify-center items-center gap-1 shadow-md disabled:opacity-50"
              >
                {submitting ? 'Sending...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};

export default ReportModal;
