import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Phone, Mail, MapPin, Save, Loader2, ShieldCheck } from 'lucide-react';
import { auth, db } from '../utils/firebase';
import { onAuthStateChanged, RecaptchaVerifier, signInWithPhoneNumber } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';

import locationData from '../utils/location.json';

const EditProfile = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [originalPhone, setOriginalPhone] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');

  // OTP States
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userDocRef);

          if (userSnap.exists()) {
            const data = userSnap.data();
            
            if (data.name && !/^\d+$/.test(data.name)) {
              setName(data.name);
            } else if (user.displayName && !/^\d+$/.test(user.displayName)) {
              setName(user.displayName);
            } else {
              setName('');
            }

            setEmail(user.email || data.email || '');
            const initialPhone = data.phone || user.phoneNumber || '';
            setPhone(initialPhone);
            setOriginalPhone(initialPhone);
            setCity(data.city || '');
            setState(data.state || '');
          }
        } catch (err) {
          console.error("Error fetching profile:", err);
        }
      } else {
        navigate('/login');
      }
      setLoading(false);
    });

    return () => unsubscribeAuth();
  }, [navigate]);

  // Recaptcha Setup
  const setupRecaptcha = () => {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        'size': 'invisible',
        'callback': () => {}
      });
    }
  };

  // Send OTP
  const handleSendOtp = async () => {
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      alert("Please enter a valid 10-digit mobile number.");
      return;
    }

    setSaving(true);
    try {
      setupRecaptcha();
      const appVerifier = window.recaptchaVerifier;
      const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanPhone}`;
      
      const confirmation = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(confirmation);
      setOtpSent(true);
      alert("OTP sent to your mobile number!");
    } catch (err) {
      console.error("Error sending OTP:", err);
      alert("Failed to send OTP: " + err.message);
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
    } finally {
      setSaving(false);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async () => {
    if (!otp || otp.length !== 6) {
      alert("Please enter a valid 6-digit OTP.");
      return;
    }

    setSaving(true);
    try {
      await confirmationResult.confirm(otp);
      setIsPhoneVerified(true);
      setOtpSent(false);
      alert("Mobile number verified successfully!");
    } catch (err) {
      console.error("Error verifying OTP:", err);
      alert("Invalid OTP. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // Silently request location details in background
  const requestLocationAndFetchDetails = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by your browser."));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          try {
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
            );
            const data = await response.json();

            if (data && data.address) {
              const detectedState = data.address.state || '';
              const detectedCity = data.address.city || data.address.town || data.address.village || data.address.county || '';
              resolve({ state: detectedState, city: detectedCity, latitude, longitude });
            } else {
              resolve({ state: '', city: '', latitude, longitude });
            }
          } catch (err) {
            reject(err);
          }
        },
        (error) => {
          reject(error);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  };

  // Save Profile Process
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    if (phone !== originalPhone && !isPhoneVerified) {
      alert("Please verify your mobile number with OTP before saving.");
      return;
    }

    setSaving(true);

    let finalState = state;
    let finalCity = city;
    let locationCoords = null;

    try {
      // Get live location quietly
      const loc = await requestLocationAndFetchDetails();
      if (loc.state) finalState = loc.state;
      if (loc.city) finalCity = loc.city;
      locationCoords = { lat: loc.latitude, lng: loc.longitude };

      setState(finalState);
      setCity(finalCity);
    } catch (err) {
      console.error("Error getting location:", err);
      alert("Location permission is required to save your profile. Please allow access.");
      setSaving(false);
      return;
    }

    try {
      const userDocRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userDocRef, {
        name: name.trim() || 'ALX User',
        phone: phone.trim(),
        city: finalCity.trim(),
        state: finalState.trim(),
        locationCoords: locationCoords,
        updatedAt: new Date()
      });

      alert("Profile updated successfully!");
      navigate('/account');
    } catch (err) {
      console.error("Error updating profile:", err);
      alert("Failed to update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const availableCities = state && locationData[state] ? locationData[state] : [];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
        <Loader2 size={32} className="animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-10 w-full overflow-x-hidden relative">
      <div id="recaptcha-container"></div>
      
      {/* Header */}
      <div className="bg-white px-4 py-3 shadow-sm flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-700">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-base font-bold text-gray-900">Edit Profile</h1>
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 mt-4 space-y-4">
        
        <div className="flex flex-col items-center justify-center py-2">
          <div className="w-20 h-20 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-3xl shadow-inner border-2 border-blue-200">
            <User size={40} />
          </div>
          <p className="text-xs text-gray-500 mt-2 font-medium">ALX Bharat Member</p>
        </div>

        <form onSubmit={handleSaveProfile} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 space-y-3.5">
          
          {/* Name */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Full Name</label>
            <div className="relative flex items-center">
              <User size={16} className="absolute left-3 text-gray-400" />
              <input
                type="text"
                placeholder="Enter full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* Phone & OTP */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Phone Number</label>
            <div className="relative flex items-center gap-2">
              <div className="relative flex-1 flex items-center">
                <Phone size={16} className="absolute left-3 text-gray-400" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (e.target.value !== originalPhone) {
                      setIsPhoneVerified(false);
                    }
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-600"
                />
              </div>

              {phone !== originalPhone && !isPhoneVerified && (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-2 rounded-xl transition-all shadow-sm"
                >
                  {otpSent ? 'Resend' : 'Send OTP'}
                </button>
              )}

              {isPhoneVerified && (
                <span className="flex items-center gap-1 text-green-600 font-bold text-xs bg-green-50 px-2 py-1 rounded-lg border border-green-200">
                  <ShieldCheck size={14} /> Verified
                </span>
              )}
            </div>
          </div>

          {/* OTP Input Box */}
          {otpSent && !isPhoneVerified && (
            <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100 space-y-2">
              <label className="block text-[11px] font-bold text-blue-900">Enter 6-digit OTP</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength="6"
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs bg-white border border-blue-200 rounded-lg text-center font-bold tracking-widest outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={saving}
                  className="bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-4 py-1.5 rounded-lg transition-all shadow-sm"
                >
                  Verify
                </button>
              </div>
            </div>
          )}

          {/* Email */}
          {email && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Email</label>
              <div className="relative flex items-center">
                <Mail size={16} className="absolute left-3 text-gray-400" />
                <input
                  type="email"
                  value={email}
                  disabled
                  className="w-full pl-9 pr-3 py-2 text-xs bg-gray-100 border border-gray-200 rounded-xl text-gray-500 cursor-not-allowed"
                />
              </div>
            </div>
          )}

          {/* State */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">State</label>
            <div className="relative flex items-center">
              <MapPin size={16} className="absolute left-3 text-gray-400 z-10" />
              <select
                value={state}
                onChange={(e) => {
                  setState(e.target.value);
                  setCity('');
                }}
                className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-600 appearance-none"
              >
                <option value="">Select State</option>
                {Object.keys(locationData).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* City */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">City / Town</label>
            <div className="relative flex items-center">
              <MapPin size={16} className="absolute left-3 text-gray-400 z-10" />
              {availableCities.length > 0 ? (
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-600 appearance-none"
                >
                  <option value="">Select City</option>
                  {availableCities.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="e.g. Vijayawada, Hyderabad"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-600"
                />
              )}
            </div>
          </div>

          {/* Save Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 text-xs transition-all shadow-md disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span>Save Profile</span>
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};

export default EditProfile;
