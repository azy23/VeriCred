import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Building2,
  RefreshCw,
  ArrowLeft,
  Search,
  Clock,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { supabase, type UniversityKeyRecord } from '../utils/supabase';

const REGISTRY_KEY = 'vericred_offline_registry_v2';
const LAST_SYNC_KEY = 'vericred_last_sync_time';

export default function TrustedUniversities() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [registry, setRegistry] = useState<UniversityKeyRecord[]>(() => {
    try {
      const saved = localStorage.getItem(REGISTRY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [lastSynced, setLastSynced] = useState<string | null>(() => {
    return localStorage.getItem(LAST_SYNC_KEY);
  });

  const syncRegistry = useCallback(async () => {
    if (!navigator.onLine) return;
    setIsSyncing(true);
    try {
      const { data, error } = await supabase
        .from('university_keys')
        .select('key_id, uni_id, name, public_key, created_at')
        .order('name', { ascending: true });

      if (!error && data) {
        setRegistry(data);
        localStorage.setItem(REGISTRY_KEY, JSON.stringify(data));
        const now = new Date().toLocaleString();
        setLastSynced(now);
        localStorage.setItem(LAST_SYNC_KEY, now);
      }
    } catch {
      // Offline ဖြစ်နေပါက ရှိပြီးသား Cache ကို ဆက်ပြမည်
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncRegistry();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncRegistry]);

  const filteredUnis = registry.filter(
    (uni) =>
      uni.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      uni.uni_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      uni.key_id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12">
      {/* Header */}
      <header className="bg-slate-900 text-white shadow-md">
        <div className="max-w-lg mx-auto px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="bg-slate-800 hover:bg-slate-700 p-2 rounded-xl transition"
              title="Back to Scanner"
            >
              <ArrowLeft className="w-5 h-5 text-white" />
            </Link>
            <div>
              <h1 className="text-base font-bold tracking-tight">Trusted Universities</h1>
              <p className="text-[11px] text-slate-400">Verified Institution Keys Registry</p>
            </div>
          </div>

          <button
            onClick={syncRegistry}
            disabled={!isOnline || isSyncing}
            className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 disabled:opacity-50 px-3 py-2 rounded-xl border border-slate-700 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync'}
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-6 space-y-5">
        {/* Sync Status Banner */}
        <div
          className={`px-4 py-3 rounded-2xl border text-xs space-y-1 ${
            isOnline
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-slate-800 border-slate-700 text-amber-300'
          }`}
        >
          <div className="flex items-center justify-between font-medium">
            <div className="flex items-center gap-2">
              {isOnline ? <Wifi className="w-4 h-4 text-emerald-600" /> : <WifiOff className="w-4 h-4" />}
              <span>{isOnline ? 'Online Registry' : 'Offline Cached Registry'}</span>
            </div>
            <span className="font-mono font-semibold">{registry.length} Keys</span>
          </div>
          <div className={`flex items-center gap-1.5 text-[11px] ${isOnline ? 'text-emerald-700' : 'text-slate-400'}`}>
            <Clock className="w-3 h-3" />
            <span>Last Synced: {lastSynced ? lastSynced : 'Never synced yet'}</span>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="တက္ကသိုလ်အမည် သို့မဟုတ် Key ID ဖြင့် ရှာရန်..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 text-sm bg-white rounded-2xl border border-slate-200 shadow-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>

        {/* Universities List */}
        <section className="space-y-2.5">
          {filteredUnis.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-slate-500 space-y-2">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">တက္ကသိုလ်စာရင်း မတွေ့ပါ</p>
              <p className="text-xs">အင်တာနက်ဖွင့်ပြီး အပေါ်ညာဘက်မှ Sync ခလုတ်ကို နှိပ်ပါ။</p>
            </div>
          ) : (
            filteredUnis.map((uni) => (
              <div
                key={uni.key_id}
                className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="bg-indigo-50 text-indigo-600 p-2.5 rounded-xl shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{uni.name}</p>
                    <p className="text-xs font-mono text-indigo-600">{uni.key_id}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium px-2.5 py-1 rounded-full shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Trusted
                </span>
              </div>
            ))
          )}
        </section>
      </main>
    </div>
  );
}