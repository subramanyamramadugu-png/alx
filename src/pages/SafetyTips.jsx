import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import safetyData from '../utils/safetyTips.json';

const SafetyTips = () => {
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
        <div className="flex items-center gap-2 text-amber-500">
          <AlertTriangle size={28} />
          <h1 className="text-xl font-black">భద్రతా సూచనలు (Safety Tips)</h1>
        </div>

        <div className="space-y-3 text-sm text-gray-700">
          {Array.isArray(safetyData) ? (
            safetyData.map((tip, index) => (
              <div key={index} className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                <p className="text-xs text-amber-900 font-medium">
                  {typeof tip === 'string' ? tip : tip.text || tip.title}
                </p>
              </div>
            ))
          ) : (
            <pre className="whitespace-pre-wrap text-xs bg-gray-50 p-3 rounded-lg border">
              {JSON.stringify(safetyData, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};

export default SafetyTips;
