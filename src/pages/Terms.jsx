import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import termsData from '../utils/Terms.json';

const Terms = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50 p-4 max-w-2xl mx-auto">
      <button 
        onClick={() => navigate(-1)} 
        className="flex items-center gap-2 font-bold text-sm bg-white p-2.5 rounded-xl border mb-4 shadow-sm"
      >
        <ArrowLeft size={18} /> వెనక్కి
      </button>

      <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-blue-600">
          <ShieldCheck size={28} />
          <h1 className="text-xl font-black">సేవా నిబంధనలు (Terms of Service)</h1>
        </div>

        <div className="space-y-3 text-sm text-gray-700 leading-relaxed">
          {Array.isArray(termsData) ? (
            <ul className="list-disc pl-5 space-y-2">
              {termsData.map((item, index) => (
                <li key={index}>{typeof item === 'string' ? item : item.text || item.title}</li>
              ))}
            </ul>
          ) : (
            <pre className="whitespace-pre-wrap text-xs bg-gray-50 p-3 rounded-lg border">
              {JSON.stringify(termsData, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};

export default Terms;
