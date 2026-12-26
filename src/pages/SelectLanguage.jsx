import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const SelectLanguage = () => {
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();
  const [selectedLang, setSelectedLang] = useState(language);

  const languages = [
    { code: 'te', name: 'తెలుగు', sub: 'Telugu' },
    { code: 'en', name: 'English', sub: 'English' },
    { code: 'hi', name: 'हिंदी', sub: 'Hindi' }
  ];

  const handleSave = () => {
    setLanguage(selectedLang);
    alert(t('languageUpdated'));
    navigate(-1);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-blue-900 text-white p-4 flex items-center gap-3 shadow-md sticky top-0 z-10">
        <button onClick={() => navigate(-1)} className="p-1 hover:bg-blue-800 rounded-full transition">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-bold">{t('selectLanguage')}</h1>
      </div>

      <div className="max-w-md mx-auto w-full p-4 flex-grow flex flex-col justify-between">
        <div className="space-y-3">
          <p className="text-xs font-semibold text-gray-500 mb-2">
            దయచేసి మీ ప్రాధాన్యత భాషను ఎంచుకోండి / Choose your preferred language:
          </p>

          {languages.map((item) => (
            <div
              key={item.code}
              onClick={() => setSelectedLang(item.code)}
              className={`p-4 rounded-xl border flex items-center justify-between cursor-pointer transition shadow-sm ${
                selectedLang === item.code
                  ? 'bg-blue-50 border-blue-600'
                  : 'bg-white border-gray-200 hover:border-gray-300'
              }`}
            >
              <div>
                <p className="text-base font-bold text-gray-900">{item.name}</p>
                <p className="text-xs text-gray-400">{item.sub}</p>
              </div>

              {selectedLang === item.code && (
                <CheckCircle2 size={22} className="text-blue-600" />
              )}
            </div>
          ))}
        </div>

        <button
          onClick={handleSave}
          className="w-full bg-blue-900 hover:bg-blue-800 text-white font-bold py-3.5 rounded-xl shadow-md transition mt-6"
        >
          {t('save')}
        </button>
      </div>
    </div>
  );
};

export default SelectLanguage;
