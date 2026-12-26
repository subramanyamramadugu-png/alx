import React, { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext();

export const translations = {
  en: {
    myAccount: "My Account",
    viewProfile: "View & Edit Profile",
    wishlist: "Wishlist",
    viewLikedItems: "View your liked items here",
    settings: "Settings",
    privacyAndLogout: "Privacy and logout",
    helpAndSupport: "Help & Support",
    helpCenterAndLegal: "Help center and legal terms",
    selectLanguage: "Select Language",
    logout: "Logout",
    phoneNotAdded: "Phone number not added",
    locationNotAdded: "Location not added",
    home: "Home",
    chats: "Chats",
    myAds: "My Ads",
    account: "Account",
    save: "Save Changes",
    languageUpdated: "Language updated successfully!",
    notifications: "Notifications",
    privacyPolicy: "Privacy Policy",
    accountSecurity: "Account Security"
  },
  te: {
    myAccount: "నా అకౌంట్",
    viewProfile: "ప్రొఫైల్ చూడండి & సవరించండి",
    wishlist: "విష్‌లిస్ట్",
    viewLikedItems: "మీరు ఇష్టపడిన వస్తువులను ఇక్కడ చూడండి",
    settings: "సెట్టింగ్స్",
    privacyAndLogout: "గోప్యత మరియు లాగౌట్",
    helpAndSupport: "హెల్ప్ & సపోర్ట్",
    helpCenterAndLegal: "సహాయ కేంద్రం మరియు చట్టపరమైన నిబంధనలు",
    selectLanguage: "భాషను ఎంచుకోండి",
    logout: "లాగౌట్ అవ్వండి",
    phoneNotAdded: "నంబర్ జోడించలేదు",
    locationNotAdded: "లొకేషన్ జోడించలేదు",
    home: "హోమ్",
    chats: "చాట్స్",
    myAds: "నా యాడ్స్",
    account: "అకౌంట్",
    save: "మార్పులను సేవ్ చేయండి",
    languageUpdated: "భాష విజయవంతంగా మార్చబడింది!",
    notifications: "నోటిఫికేషన్లు",
    privacyPolicy: "ప్రైవసీ పాలసీ",
    accountSecurity: "అకౌంట్ సెక్యూరిటీ"
  },
  hi: {
    myAccount: "मेरा खाता",
    viewProfile: "प्रोफ़ाइल देखें और संपादित करें",
    wishlist: "विशलिस्ट",
    viewLikedItems: "अपनी पसंद की वस्तुएं यहां देखें",
    settings: "सेटिंग्स",
    privacyAndLogout: "गोपनीयता और लॉगआउट",
    helpAndSupport: "सहायता और सहायता",
    helpCenterAndLegal: "सहायता केंद्र और कानूनी शर्तें",
    selectLanguage: "भाषा चुनें",
    logout: "लॉगआउट करें",
    phoneNotAdded: "नंबर नहीं जोड़ा गया",
    locationNotAdded: "स्थान नहीं जोड़ा गया",
    home: "होम",
    chats: "चैट",
    myAds: "मेरे विज्ञापन",
    account: "खाता",
    save: "बदलाव सहेजें",
    languageUpdated: "भाषा सफलतापूर्वक अपडेट की गई!",
    notifications: "सूचनाएं",
    privacyPolicy: "गोपनीयता नीति",
    accountSecurity: "खाता सुरक्षा"
  }
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState(() => {
    return localStorage.getItem('alx_app_language') || 'te';
  });

  useEffect(() => {
    localStorage.setItem('alx_app_language', language);
  }, [language]);

  const t = (key) => {
    return translations[language]?.[key] || translations['en']?.[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);

