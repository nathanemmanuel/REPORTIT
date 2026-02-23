
import React, { useState } from 'react';
import { Search, ExternalLink, ShieldCheck, Loader2, BookOpen } from 'lucide-react';
import { searchHealthPolicies } from '../services/geminiService';

const PolicyAssistant: React.FC = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ text: string, sources: any[] } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query) return;
    setLoading(true);
    const data = await searchHealthPolicies(query);
    setResults(data);
    setLoading(false);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-emerald-50 overflow-hidden flex flex-col h-full">
      <div className="p-6 bg-emerald-700 text-white">
        <h3 className="text-lg font-bold flex items-center gap-2"><BookOpen className="h-5 w-5" /> Policy Research Assistant</h3>
        <p className="text-xs text-emerald-100 opacity-80 mt-1">Search PSR, MDCN Ethics, and National Health Act codes.</p>
      </div>
      
      <div className="p-6 space-y-4 flex-1 overflow-y-auto">
        <form onSubmit={handleSearch} className="relative">
          <input
            type="text"
            className="w-full pl-4 pr-12 py-3 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
            placeholder="e.g. PSR section for bribery..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" disabled={loading} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          </button>
        </form>

        {results && (
          <div className="space-y-4 animate-scale-up">
            <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
              <h4 className="text-xs font-bold text-emerald-800 uppercase mb-2">Policy Summary</h4>
              <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{results.text}</p>
            </div>

            {results.sources.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-gray-500 uppercase mb-2 flex items-center gap-1"><ExternalLink className="h-3 w-3" /> Grounding Sources</h4>
                <div className="space-y-2">
                  {results.sources.map((chunk: any, i: number) => (
                    chunk.web && (
                      <a 
                        key={i} 
                        href={chunk.web.uri} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="block p-3 bg-gray-50 border rounded-lg text-xs text-emerald-700 hover:bg-emerald-50 transition-colors font-medium truncate"
                      >
                        {chunk.web.title || chunk.web.uri}
                      </a>
                    )
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        
        {!results && !loading && (
          <div className="flex flex-col items-center justify-center py-12 text-gray-400">
            <ShieldCheck className="h-12 w-12 mb-2 opacity-20" />
            <p className="text-sm">Search for a policy to see relevant Nigerian laws.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PolicyAssistant;
