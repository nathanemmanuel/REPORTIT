
import React, { useState, useRef } from 'react';
import { FeedbackCategory, User, FeedbackEvidence } from '../types';
import { NIGERIA_GEOGRAPHY, MOCK_FACILITIES } from '../constants';
import { Star, Send, Loader2, Camera, Video, X, Shield, Phone, Info, MapPin } from 'lucide-react';
import { getHospitalDetails } from '../services/geminiService';
import VoiceReport from './VoiceReport';

interface FeedbackFormProps {
  user: User;
  onSubmit: (data: any) => Promise<void>;
}

const FeedbackForm: React.FC<FeedbackFormProps> = ({ user, onSubmit }) => {
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState('');
  const [lga, setLga] = useState('');
  const [facility, setFacility] = useState('');
  const [category, setCategory] = useState<FeedbackCategory>(FeedbackCategory.MALTREATMENT);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [contactInfo, setContactInfo] = useState('');
  const [evidence, setEvidence] = useState<FeedbackEvidence[]>([]);
  const [facilityInfo, setFacilityInfo] = useState<{info: string, links: any[]} | null>(null);
  const [loadingFacility, setLoadingFacility] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const handleFacilityCheck = async (val: string) => {
    setFacility(val);
    if (val && val !== 'Other' && state) {
      setLoadingFacility(true);
      const details = await getHospitalDetails(val, state);
      setFacilityInfo(details ? { info: details.info, links: details.mapsLinks } : null);
      setLoadingFacility(false);
    } else {
      setFacilityInfo(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'video') => {
    const files = e.target.files;
    if (!files) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const reader = new FileReader();
      
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        setEvidence(prev => [...prev, {
          type,
          url: URL.createObjectURL(file),
          data: dataUrl
        }]);
      };
      
      reader.readAsDataURL(file);
    }
  };

  const removeEvidence = (index: number) => {
    setEvidence(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) return alert('Please provide a rating');
    
    setLoading(true);
    await onSubmit({
      state,
      lga,
      facilityName: facility,
      category,
      rating,
      comment,
      evidence,
      isAnonymous,
      contactInfo: isAnonymous ? '' : contactInfo,
      patientId: user.id,
      patientName: isAnonymous ? 'Anonymous Reporter' : user.name,
      timestamp: Date.now(),
      status: 'Pending'
    });
    setLoading(false);
    
    // Reset
    setRating(0);
    setComment('');
    setEvidence([]);
    setContactInfo('');
    setFacilityInfo(null);
  };

  return (
    <div className="bg-white rounded-xl shadow-md p-6 max-w-2xl mx-auto border border-emerald-100">
      <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
        Share Your Hospital Experience
      </h2>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg border border-emerald-100 mb-4">
          <div className="flex items-center gap-3">
            <Shield className={`h-5 w-5 ${isAnonymous ? 'text-emerald-600' : 'text-gray-400'}`} />
            <div>
              <p className="text-sm font-bold text-emerald-900">Report Anonymously?</p>
              <p className="text-xs text-emerald-700">Your details will be hidden from staff.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsAnonymous(!isAnonymous)}
            className={`w-12 h-6 rounded-full transition-colors relative ${isAnonymous ? 'bg-emerald-600' : 'bg-gray-300'}`}
          >
            <div className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform ${isAnonymous ? 'translate-x-6' : ''}`} />
          </button>
        </div>

        {!isAnonymous && (
          <div className="animate-scale-up">
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
              <Phone className="h-4 w-4 text-gray-400" />
              Contact Information (Optional)
            </label>
            <input
              type="text"
              className="w-full border rounded-lg px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-emerald-500 outline-none"
              placeholder="Email or Phone number"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
            />
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
            <select
              required
              className="w-full border rounded-lg px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-emerald-500 outline-none"
              value={state}
              onChange={(e) => { setState(e.target.value); setLga(''); setFacility(''); setFacilityInfo(null); }}
            >
              <option value="">Select State</option>
              {Object.keys(NIGERIA_GEOGRAPHY).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">LGA</label>
            <select
              required
              disabled={!state}
              className="w-full border rounded-lg px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-emerald-500 outline-none disabled:opacity-50"
              value={lga}
              onChange={(e) => { setLga(e.target.value); setFacility(''); setFacilityInfo(null); }}
            >
              <option value="">Select LGA</option>
              {state && NIGERIA_GEOGRAPHY[state].map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Health Facility</label>
          <div className="relative">
            <select
              required
              disabled={!lga}
              className="w-full border rounded-lg px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-emerald-500 outline-none disabled:opacity-50"
              value={facility}
              onChange={(e) => handleFacilityCheck(e.target.value)}
            >
              <option value="">Select Facility</option>
              {lga && MOCK_FACILITIES[lga]?.map(f => <option key={f} value={f}>{f}</option>)}
              <option value="Other">Other / Not Listed</option>
            </select>
            {loadingFacility && <div className="absolute right-8 top-1/2 -translate-y-1/2"><Loader2 className="h-4 w-4 animate-spin text-emerald-600" /></div>}
          </div>
          
          {facilityInfo && (
            <div className="mt-2 p-3 bg-blue-50 border border-blue-100 rounded-lg text-xs text-blue-800 animate-scale-up">
              <div className="flex items-center gap-1 font-bold mb-1"><MapPin className="h-3 w-3" /> Facility Verified</div>
              <p className="mb-2">{facilityInfo.info}</p>
              {facilityInfo.links.map((chunk: any, i) => (
                chunk.maps && <a key={i} href={chunk.maps.uri} target="_blank" rel="noreferrer" className="text-blue-600 underline block mt-1">View on Google Maps</a>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Issue Category</label>
          <select
            required
            className="w-full border rounded-lg px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-emerald-500 outline-none"
            value={category}
            onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
          >
            {Object.values(FeedbackCategory).map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <VoiceReport onTranscribe={(text) => setComment(prev => prev + ' ' + text)} />

        <div className="bg-gray-50 p-4 rounded-xl border border-dashed border-gray-300">
          <label className="block text-sm font-semibold text-gray-700 mb-3">Add Proof (Photos/Videos)</label>
          <div className="flex flex-wrap gap-4 mb-4">
            {evidence.map((item, idx) => (
              <div key={idx} className="relative group w-20 h-20 rounded-lg overflow-hidden border bg-black">
                {item.type === 'image' ? (
                  <img src={item.url} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gray-800">
                    <Video className="text-white h-6 w-6" />
                  </div>
                )}
                <button type="button" onClick={() => removeEvidence(idx)} className="absolute top-0 right-0 p-1 bg-red-500 text-white rounded-bl-lg opacity-0 group-hover:opacity-100 transition-opacity"><X className="h-3 w-3" /></button>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2 bg-white border rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"><Camera className="h-4 w-4" /> Snap Photo</button>
            <button type="button" onClick={() => videoInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2 bg-white border rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"><Video className="h-4 w-4" /> Record Video</button>
            <input type="file" ref={fileInputRef} accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFileChange(e, 'image')} />
            <input type="file" ref={videoInputRef} accept="video/*" capture="environment" className="hidden" onChange={(e) => handleFileChange(e, 'video')} />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Rating</label>
          <div className="flex space-x-2">
            {[1, 2, 3, 4, 5].map(star => (
              <button key={star} type="button" onClick={() => setRating(star)} className={`transition-colors ${rating >= star ? 'text-yellow-400' : 'text-gray-300'}`}>
                <Star className={`h-8 w-8 ${rating >= star ? 'fill-current' : ''}`} />
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Details</label>
          <textarea required rows={4} className="w-full border rounded-lg px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-emerald-500 outline-none resize-none" placeholder="Explain what happened..." value={comment} onChange={(e) => setComment(e.target.value)} />
        </div>

        <button type="submit" disabled={loading} className="w-full bg-emerald-600 text-white font-bold py-3 rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-70">
          {loading ? <Loader2 className="animate-spin" /> : <Send className="h-5 w-5" />}
          {loading ? 'Analyzing Case...' : 'Submit Official Report'}
        </button>
      </form>
    </div>
  );
};

export default FeedbackForm;
