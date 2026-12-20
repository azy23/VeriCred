import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Wifi,
  WifiOff,
  Building2,
  Upload,
  ShieldCheck,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { verifyCertificate, type SignedQRPayload } from '../utils/crypto';
import { supabase, type UniversityRecord } from '../utils/supabase';

const REGISTRY_KEY = 'vericred_offline_registry';
const LAST_SYNC_KEY = 'vericred_last_sync_time';

type ScanStatus =
  | { state: 'idle' }
  | { state: 'valid'; payload: SignedQRPayload; uniName: string }
  | { state: 'invalid'; reason: string }
  | { state: 'unknown_uni'; uniId: string };

export default function VerifierPWA() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanStatus>({ state: 'idle' });
  const [cameraError, setCameraError] = useState<string | null>(null);

  // ဖုန်းထဲတွင် သိမ်းထားသော တက္ကသိုလ် Public Key များ
  const [registry, setRegistry] = useState<UniversityRecord[]>(() => {
    try {
      const saved = localStorage.getItem(REGISTRY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // နောက်ဆုံး Sync လုပ်ခဲ့သည့်အချိန်
  const [lastSynced, setLastSynced] = useState<string | null>(() => {
    return localStorage.getItem(LAST_SYNC_KEY);
  });

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Supabase မှ တက္ကသိုလ် Public Key များကို Sync ဆွဲယူခြင်း
  const syncRegistry = useCallback(async () => {
    if (!navigator.onLine) return;
    setIsSyncing(true);
    try {
      const { data, error } = await supabase
        .from('universities')
        .select('uni_id, name, public_key, updated_at')
        .order('name', { ascending: true });

      if (!error && data) {
        setRegistry(data);
        localStorage.setItem(REGISTRY_KEY, JSON.stringify(data));
        const now = new Date().toLocaleString();
        setLastSynced(now);
        localStorage.setItem(LAST_SYNC_KEY, now);
      }
    } catch {
      // Offline သို့မဟုတ် Network error ဖြစ်ပါက ရှိပြီးသား Cache ဖြင့် ဆက်အလုပ်လုပ်မည်
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // App စဖွင့်ချိန်နှင့် အင်တာနက်ပြန်ရချိန်တွင် Auto-Sync လုပ်ခြင်း
  useEffect(() => {
    syncRegistry();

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
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [syncRegistry]);

  // QR Code ကို Offline Cryptography ဖြင့် စစ်ဆေးခြင်း
  const processDecodedText = (decodedText: string) => {
    try {
      const payload: SignedQRPayload = JSON.parse(decodedText);
      if (!payload.d || !payload.s || !payload.d.uniId) {
        setScanResult({
          state: 'invalid',
          reason: 'VeriCred စနစ်သုံး ဘွဲ့လက်မှတ် QR Code မဟုတ်ပါ။',
        });
        return;
      }

      const matchedUni = registry.find((u) => u.uni_id === payload.d.uniId);
      if (!matchedUni) {
        setScanResult({ state: 'unknown_uni', uniId: payload.d.uniId });
        return;
      }

      const isValid = verifyCertificate(payload, matchedUni.public_key);
      if (isValid) {
        setScanResult({ state: 'valid', payload, uniName: matchedUni.name });
      } else {
        setScanResult({
          state: 'invalid',
          reason: 'ဒစ်ဂျစ်တယ်လက်မှတ် မကိုက်ညီပါ။ အချက်အလက် ပြင်ဆင်ခံထားရသော အတုဖြစ်ပါသည်။',
        });
      }
    } catch {
      setScanResult({
        state: 'invalid',
        reason: 'QR Code ဒေတာပုံစံ မှားယွင်းနေပါသည်။',
      });
    }
  };

  const startScanner = async () => {
    setCameraError(null);
    setScanResult({ state: 'idle' });
    try {
      const html5QrCode = new Html5Qrcode('qr-reader');
      scannerRef.current = html5QrCode;
      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          processDecodedText(decodedText);
          html5QrCode.stop().then(() => setIsScanning(false)).catch(() => {});
        },
        () => {}
      );
      setIsScanning(true);
    } catch {
      setCameraError(
        'ကင်မရာ ဖွင့်မရပါ။ ဖုန်းတွင် Camera ခွင့်ပြုချက်ပေးထားကြောင်းနှင့် HTTPS ဖြစ်ကြောင်း စစ်ဆေးပါ။'
      );
      setIsScanning(false);
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current?.isScanning) {
      await scannerRef.current.stop().catch(() => {});
    }
    setIsScanning(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    try {
      const html5QrCode = new Html5Qrcode('qr-file-reader');
      const decodedText = await html5QrCode.scanFile(file, true);
      processDecodedText(decodedText);
    } catch {
      setScanResult({
        state: 'invalid',
        reason: 'ရွေးချယ်လိုက်သော ပုံထဲတွင် ကြည်လင်သော QR Code မတွေ့ပါ။',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12">
      {/* Public PWA Header */}
      <header className="bg-slate-900 text-white shadow-md">
        <div className="max-w-lg mx-auto px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-500 p-2 rounded-xl">
              <ShieldCheck className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">VeriCred</h1>
              <p className="text-[11px] text-slate-400">Official Offline Degree Verifier</p>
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
        {/* Online/Offline & Last Sync Time Banner */}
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
              <span>{isOnline ? 'Online (Auto-Sync Active)' : 'Offline Mode — အင်တာနက်မလိုဘဲ စစ်နိုင်ပါသည်'}</span>
            </div>
            <span className="font-mono font-semibold">{registry.length} Unis</span>
          </div>
          <div className={`flex items-center gap-1.5 text-[11px] ${isOnline ? 'text-emerald-700' : 'text-slate-400'}`}>
            <Clock className="w-3 h-3" />
            <span>Last Synced: {lastSynced ? lastSynced : 'Never synced yet'}</span>
          </div>
        </div>

        {/* Scanner Card */}
        <section className="bg-slate-900 text-white rounded-3xl p-5 shadow-xl space-y-4">
          <div className="text-center">
            <h2 className="text-base font-bold">Scan Degree QR Code</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              ဘွဲ့လက်မှတ်ပေါ်ရှိ QR Code ကို ကင်မရာဖြင့် ချိန်၍ စစ်ဆေးပါ
            </p>
          </div>

          <div className="relative bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 min-h-[250px] flex items-center justify-center">
            <div id="qr-reader" className="w-full" />
            <div id="qr-file-reader" className="hidden" />
            {!isScanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 p-6 text-center">
                <Camera className="w-11 h-11 mb-2.5 text-slate-600" />
                <p className="text-xs text-slate-400">
                  Start Camera နှိပ်၍ စတင်စစ်ဆေးပါ
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-xs p-3 rounded-xl">
              {cameraError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {!isScanning ? (
              <button
                onClick={startScanner}
                className="flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold py-3 rounded-xl transition cursor-pointer text-sm"
              >
                <Camera className="w-4 h-4" />
                Start Camera
              </button>
            ) : (
              <button
                onClick={stopScanner}
                className="flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white font-semibold py-3 rounded-xl transition cursor-pointer text-sm"
              >
                <CameraOff className="w-4 h-4" />
                Stop Camera
              </button>
            )}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium py-3 rounded-xl transition cursor-pointer text-sm"
            >
              <Upload className="w-4 h-4" />
              Scan Image
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        </section>

        {/* Verification Results */}
        {scanResult.state === 'valid' && (
          <section className="bg-emerald-50 border-2 border-emerald-500 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-500 text-white p-2 rounded-full">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-emerald-900">
                  စစ်မှန်သော ဘွဲ့လက်မှတ် ဖြစ်ပါသည်
                </h3>
                <p className="text-[11px] text-emerald-700 font-medium">
                  Ed25519 Offline Cryptographically Verified
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-emerald-200 space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 shrink-0">တက္ကသိုလ်</span>
                <span className="font-semibold text-slate-900 text-right">
                  {scanResult.uniName} ({scanResult.payload.d.uniId})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 shrink-0">ကျောင်းသားအမည်</span>
                <span className="font-bold text-slate-900 text-right">
                  {scanResult.payload.d.studentName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 shrink-0">ရရှိသည့်ဘွဲ့</span>
                <span className="font-medium text-slate-800 text-right">
                  {scanResult.payload.d.degree}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 shrink-0">လက်မှတ်အမှတ်</span>
                <span className="font-mono text-xs text-slate-700">{scanResult.payload.d.certId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 shrink-0">ဘွဲ့ရရက်စွဲ</span>
                <span className="text-slate-700">{scanResult.payload.d.gradDate}</span>
              </div>
            </div>
          </section>
        )}

        {scanResult.state === 'invalid' && (
          <section className="bg-red-50 border-2 border-red-500 rounded-3xl p-5 shadow-sm flex items-start gap-3">
            <div className="bg-red-500 text-white p-2 rounded-full shrink-0">
              <XCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-red-900">အတုဖြစ်နေပါသည် (Invalid)</h3>
              <p className="text-sm text-red-700 mt-1">{scanResult.reason}</p>
            </div>
          </section>
        )}

        {scanResult.state === 'unknown_uni' && (
          <section className="bg-amber-50 border-2 border-amber-400 rounded-3xl p-5 shadow-sm flex items-start gap-3">
            <div className="bg-amber-500 text-white p-2 rounded-full shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-amber-900">
                တက္ကသိုလ်စာရင်း မတွေ့ပါ ({scanResult.uniId})
              </h3>
              <p className="text-xs text-amber-800 mt-1">
                အင်တာနက်ဖွင့်ပြီး အပေါ်ညာဘက်မှ Sync ခလုတ်ကို နှိပ်၍ နောက်ဆုံးရ တက္ကသိုလ်စာရင်းကို ရယူပါ။
              </p>
            </div>
          </section>
        )}

        {/* Synced Universities List */}
        <section className="bg-white rounded-3xl shadow-sm border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-600" />
            <h3 className="font-semibold text-slate-800 text-sm">
              Trusted Universities ({registry.length})
            </h3>
          </div>
          {registry.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4 bg-slate-50 rounded-xl">
              တက္ကသိုလ်စာရင်း မရှိသေးပါ။ အင်တာနက်ဖွင့်၍ Sync လုပ်ပါ။
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {registry.map((uni) => (
                <div
                  key={uni.uni_id}
                  className="bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl flex items-center justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">{uni.name}</p>
                    <p className="text-[10px] font-mono text-indigo-600">{uni.uni_id}</p>
                  </div>
                  <span className="text-[10px] bg-emerald-100 text-emerald-700 font-medium px-2 py-0.5 rounded-full">
                    Verified
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}