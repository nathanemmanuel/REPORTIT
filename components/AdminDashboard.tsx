
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { User, UserRole, Feedback, Sentiment, FeedbackCategory, GuiltyPersonnel } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, AreaChart, Area } from 'recharts';
import { AlertCircle, Clock, CheckCircle2, MapPin, Search, Eye, FileVideo, FileImage, ShieldCheck, X, User as UserIcon, Mail, TrendingUp, AlertTriangle, ArrowUpRight, Filter, ChevronDown, CheckSquare, Info, PhoneCall, Gavel, UserX, ClipboardList, ShieldAlert, MoreVertical, FileQuestion, ArrowUpCircle, BookOpen } from 'lucide-react';
import PolicyAssistant from './PolicyAssistant';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

interface DashboardProps {
  user: User;
  feedbacks: Feedback[];
  onUpdateFeedback: (feedback: Feedback) => void;
}

interface Toast {
  id: string;
  message: string;
  priority: string;
  facility: string;
}

const AdminDashboard: React.FC<DashboardProps> = ({ user, feedbacks, onUpdateFeedback }) => {
  const [selectedEvidence, setSelectedEvidence] = useState<Feedback | null>(null);
  const [activeTab, setActiveTab] = useState<'LIVE' | 'TRENDS' | 'BLACKLIST'>('LIVE');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  
  // Investigation state
  const [investigationNotes, setInvestigationNotes] = useState('');
  const [verdictMode, setVerdictMode] = useState(false);
  const [personnelName, setPersonnelName] = useState('');
  const [personnelRole, setPersonnelRole] = useState('');
  const [sanctionType, setSanctionType] = useState<GuiltyPersonnel['sanctionType']>('Warning');

  // Search and Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<'date' | 'priority' | 'rating'>('date');
  const [filterCategory, setFilterCategory] = useState<string>('All');

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenActionMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const criticalOnes = feedbacks.filter(f => 
      (f.aiAnalysis?.priority === 'Emergency' || f.aiAnalysis?.priority === 'High') &&
      (Date.now() - f.timestamp < 10000)
    );

    criticalOnes.forEach(f => {
      const id = f.id;
      if (!toasts.find(t => t.id === id)) {
        setToasts(prev => [...prev, {
          id: f.id,
          message: `CRITICAL: ${f.category} reported`,
          priority: f.aiAnalysis?.priority || 'High',
          facility: f.facilityName
        }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 8000);
      }
    });
  }, [feedbacks]);

  const filteredAndSortedFeedbacks = useMemo(() => {
    let result = feedbacks.filter(f => {
      if (user.role === UserRole.NATIONAL_ADMIN) return true;
      if (user.role === UserRole.STATE_ADMIN) return f.state === user.location?.state;
      if (user.role === UserRole.LOCAL_ADMIN) return f.lga === user.location?.lga;
      return false;
    });

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(f => 
        f.facilityName.toLowerCase().includes(q) || 
        f.comment.toLowerCase().includes(q) || 
        f.id.toLowerCase().includes(q) ||
        f.lga.toLowerCase().includes(q)
      );
    }

    if (filterCategory !== 'All') {
      result = result.filter(f => f.category === filterCategory);
    }

    result.sort((a, b) => {
      if (sortField === 'date') return b.timestamp - a.timestamp;
      if (sortField === 'rating') return a.rating - b.rating;
      if (sortField === 'priority') {
        const pMap: any = { 'Emergency': 4, 'High': 3, 'Medium': 2, 'Low': 1 };
        return (pMap[b.aiAnalysis?.priority || 'Low'] || 0) - (pMap[a.aiAnalysis?.priority || 'Low'] || 0);
      }
      return 0;
    });

    return result;
  }, [feedbacks, user, searchQuery, sortField, filterCategory]);

  const chartData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredAndSortedFeedbacks.forEach(f => {
      counts[f.category] = (counts[f.category] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [filteredAndSortedFeedbacks]);

  const guiltyRegistry = useMemo(() => {
    return feedbacks.filter(f => f.guiltyPersonnel).map(f => ({
      ...f.guiltyPersonnel!,
      facility: f.facilityName,
      location: `${f.lga}, ${f.state}`,
      caseId: f.id
    }));
  }, [feedbacks]);

  const handleAction = (feedback: Feedback, action: string) => {
    setOpenActionMenuId(null);
    let updated: Feedback = { ...feedback };

    switch (action) {
      case 'QUERY':
        updated.status = 'Under Investigation';
        updated.investigationNotes = `[${new Date().toLocaleString()}] Formal query issued to facility management.`;
        onUpdateFeedback(updated);
        alert(`Formal query for Case #${feedback.id} has been dispatched to ${feedback.facilityName}.`);
        break;
      case 'INVESTIGATE':
        updated.status = 'Under Investigation';
        onUpdateFeedback(updated);
        setSelectedEvidence(updated);
        break;
      case 'ESCALATE':
        const target = user.role === UserRole.LOCAL_ADMIN ? UserRole.STATE_ADMIN : UserRole.NATIONAL_ADMIN;
        updated.status = 'Escalated';
        updated.escalationHistory = [
          ...(feedback.escalationHistory || []),
          { fromRole: user.role, toRole: target as UserRole, timestamp: Date.now() }
        ];
        onUpdateFeedback(updated);
        alert(`Case #${feedback.id} has been escalated to ${target.replace('_', ' ')}.`);
        break;
      case 'RESOLVE':
        updated.status = 'Resolved';
        onUpdateFeedback(updated);
        break;
      default:
        break;
    }
  };

  const handleIssueVerdict = (verdict: Feedback['finalVerdict']) => {
    if (!selectedEvidence) return;
    
    let guiltyPersonnel: GuiltyPersonnel | undefined = undefined;
    if (verdict === 'Guilty' && personnelName) {
      guiltyPersonnel = {
        name: personnelName,
        designation: personnelRole,
        sanctionType: sanctionType,
        dateTagged: Date.now()
      };
    }

    const updated: Feedback = { 
      ...selectedEvidence, 
      status: 'Verdict Issued',
      finalVerdict: verdict,
      investigationNotes: investigationNotes,
      guiltyPersonnel
    };
    
    onUpdateFeedback(updated);
    setSelectedEvidence(null);
    setVerdictMode(false);
    resetVerdictForm();
  };

  const resetVerdictForm = () => {
    setPersonnelName('');
    setPersonnelRole('');
    setInvestigationNotes('');
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'Emergency': return 'bg-red-100 text-red-700 border-red-200';
      case 'High': return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'Medium': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      default: return 'bg-blue-100 text-blue-700 border-blue-200';
    }
  };

  return (
    <div className="space-y-6 relative">
      {/* Toast Notifications */}
      <div className="fixed top-20 right-4 z-[100] flex flex-col gap-3 w-80 pointer-events-none">
        {toasts.map(toast => (
          <div key={toast.id} className="pointer-events-auto bg-white border-l-4 border-red-500 shadow-2xl rounded-r-xl p-4 animate-bounce-short flex items-start gap-3">
            <div className="bg-red-100 p-2 rounded-full"><AlertTriangle className="h-5 w-5 text-red-600" /></div>
            <div className="flex-1">
              <div className="flex justify-between">
                <p className="text-xs font-bold text-red-600 uppercase tracking-wider">{toast.priority} PRIORITY</p>
                <button onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}><X className="h-3 w-3 text-gray-400 hover:text-gray-600"/></button>
              </div>
              <p className="text-sm font-semibold text-gray-800">{toast.facility}</p>
              <p className="text-xs text-gray-500">{toast.message}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Details Modal (Review) */}
      {selectedEvidence && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl my-8">
            <div className="p-4 border-b flex justify-between items-center bg-gray-50">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Case File #{selectedEvidence.id}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase ${
                    selectedEvidence.status === 'Verdict Issued' ? 'bg-purple-100 text-purple-700' : 
                    selectedEvidence.status === 'Under Investigation' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'
                  }`}>
                    {selectedEvidence.status}
                  </span>
                  <p className="text-sm text-gray-500">{selectedEvidence.facilityName}</p>
                </div>
              </div>
              <button onClick={() => { setSelectedEvidence(null); setVerdictMode(false); }} className="p-2 hover:bg-gray-200 rounded-full transition-colors"><X className="h-6 w-6" /></button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                {selectedEvidence.aiAnalysis?.priority === 'Emergency' && (
                  <div className="bg-red-600 p-4 rounded-xl text-white shadow-lg animate-pulse">
                    <div className="flex items-center gap-3 mb-2">
                      <ShieldAlert className="h-6 w-6" />
                      <h4 className="font-bold text-lg uppercase">Emergency Protocol Active</h4>
                    </div>
                    <p className="text-xs mb-3 opacity-90">High life-risk detected. Contact facility management immediately.</p>
                    <button onClick={() => alert(`Dialing ${selectedEvidence.facilityName} Hotline...`)} className="w-full bg-white text-red-600 font-bold py-2 rounded-lg flex items-center justify-center gap-2">
                      <PhoneCall className="h-4 w-4" /> Call Facility CMD
                    </button>
                  </div>
                )}

                <div>
                  <h4 className="font-semibold text-gray-700 mb-3 flex items-center gap-2"><ClipboardList className="h-4 w-4 text-emerald-600" />Investigation Panel</h4>
                  
                  {verdictMode ? (
                    <div className="bg-gray-50 border-2 border-emerald-100 p-4 rounded-xl space-y-4 animate-scale-up">
                      <h5 className="font-bold text-emerald-800">Final Verdict Entry</h5>
                      <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Findings</label>
                        <textarea className="w-full p-2 border rounded-lg text-sm bg-white" placeholder="Summarize findings..." value={investigationNotes} onChange={e => setInvestigationNotes(e.target.value)} rows={3} />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Guilty Personnel</label>
                        <input className="w-full p-2 border rounded-lg text-sm bg-white mb-2" placeholder="Full Name" value={personnelName} onChange={e => setPersonnelName(e.target.value)} />
                        <input className="w-full p-2 border rounded-lg text-sm bg-white mb-2" placeholder="Role" value={personnelRole} onChange={e => setPersonnelRole(e.target.value)} />
                        <select className="w-full p-2 border rounded-lg text-sm bg-white" value={sanctionType} onChange={e => setSanctionType(e.target.value as any)}>
                           <option value="Warning">Warning</option>
                           <option value="Suspension">Suspension</option>
                           <option value="Termination">Termination</option>
                           <option value="Referral to Authorities">Police Referral</option>
                           <option value="MDCN Review">MDCN Ethics Referral</option>
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleIssueVerdict('Guilty')} className="flex-1 bg-red-600 text-white font-bold py-2 rounded-lg text-sm">Guilty</button>
                        <button onClick={() => handleIssueVerdict('Cleared')} className="flex-1 bg-emerald-600 text-white font-bold py-2 rounded-lg text-sm">Cleared</button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="bg-white border rounded-xl p-4 shadow-sm">
                        <h5 className="text-xs font-bold text-gray-400 uppercase mb-1">Reporter</h5>
                        <p className="text-sm font-medium">{selectedEvidence.isAnonymous ? 'Anonymous Citizen' : selectedEvidence.patientName}</p>
                      </div>
                      <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl">
                        <h5 className="text-xs font-bold text-blue-800 uppercase mb-1">Policy Action (AI)</h5>
                        <p className="text-xs text-blue-700 italic">"{selectedEvidence.aiAnalysis?.suggestedAction}"</p>
                      </div>
                      {selectedEvidence.status === 'Under Investigation' && (
                        <button onClick={() => setVerdictMode(true)} className="w-full bg-purple-600 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2">
                          <Gavel className="h-5 w-5" /> Issue Final Verdict
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold text-gray-700">Proof of Case</h4>
                <div className="grid grid-cols-1 gap-4">
                  {selectedEvidence.evidence?.map((item, idx) => (
                    <div key={idx} className="rounded-xl overflow-hidden border bg-black flex items-center justify-center min-h-[240px]">
                      {item.type === 'image' ? <img src={item.url} className="max-w-full max-h-[400px] object-contain" /> : <video src={item.url} controls className="max-w-full" />}
                    </div>
                  ))}
                  {(!selectedEvidence.evidence || selectedEvidence.evidence.length === 0) && <div className="py-20 text-center text-gray-400 border-2 border-dashed rounded-xl">No files provided.</div>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Dashboard UI */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-emerald-50">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{user.role.replace('_', ' ')} Command</h1>
          <p className="text-gray-500 flex items-center gap-1"><MapPin className="h-4 w-4" /> Nigeria Accountability Network</p>
        </div>
        <div className="flex bg-gray-100 rounded-xl p-1">
          <button onClick={() => setActiveTab('LIVE')} className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'LIVE' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500'}`}>Live Reports</button>
          <button onClick={() => setActiveTab('TRENDS')} className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'TRENDS' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500'}`}>Policy & Trends</button>
          <button onClick={() => setActiveTab('BLACKLIST')} className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'BLACKLIST' ? 'bg-white text-red-700 shadow-sm' : 'text-gray-500'}`}>Blacklist</button>
        </div>
      </header>

      {activeTab === 'LIVE' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input type="text" placeholder="Search facilities, keywords..." className="w-full pl-10 pr-4 py-3 bg-white border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none shadow-sm" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            </div>
            <div className="relative group">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <select className="w-full pl-9 pr-4 py-3 bg-white border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none shadow-sm appearance-none text-sm" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                <option value="All">All Issues</option>
                {Object.values(FeedbackCategory).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="relative group">
              <select className="w-full px-4 py-3 bg-white border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none shadow-sm appearance-none text-sm" value={sortField} onChange={(e) => setSortField(e.target.value as any)}>
                <option value="date">Newest First</option>
                <option value="priority">High Priority</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border overflow-visible">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Case ID & Facility</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Priority</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Proof</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredAndSortedFeedbacks.map((f) => (
                  <tr key={f.id} className={`hover:bg-emerald-50/30 transition-colors ${f.aiAnalysis?.priority === 'Emergency' ? 'bg-red-50/10' : ''}`}>
                    <td className="px-6 py-4">
                      <p className="font-bold text-gray-800 text-sm">{f.facilityName}</p>
                      <p className="text-[10px] text-gray-400 font-mono">ID: {f.id}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase ${
                        f.status === 'Verdict Issued' ? 'bg-purple-100 text-purple-700' : 
                        f.status === 'Under Investigation' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {f.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase border ${getPriorityColor(f.aiAnalysis?.priority || 'Low')}`}>
                        {f.aiAnalysis?.priority}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex -space-x-1">
                        {f.evidence?.map((e, i) => (
                          <div key={i} className="w-6 h-6 rounded-full border border-white bg-gray-100 flex items-center justify-center">
                            {e.type === 'image' ? <FileImage className="h-3 w-3 text-blue-500"/> : <FileVideo className="h-3 w-3 text-red-500"/>}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right relative">
                      <div className="inline-flex items-center gap-1">
                        <button 
                          onClick={() => setSelectedEvidence(f)}
                          className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <div className="relative">
                          <button 
                            onClick={() => setOpenActionMenuId(openActionMenuId === f.id ? null : f.id)}
                            className="p-2 text-gray-400 hover:bg-gray-100 rounded-lg transition-colors"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          
                          {openActionMenuId === f.id && (
                            <div 
                              ref={menuRef}
                              className="absolute right-0 top-full mt-1 w-52 bg-white rounded-xl shadow-xl border border-gray-100 z-[70] py-2 animate-scale-up"
                            >
                              <div className="px-4 py-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b mb-1">Quick Actions</div>
                              <button onClick={() => handleAction(f, 'QUERY')} className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2">
                                <FileQuestion className="h-4 w-4" /> Send Formal Query
                              </button>
                              <button onClick={() => handleAction(f, 'INVESTIGATE')} className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2">
                                <ClipboardList className="h-4 w-4" /> Open Investigation
                              </button>
                              {user.role !== UserRole.NATIONAL_ADMIN && (
                                <button onClick={() => handleAction(f, 'ESCALATE')} className="w-full text-left px-4 py-2 text-sm text-orange-700 hover:bg-orange-50 flex items-center gap-2 font-medium">
                                  <ArrowUpCircle className="h-4 w-4" /> Escalate Up Chain
                                </button>
                              )}
                              <button onClick={() => handleAction(f, 'RESOLVE')} className="w-full text-left px-4 py-2 text-sm text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 font-medium">
                                <CheckCircle2 className="h-4 w-4" /> Resolve Case
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredAndSortedFeedbacks.length === 0 && <div className="p-16 text-center text-gray-400">No reports found.</div>}
          </div>
        </>
      ) : activeTab === 'BLACKLIST' ? (
        <div className="space-y-6">
           <div className="bg-red-50 border border-red-100 p-6 rounded-2xl flex items-center gap-4">
             <div className="bg-red-600 p-3 rounded-full text-white"><ShieldAlert className="h-6 w-6" /></div>
             <div>
               <h3 className="text-xl font-bold text-red-800">Disciplinary Registry</h3>
               <p className="text-sm text-red-700">Flagged personnel with active sanctions.</p>
             </div>
           </div>
           <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
             <table className="w-full text-left border-collapse">
               <thead>
                 <tr className="bg-gray-50 border-b border-gray-100">
                   <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Personnel</th>
                   <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Sanction</th>
                   <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-right">Case</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-gray-100">
                 {guiltyRegistry.map((item, i) => (
                   <tr key={i} className="hover:bg-red-50/10 transition-colors">
                     <td className="px-6 py-4">
                       <p className="font-bold text-gray-800 text-sm">{item.name}</p>
                       <p className="text-xs text-gray-500">{item.designation}</p>
                     </td>
                     <td className="px-6 py-4">
                       <span className="px-2 py-0.5 text-[10px] font-bold rounded uppercase bg-red-100 text-red-700">{item.sanctionType}</span>
                     </td>
                     <td className="px-6 py-4 text-right">
                       <button onClick={() => setSelectedEvidence(feedbacks.find(f => f.id === item.caseId) || null)} className="text-emerald-600 hover:underline text-xs font-bold">View Origin</button>
                     </td>
                   </tr>
                 ))}
               </tbody>
             </table>
             {guiltyRegistry.length === 0 && <div className="p-16 text-center text-gray-400">Registry is currently empty.</div>}
           </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border">
              <h3 className="text-lg font-bold mb-6 flex items-center gap-2"><TrendingUp className="h-5 w-5 text-emerald-600" /> Reporting Velocity</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={[{d:'M',v:10},{d:'T',v:25},{d:'W',v:18},{d:'T',v:35},{d:'F',v:42},{d:'S',v:15},{d:'S',v:8}]}>
                    <Area type="monotone" dataKey="v" stroke="#10b981" fill="#10b98120" />
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="d" />
                    <YAxis hide />
                    <Tooltip />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white p-6 rounded-2xl shadow-sm border">
               <h3 className="text-lg font-bold mb-6 flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-orange-600" /> Issue Distribution</h3>
               <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartData} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5}>
                        {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
               </div>
            </div>
          </div>
          <div className="lg:col-span-1">
             <PolicyAssistant />
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
