
import React, { useState, useEffect } from 'react';
import { User, UserRole, Feedback, Sentiment, FeedbackCategory } from './types';
import Navbar from './components/Navbar';
import FeedbackForm from './components/FeedbackForm';
import AdminDashboard from './components/AdminDashboard';
import { analyzeFeedback } from './services/geminiService';
import { supabase } from './lib/supabase';
import { LayoutDashboard, FileText, PlusCircle, ShieldAlert, Users, Key, Lock, X, Loader2, WifiOff } from 'lucide-react';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(!!supabase);
  const [view, setView] = useState<'LOGIN' | 'PATIENT_PORTAL' | 'ADMIN_DASHBOARD'>('LOGIN');
  const [authModal, setAuthModal] = useState<{ role: UserRole | null, open: boolean }>({ role: null, open: false });
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // Initial Fetch & Real-time Subscription
  useEffect(() => {
    if (!supabase) {
      // Fallback: load some mock data if Supabase is not connected
      setFeedbacks([
        {
          id: 'DEMO-1',
          patientId: 'p1',
          patientName: 'Kelechi Okafor',
          isAnonymous: false,
          facilityName: 'LASUTH',
          state: 'Lagos',
          lga: 'Ikeja',
          category: FeedbackCategory.MALTREATMENT,
          rating: 1,
          comment: 'Sample report (Supabase not connected). Staff was rude.',
          timestamp: Date.now() - 3600000,
          status: 'Pending',
          aiAnalysis: { 
            sentiment: Sentiment.CRITICAL, 
            summary: 'Solicitation of bribe and verbal abuse.', 
            priority: 'High',
            suggestedAction: 'Forward to Disciplinary Committee.'
          }
        }
      ]);
      setLoading(false);
      return;
    }

    const fetchFeedbacks = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase!
          .from('feedbacks')
          .select('*')
          .order('timestamp', { ascending: false });

        if (error) throw error;
        if (data) setFeedbacks(data as Feedback[]);
      } catch (err) {
        console.error("Error fetching feedbacks:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchFeedbacks();

    // Subscribe to real-time updates
    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'feedbacks' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setFeedbacks(prev => [payload.new as Feedback, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setFeedbacks(prev => prev.map(f => f.id === payload.new.id ? (payload.new as Feedback) : f));
          } else if (payload.eventType === 'DELETE') {
            setFeedbacks(prev => prev.filter(f => f.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase!.removeChannel(channel);
    };
  }, []);

  const handleUpdateFeedback = async (updated: Feedback) => {
    if (!supabase) {
      setFeedbacks(prev => prev.map(f => f.id === updated.id ? updated : f));
      return;
    }

    try {
      const { error } = await supabase
        .from('feedbacks')
        .update(updated)
        .eq('id', updated.id);

      if (error) throw error;
    } catch (err) {
      console.error("Error updating feedback:", err);
      alert("Failed to sync update to cloud. Check Supabase connection.");
    }
  };

  const handleAdminAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === 'admin123') {
      const role = authModal.role!;
      const mockUser: User = {
        id: Math.random().toString(36).substr(2, 9),
        name: 'Gov Admin Officer',
        email: 'admin@naijacare.gov.ng',
        role,
        location: role !== UserRole.NATIONAL_ADMIN ? { state: 'Lagos', lga: 'Ikeja' } : undefined
      };
      setUser(mockUser);
      setView('ADMIN_DASHBOARD');
      setAuthModal({ role: null, open: false });
      setPassword('');
    } else {
      setError('Invalid authorization code.');
    }
  };

  const handlePatientLogin = () => {
    const mockUser: User = {
      id: Math.random().toString(36).substr(2, 9),
      name: 'Emeka Johnson',
      email: 'emeka.j@citizen.ng',
      role: UserRole.PATIENT,
      location: { state: 'Lagos', lga: 'Ikeja' }
    };
    setUser(mockUser);
    setView('PATIENT_PORTAL');
  };

  const handleFeedbackSubmit = async (data: any) => {
    try {
      const analysis = await analyzeFeedback(data.comment, data.category, data.evidence);
      const newFeedback: Feedback = {
        ...data,
        id: `REPORT-${Math.floor(100000 + Math.random() * 900000)}`,
        patientEmail: data.isAnonymous ? undefined : user?.email,
        aiAnalysis: analysis,
        status: 'Pending'
      };

      if (!supabase) {
        setFeedbacks(prev => [newFeedback, ...prev]);
        alert('Report saved locally. Note: Supabase is not connected.');
        return;
      }

      const { error } = await supabase
        .from('feedbacks')
        .insert(newFeedback);

      if (error) throw error;
      
      alert('Report submitted successfully and synced to cloud.');
    } catch (err) {
      console.error("Error submitting feedback:", err);
      alert('Analysis completed but cloud sync failed.');
    }
  };

  if (view === 'LOGIN') {
    return (
      <div className="min-h-screen bg-emerald-50 flex items-center justify-center p-4">
        {authModal.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-scale-up">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><Lock className="h-5 w-5 text-emerald-600" /> Secure Admin Login</h3>
                <button onClick={() => setAuthModal({ role: null, open: false })} className="p-1 hover:bg-gray-100 rounded-full"><X className="h-5 w-5 text-gray-400" /></button>
              </div>
              <p className="text-sm text-gray-500 mb-6">Enter code for {authModal.role?.replace('_', ' ')} access.</p>
              <form onSubmit={handleAdminAuth} className="space-y-4">
                <input autoFocus type="password" placeholder="Code (demo: admin123)" className="w-full px-4 py-3 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" value={password} onChange={(e) => setPassword(e.target.value)} />
                {error && <p className="text-xs text-red-500 font-medium">{error}</p>}
                <button type="submit" className="w-full bg-emerald-600 text-white font-bold py-3 rounded-xl hover:bg-emerald-700 transition-colors">Verify & Continue</button>
              </form>
            </div>
          </div>
        )}
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 border border-emerald-100">
          {!supabase && (
            <div className="mb-6 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3 text-amber-800">
              <WifiOff className="h-5 w-5 flex-shrink-0" />
              <p className="text-xs font-medium">Cloud database not connected. Using local storage mode.</p>
            </div>
          )}
          <div className="text-center mb-8">
            <div className="inline-block p-3 bg-emerald-100 rounded-full mb-4"><ShieldAlert className="h-10 w-10 text-emerald-600" /></div>
            <h1 className="text-3xl font-bold text-gray-900 uppercase tracking-tighter">REPORTIT</h1>
            <p className="text-gray-500 mt-2">Accountability through Citizen Feedback</p>
          </div>
          <div className="space-y-4">
            <button onClick={handlePatientLogin} className="w-full flex items-center justify-center gap-3 bg-emerald-600 text-white p-4 rounded-xl hover:bg-emerald-700 transition-all font-semibold shadow-md"><FileText className="h-5 w-5" /> Patient Feedback Access</button>
            <div className="relative py-4"><div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200"></div></div><div className="relative flex justify-center text-sm"><span className="px-2 bg-white text-gray-500 uppercase tracking-widest font-semibold">Government Access</span></div></div>
            <div className="grid grid-cols-1 gap-3">
              <button onClick={() => setAuthModal({role:UserRole.LOCAL_ADMIN, open:true})} className="flex items-center justify-center gap-3 bg-white border-2 border-emerald-100 text-gray-700 p-4 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-all font-medium"><Users className="h-5 w-5 text-emerald-600" /> LGA Monitoring Officer</button>
              <button onClick={() => setAuthModal({role:UserRole.STATE_ADMIN, open:true})} className="flex items-center justify-center gap-3 bg-white border-2 border-emerald-100 text-gray-700 p-4 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-all font-medium"><Users className="h-5 w-5 text-blue-600" /> State Quality Assurance</button>
              <button onClick={() => setAuthModal({role:UserRole.NATIONAL_ADMIN, open:true})} className="flex items-center justify-center gap-3 bg-white border-2 border-emerald-100 text-gray-700 p-4 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-all font-medium"><LayoutDashboard className="h-5 w-5 text-purple-600" /> National Health Command</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar user={user} onLogout={() => { setUser(null); setView('LOGIN'); }} />
      <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-emerald-600">
            <Loader2 className="h-10 w-10 animate-spin mb-4" />
            <p className="font-medium">Connecting to secure server...</p>
          </div>
        ) : (
          <>
            {view === 'PATIENT_PORTAL' && user && (
              <div className="space-y-8">
                <div className="bg-emerald-700 rounded-2xl p-6 text-white shadow-lg overflow-hidden relative">
                  <div className="relative z-10"><h2 className="text-2xl font-bold mb-2">Welcome to REPORTIT, citizen.</h2><p className="text-emerald-100 max-w-2xl opacity-90">Your proof helps us save lives. Report staff absenteeism or maltreatment securely.</p></div>
                  <PlusCircle className="absolute -right-8 -bottom-8 h-48 w-48 text-emerald-600 opacity-20" />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2"><FeedbackForm user={user} onSubmit={handleFeedbackSubmit} /></div>
                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-gray-800">My Reports</h3>
                    {feedbacks.filter(f => f.patientId === user.id).length > 0 ? (
                      feedbacks.filter(f => f.patientId === user.id).map(f => (
                        <div key={f.id} className="bg-white p-4 rounded-xl shadow-sm border border-emerald-100 animate-scale-up">
                          <div className="flex justify-between items-start mb-2"><span className="text-xs font-bold text-emerald-600 uppercase">{f.category}</span><span className={`text-[10px] px-1.5 py-0.5 rounded ${f.status === 'Verdict Issued' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-500'}`}>{f.status}</span></div>
                          <p className="text-sm font-semibold text-gray-800 mb-1">{f.facilityName}</p>
                          <p className="text-sm text-gray-600 line-clamp-2 italic">"{f.comment}"</p>
                          <p className="text-[10px] text-gray-400 mt-2">{new Date(f.timestamp).toLocaleDateString()}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-400 italic">No reports filed yet.</p>
                    )}
                  </div>
                </div>
              </div>
            )}
            {view === 'ADMIN_DASHBOARD' && user && (
              <AdminDashboard 
                user={user} 
                feedbacks={feedbacks} 
                onUpdateFeedback={handleUpdateFeedback} 
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default App;
