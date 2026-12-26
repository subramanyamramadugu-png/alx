import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Eye, EyeOff, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../utils/firebase';
import { signOut, updatePassword } from 'firebase/auth';

const Settings = () => {
  const navigate = useNavigate();

  // Modal State Control
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);

  // Password States
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Notification States
  const [recommendations, setRecommendations] = useState(true);
  const [updatesAndOffers, setUpdatesAndOffers] = useState(true);

  // Password Update Handler
  const handleSavePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');

    if (newPassword.length < 6) {
      setPasswordError("పాస్‌వర్డ్ కనీసం 6 అక్షరాలు ఉండాలి.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("పాస్‌వర్డ్‌లు సరిపోలలేదు.");
      return;
    }

    setPasswordLoading(true);
    try {
      const user = auth.currentUser;
      if (user) {
        await updatePassword(user, newPassword);
        alert("పాస్‌వర్డ్ విజయవంతంగా అప్‌డేట్ చేయబడింది!");
        setShowPasswordModal(false);
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPasswordError("యూజర్ లాగిన్ అయి లేరు.");
      }
    } catch (err) {
      console.error("Password update error:", err);
      setPasswordError(err.message || "పాస్‌వర్డ్ అప్‌డేట్ చేయడంలో సమస్య వచ్చింది.");
    }
    setPasswordLoading(false);
  };

  const isPasswordValid = newPassword.length >= 6 && newPassword === confirmPassword;

  // Logout Handlers
  const handleLogout = async () => {
    if (window.confirm("మీరు లాగౌట్ అవ్వాలని అనుకుంటున్నారా?")) {
      try {
        await signOut(auth);
        localStorage.clear();
        navigate('/login');
      } catch (error) {
        console.error("Logout error:", error);
      }
    }
  };

  const handleLogoutAllDevices = async () => {
    if (window.confirm("మీ అకౌంట్ ని అన్ని డివైజ్‌ల నుండి లాగౌట్ చేయాలా?")) {
      try {
        await signOut(auth);
        localStorage.clear();
        navigate('/login');
      } catch (error) {
        console.error("Logout all error:", error);
      }
    }
  };

  const handleDeleteAccount = async () => {
    if (window.confirm("మీ అకౌంట్ ని శాశ్వతంగా డిలీట్ చేయాలా? ఈ చర్యను తిరస్కరించలేరు.")) {
      try {
        const user = auth.currentUser;
        if (user) {
          await user.delete();
          localStorage.clear();
          alert("మీ అకౌంట్ డిలీట్ చేయబడింది.");
          navigate('/');
        }
      } catch (error) {
        console.error("Delete account error:", error);
        alert("అకౌంట్ డిలీట్ చేయడానికి మళ్ళీ లాగిన్ అవ్వాలి.");
      }
    }
  };

  return (
    <div className="min-h-screen bg-white text-gray-900 relative">
      {/* Header */}
      <div className="flex items-center px-4 py-3 border-b border-gray-200 sticky top-0 bg-white z-10">
        <button onClick={() => navigate(-1)} className="p-1 mr-3 text-gray-700 hover:text-black">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-bold">Settings</h1>
      </div>

      {/* Main Options List */}
      <div className="divide-y divide-gray-100">
        {/* Privacy / Create Password Modal Trigger */}
        <div 
          onClick={() => setShowPasswordModal(true)} 
          className="flex items-center justify-between px-4 py-4 cursor-pointer hover:bg-gray-50 transition"
        >
          <div>
            <h2 className="text-base font-semibold text-gray-900">Privacy</h2>
            <p className="text-xs text-gray-500">Create password</p>
          </div>
          <ChevronRight size={20} className="text-gray-400" />
        </div>

        {/* Notifications Modal Trigger */}
        <div 
          onClick={() => setShowNotificationModal(true)} 
          className="flex items-center justify-between px-4 py-4 cursor-pointer hover:bg-gray-50 transition"
        >
          <div>
            <h2 className="text-base font-semibold text-gray-900">Notifications</h2>
            <p className="text-xs text-gray-500">Recommendations & Special communications</p>
          </div>
          <ChevronRight size={20} className="text-gray-400" />
        </div>

        {/* Logout */}
        <div 
          onClick={handleLogout} 
          className="px-4 py-4 cursor-pointer hover:bg-gray-50 transition"
        >
          <h2 className="text-base font-semibold text-gray-900">Logout</h2>
        </div>

        {/* Logout from all devices */}
        <div 
          onClick={handleLogoutAllDevices} 
          className="px-4 py-4 cursor-pointer hover:bg-gray-50 transition"
        >
          <h2 className="text-base font-semibold text-gray-900">Logout from all devices</h2>
        </div>

        {/* Delete account */}
        <div 
          onClick={handleDeleteAccount} 
          className="px-4 py-4 cursor-pointer hover:bg-gray-50 transition"
        >
          <h2 className="text-base font-semibold text-gray-900">Delete account</h2>
        </div>
      </div>


      {/* ==================== CREATE PASSWORD MODAL CARD ==================== */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-6 shadow-xl flex flex-col justify-between max-h-[90vh]">
            <div>
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900">Create password</h2>
                <button 
                  onClick={() => {
                    setShowPasswordModal(false);
                    setPasswordError('');
                  }}
                  className="p-1 rounded-full hover:bg-gray-100 text-gray-500"
                >
                  <X size={22} />
                </button>
              </div>

              <p className="text-sm text-gray-600 mb-6">Please enter your new password</p>

              {passwordError && (
                <div className="text-xs text-red-600 mb-4 bg-red-50 p-2.5 rounded-lg border border-red-100">
                  {passwordError}
                </div>
              )}

              <form onSubmit={handleSavePassword} className="space-y-6">
                {/* New Password Input */}
                <div className="relative border-b border-gray-300 focus-within:border-blue-900">
                  <input
                    type={showNew ? "text" : "password"}
                    placeholder="New password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full py-2 pr-10 text-base outline-none bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    className="absolute right-2 top-2 text-gray-500 hover:text-gray-700"
                  >
                    {showNew ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>

                {/* Confirm Password Input */}
                <div className="relative border-b border-gray-300 focus-within:border-blue-900">
                  <input
                    type={showConfirm ? "text" : "password"}
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full py-2 pr-10 text-base outline-none bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-2 top-2 text-gray-500 hover:text-gray-700"
                  >
                    {showConfirm ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </form>
            </div>

            {/* Modal Save Button */}
            <div className="mt-8">
              <button
                type="button"
                onClick={handleSavePassword}
                disabled={!isPasswordValid || passwordLoading}
                className={`w-full py-3.5 rounded-lg font-bold text-white transition shadow-md ${
                  isPasswordValid && !passwordLoading
                    ? 'bg-blue-900 hover:bg-blue-800'
                    : 'bg-gray-300 cursor-not-allowed'
                }`}
              >
                {passwordLoading ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}


      {/* ==================== NOTIFICATIONS MODAL CARD ==================== */}
      {showNotificationModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-6 shadow-xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between mb-2 border-b border-gray-100 pb-3">
              <h2 className="text-xl font-bold text-gray-900">Notifications</h2>
              <button 
                onClick={() => setShowNotificationModal(false)}
                className="p-1 rounded-full hover:bg-gray-100 text-gray-500"
              >
                <X size={22} />
              </button>
            </div>

            {/* Notification Toggles */}
            <div className="divide-y divide-gray-100">
              {/* Recommendations */}
              <div className="flex items-center justify-between py-4">
                <div className="pr-4">
                  <h3 className="text-base font-semibold text-gray-900">Recommendations</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Receive recommendations based on your activity
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={recommendations}
                    onChange={() => setRecommendations(!recommendations)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-900"></div>
                </label>
              </div>

              {/* Updates & Offers */}
              <div className="flex items-center justify-between py-4">
                <div className="pr-4">
                  <h3 className="text-base font-semibold text-gray-900">Receive updates & Offers</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Get notified for special offers, updates and more
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={updatesAndOffers}
                    onChange={() => setUpdatesAndOffers(!updatesAndOffers)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-900"></div>
                </label>
              </div>
            </div>

            {/* Close Button */}
            <div className="mt-6">
              <button
                onClick={() => setShowNotificationModal(false)}
                className="w-full bg-blue-900 hover:bg-blue-800 text-white font-bold py-3 rounded-lg shadow-md transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
