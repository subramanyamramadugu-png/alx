import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, Lock, Loader2, ShieldCheck, X, KeyRound, User, AlertCircle, Info } from 'lucide-react';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { Capacitor } from '@capacitor/core';
import { auth, db } from '../utils/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import termsData from '../utils/Terms.json';
import logo from '../assets/alx.jpg';

const Login = () => {
  const navigate = useNavigate();
  const [isSignUp, setIsSignUp] = useState(false);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [loading, setLoading] = useState(false);

  // Steady Startup Disclaimer Modal (Shows once when page loads)
  const [showStartupDisclaimer, setShowStartupDisclaimer] = useState(true);

  // Steady Terms Warning Popup
  const [showTermsWarning, setShowTermsWarning] = useState(false);

  // OTP States
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState(null);

  const recaptchaVerifierRef = useRef(null);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      GoogleAuth.initialize({
        clientId: '664124520488-97ogvt9bklt9fisi9dnpgct0pnnbusua.apps.googleusercontent.com',
        scopes: ['profile', 'email'],
        grantOfflineAccess: true,
      });
    }

    return () => {
      if (recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current.clear();
        recaptchaVerifierRef.current = null;
      }
    };
  }, []);

  const initRecaptcha = () => {
    if (!recaptchaVerifierRef.current) {
      recaptchaVerifierRef.current = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
        callback: () => {},
        'expired-callback': () => {
          alert('Recaptcha expired. Please try again.');
        },
      });
    }
  };

  const resolveLoginEmail = (identifier) => {
    const trimmed = String(identifier || '').trim();
    if (trimmed.includes('@')) {
      return trimmed.toLowerCase();
    }
    const cleanPhone = trimmed.replace(/\D/g, '');
    return `${cleanPhone}@alxbharat.com`;
  };

  const validateBeforeAction = () => {
    if (!acceptedTerms) {
      setShowTermsWarning(true);
      setTimeout(() => {
        setShowTermsWarning(false);
      }, 2500);
      return false;
    }
    return true;
  };

  // Step 1: Send OTP
  const handleSendOTP = async () => {
    if (!validateBeforeAction()) return;
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      return alert('Please enter a valid 10-digit mobile number.');
    }

    setLoading(true);
    try {
      initRecaptcha();
      const formattedPhone = `+91${cleanPhone.slice(-10)}`;
      const appVerifier = recaptchaVerifierRef.current;
      const confirmation = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);

      setConfirmationResult(confirmation);
      setOtpSent(true);
      alert('OTP sent successfully to your mobile number.');
    } catch (err) {
      console.error('OTP Error:', err);
      alert('Failed to send OTP: ' + err.message);
      if (recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current.clear();
        recaptchaVerifierRef.current = null;
      }
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP & Register
  const handleVerifyOTPAndRegister = async (e) => {
    e.preventDefault();
    if (!validateBeforeAction()) return;
    if (!otp) return alert('Please enter the OTP.');
    if (!password) return alert('Please set a password.');

    setLoading(true);
    try {
      const result = await confirmationResult.confirm(otp);
      const authUser = result.user;

      const generatedEmail = resolveLoginEmail(phone);
      let finalUid = authUser.uid;

      try {
        const userCredential = await createUserWithEmailAndPassword(auth, generatedEmail, password);
        finalUid = userCredential.user.uid;
      } catch (authErr) {
        if (authErr.code !== 'auth/email-already-in-use') {
          console.log('Internal Auth Notice:', authErr.message);
        }
      }

      const userRef = doc(db, 'users', finalUid);
      await setDoc(
        userRef,
        {
          uid: finalUid,
          name: name || `User_${phone.slice(-4)}`,
          phone: phone,
          email: generatedEmail,
          createdAt: new Date(),
        },
        { merge: true }
      );

      alert('Mobile number verified and account created successfully!');
      navigate('/', { replace: true });
    } catch (err) {
      console.error('Registration Error:', err);
      alert('Registration failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Direct Login (Supports both Mobile Number and Admin/Email)
  const handleLogin = async (e) => {
    e.preventDefault();
    if (!validateBeforeAction()) return;
    if (!phone || !password) return alert('Please enter mobile number or email and password.');

    setLoading(true);
    const loginEmail = resolveLoginEmail(phone);

    try {
      const cred = await signInWithEmailAndPassword(auth, loginEmail, password);
      if (cred?.user?.email?.toLowerCase() === 'admin@alxbharat.com') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      console.error('Login Error:', err);
      alert(`Login failed (${err.code || 'auth-error'}): Incorrect mobile number/email or password.`);
    } finally {
      setLoading(false);
    }
  };

  // Google Login Handler
  const handleGoogleLogin = async () => {
    if (!validateBeforeAction()) return;

    setLoading(true);
    try {
      let user = null;

      if (Capacitor.isNativePlatform()) {
        const googleUser = await GoogleAuth.signIn();
        const idToken = googleUser.authentication ? googleUser.authentication.idToken : googleUser.idToken;
        const credential = GoogleAuthProvider.credential(idToken);
        const result = await signInWithCredential(auth, credential);
        user = result.user;
      } else {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const result = await signInWithPopup(auth, provider);
        user = result.user;
      }

      if (user) {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid: user.uid,
            name: user.displayName || 'Google User',
            phone: user.phoneNumber || '',
            email: user.email || '',
            createdAt: new Date(),
          });
        }
        if (user.email?.toLowerCase() === 'admin@alxbharat.com') {
          navigate('/admin', { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      }
    } catch (err) {
      console.error('Google Login Error:', err);
      alert('Google Login failed: ' + (err.message || JSON.stringify(err)));
    } finally {
      setLoading(false);
    }
  };

  const isPhoneValid = phone.replace(/\D/g, '').length >= 10;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center px-4 py-8 relative">
      <div id="recaptcha-container"></div>

      {/* Steady Startup Disclaimer Popup (Eenadu Newspaper Style Notice) */}
      {showStartupDisclaimer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-600 border-b border-gray-100 pb-3">
              <Info size={24} className="flex-shrink-0" />
              <h3 className="text-base font-bold text-gray-900">Important Disclaimer</h3>
            </div>
            <p className="text-xs text-gray-700 leading-relaxed">
              ALX Bharat is solely a classifieds listing platform. We have no direct connection with, nor do we verify or guarantee, the advertisements, products, or sellers listed on this app. Users are advised to thoroughly verify all details and inspect items in person before making any payments or commitments.
            </p>
            <button
              type="button"
              onClick={() => setShowStartupDisclaimer(false)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
            >
              I Understand & Continue
            </button>
          </div>
        </div>
      )}

      {/* Steady Terms Checkbox Reminder Popup */}
      {showTermsWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-xl border border-amber-200 text-center space-y-2.5">
            <div className="w-10 h-10 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle size={22} />
            </div>
            <h3 className="text-sm font-bold text-gray-900">Accept Terms & Conditions</h3>
            <p className="text-xs text-gray-600">
              Please tick the Terms & Conditions checkbox below before logging in.
            </p>
          </div>
        </div>
      )}

      <div className="max-w-md w-full mx-auto bg-white rounded-2xl p-6 space-y-5 shadow-sm border border-gray-200">
        {/* Logo */}
        <div className="text-center flex flex-col items-center">
          <img
            src={logo}
            alt="ALX Bharat Logo"
            className="h-16 w-auto object-contain mb-2 rounded-full border border-gray-200"
          />
          <p className="text-sm font-bold text-blue-900">
            {isSignUp ? 'Create a New Account' : 'Login to ALX Bharat'}
          </p>
        </div>

        {/* SIGN UP FORM */}
        {isSignUp ? (
          <form onSubmit={handleVerifyOTPAndRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Full Name</label>
              <div className="relative flex items-center">
                <User size={18} className="absolute left-3 text-gray-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 border rounded-xl text-sm outline-none focus:border-blue-600"
                  placeholder="Enter your full name"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Mobile Number</label>
              <div className="relative flex items-center gap-2">
                <div className="relative flex-grow flex items-center">
                  <Phone size={18} className="absolute left-3 text-gray-400" />
                  <input
                    type="tel"
                    value={phone}
                    disabled={otpSent}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 border rounded-xl text-sm outline-none focus:border-blue-600 disabled:bg-gray-100"
                    placeholder="9876543210"
                    required
                  />
                </div>
                {!otpSent && (
                  <button
                    type="button"
                    onClick={handleSendOTP}
                    disabled={loading || !isPhoneValid}
                    className="font-bold px-4 py-2.5 rounded-xl text-xs flex-shrink-0 transition-all bg-blue-600 text-white hover:bg-blue-700 shadow-sm cursor-pointer"
                  >
                    Send OTP
                  </button>
                )}
              </div>
            </div>

            {otpSent && (
              <>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Enter OTP</label>
                  <div className="relative flex items-center">
                    <KeyRound size={18} className="absolute left-3 text-gray-400" />
                    <input
                      type="text"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 border rounded-xl text-sm outline-none focus:border-blue-600"
                      placeholder="6-digit OTP"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Set Password</label>
                  <div className="relative flex items-center">
                    <Lock size={18} className="absolute left-3 text-gray-400" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 border rounded-xl text-sm outline-none focus:border-blue-600"
                      placeholder="••••••••"
                      required
                    />
                  </div>
                </div>
              </>
            )}

            {/* Checkbox */}
            <div className="flex items-start gap-2 pt-1">
              <input
                type="checkbox"
                id="terms-signup"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 text-blue-600 rounded border-gray-300 cursor-pointer accent-blue-600"
              />
              <label htmlFor="terms-signup" className="text-xs text-gray-600 leading-snug cursor-pointer">
                I agree to the{' '}
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="text-blue-600 font-bold underline"
                >
                  Terms & Conditions
                </button>{' '}
                of ALX Bharat.
              </label>
            </div>

            {/* Button */}
            <button
              type="submit"
              disabled={loading || !otpSent}
              className="w-full font-bold py-3.5 rounded-xl transition-all shadow-sm text-sm bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
            >
              {loading ? <Loader2 size={18} className="animate-spin mx-auto" /> : 'Verify OTP & Register'}
            </button>
          </form>
        ) : (
          /* DIRECT LOGIN FORM */
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Mobile Number or Admin Email</label>
              <div className="relative flex items-center">
                <Phone size={18} className="absolute left-3 text-gray-400" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 border rounded-xl text-sm outline-none focus:border-blue-600"
                  placeholder="9876543210 or admin@alxbharat.com"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Password</label>
              <div className="relative flex items-center">
                <Lock size={18} className="absolute left-3 text-gray-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 border rounded-xl text-sm outline-none focus:border-blue-600"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            {/* Checkbox */}
            <div className="flex items-start gap-2 pt-1">
              <input
                type="checkbox"
                id="terms-login"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 text-blue-600 rounded border-gray-300 cursor-pointer accent-blue-600"
              />
              <label htmlFor="terms-login" className="text-xs text-gray-600 leading-snug cursor-pointer">
                I agree to the{' '}
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="text-blue-600 font-bold underline"
                >
                  Terms & Conditions
                </button>{' '}
                of ALX Bharat.
              </label>
            </div>

            {/* Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full font-bold py-3.5 rounded-xl transition-all shadow-sm text-sm bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
            >
              {loading ? <Loader2 size={18} className="animate-spin mx-auto" /> : 'Login'}
            </button>
          </form>
        )}

        <div className="flex items-center my-2">
          <div className="flex-grow border-t border-gray-200"></div>
          <span className="px-3 text-xs text-gray-400 font-semibold uppercase">Or</span>
          <div className="flex-grow border-t border-gray-200"></div>
        </div>

        {/* Google Login Button */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full bg-white text-gray-700 font-bold py-3 rounded-xl border border-gray-200 flex items-center justify-center gap-3 text-sm transition-all shadow-sm hover:bg-gray-50 cursor-pointer"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>Sign in with Google</span>
        </button>

        {/* Toggle */}
        <div className="text-center pt-2 border-t space-y-2">
          <div>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setOtpSent(false);
              }}
              className="text-blue-600 font-bold text-xs hover:underline cursor-pointer"
            >
              {isSignUp ? 'Already have an account? Login' : "Don't have an account? Sign Up"}
            </button>
          </div>

          <div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-gray-400 font-semibold text-xs hover:text-gray-600 transition-colors cursor-pointer"
            >
              Skip & Go to Home →
            </button>
          </div>
        </div>
      </div>

      {/* Terms Modal */}
      {showTermsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[80vh] flex flex-col p-5 shadow-xl">
            <div className="flex justify-between items-center border-b pb-3">
              <div className="flex items-center gap-2 text-blue-900 font-bold">
                <ShieldCheck size={22} />
                <span>{termsData?.title || 'Terms of Service'}</span>
              </div>
              <button onClick={() => setShowTermsModal(false)} className="text-gray-500 p-1 cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <div className="overflow-y-auto my-4 space-y-3 pr-2 text-xs text-gray-700">
              {termsData?.points?.map((item, idx) => (
                <div key={idx} className="p-2.5 bg-gray-50 rounded-lg border">
                  <p className="font-bold text-gray-900 mb-1">{item.title}</p>
                  <p className="text-gray-600 leading-relaxed">{item.content}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setAcceptedTerms(true);
                setShowTermsModal(false);
              }}
              className="w-full bg-blue-600 text-white font-bold py-2.5 rounded-xl text-xs hover:bg-blue-700 cursor-pointer"
            >
              Agree & Accept
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
