import React from 'react';

// మీ Assets నుండి ALX Logo ఇమేజ్‌ని Import చేస్తున్నాం
import logoImg from '../assets/alx.jpg';

const SplashLoader = () => {
  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col items-center justify-center transition-opacity duration-300">
      <div className="flex flex-col items-center gap-3 animate-pulse">
        {/* ALX Logo Image */}
        <img 
          src={logoImg} 
          alt="ALX Bharat Logo" 
          className="w-24 h-24 object-contain rounded-2xl shadow-md"
        />
        
        {/* App Title */}
        <h1 className="text-xl font-bold text-gray-800 tracking-wide mt-2">
          ALX <span className="text-blue-600">Bharat</span>
        </h1>
      </div>
    </div>
  );
};

export default SplashLoader;
