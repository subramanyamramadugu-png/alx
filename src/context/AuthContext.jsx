import React, { createContext, useContext, useState, useEffect } from "react";
import { auth, db } from "../utils/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { registerPushToken } from "../utils/registerPushToken";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null); // Firestore లోని యూజర్ ప్రొఫైల్ డేటా
  const [loading, setLoading] = useState(true);

  // లాగిన్ ఫంక్షన్
  const login = (user, token) => {
    setCurrentUser(user);
    localStorage.setItem("token", token);
    fetchUserProfile(user.uid);
    registerPushToken(user.uid);
  };

  // లాగౌట్ ఫంక్షన్
  const logout = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem("token");
      setCurrentUser(null);
      setUserData(null);
    } catch (error) {
      console.error("Logout Error:", error);
    }
  };

  // Firestore నుండి యూజర్ ప్రొఫైల్ డేటా తెచ్చే లాజిక్
  const fetchUserProfile = async (uid) => {
    try {
      // ప్రొఫైల్ సేవ్ చేసేటప్పుడు uid తో సేవ్ చేస్తే ఇలా వెతకాలి
      const userDoc = await getDoc(doc(db, "users", uid));
      if (userDoc.exists()) {
        setUserData(userDoc.data());
      }
    } catch (err) {
      console.error("Error fetching user profile:", err);
    }
  };

  useEffect(() => {
    // ఫైర్‌బేస్ అథెంటికేషన్ స్టేట్ ని ట్రాక్ చేస్తుంది (Header లో స్టేట్ అప్డేట్ అవ్వడానికి ఇది ముఖ్యం)
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        await fetchUserProfile(user.uid);
        registerPushToken(user.uid);
      } else {
        setCurrentUser(null);
        setUserData(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    userData,
    login,
    logout,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
