import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { Session } from '@supabase/supabase-js';
import {
  ShieldCheck,
  Key,
  Award,
  Copy,
  Check,
  Printer,
  AlertTriangle,
  RefreshCw,
  LogOut,
  CloudUpload,
  Lock,
  X,
} from 'lucide-react';
import {
  generateUniversityKeys,
  signCertificate,
  type CertificateData,
  type SignedQRPayload,
} from '../utils/crypto';
import { supabase } from '../utils/supabase';

interface ConfirmConfig {
  title: string;
  message: string;
  confirmText: string;
  variant: 'danger' | 'primary';
  onConfirm: () => void;
}

export default function AdminPortal() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Confirm Popup State
  const [confirmModal, setConfirmModal] = useState<ConfirmConfig | null>(null);

  // Login Form States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Issuer States
  const [keys, setKeys] = useState<{ publicKey: string; privateKey: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<'pub' | 'priv' | null>(null);
  const [uniName, setUniName] = useState('University of Yangon');
  const [publishStatus, setPublishStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const [formData, setFormData] = useState<CertificateData>({
    uniId: 'UY-001',
    certId: '2026-CS-0001',
    studentName: 'Mg Aung Zaw',
    degree: 'B.C.Sc (Hons) in Computer Science',
    gradDate: '2026-12-20',
  });

  const [signedPayload, setSignedPayload] = useState<SignedQRPayload | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setLoginError('Email သို့မဟုတ် Password မှားယွင်းနေပါသည်။');
    setLoggingIn(false);
  };

  // ၁။ Logout အတွက် Confirm Popup ဖွင့်ခြင်း
  const requestLogout = () => {
    setConfirmModal({
      title: 'Logout ထွက်မှာ သေချာပါသလား?',
      message: 'Admin Portal မှ ထွက်လိုက်ပါက ယခုထုတ်ထားသော Key များ မျက်နှာပြင်ပေါ်မှ ပျောက်သွားပါမည်။',
      confirmText: 'Logout ထွက်မည်',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmModal(null);
        await supabase.auth.signOut();
      },
    });
  };

  // ၂။ Key အသစ်ထုတ်ရန် Confirm Popup ဖွင့်ခြင်း
  const requestGenerateKeys = () => {
    setConfirmModal({
      title: keys ? 'Key အသစ် ထပ်ထုတ်မှာ သေချာပါသလား?' : 'Key Pair အသစ်ထုတ်မှာ သေချာပါသလား?',
      message: keys
        ? 'Key အသစ်ထုတ်လိုက်ပါက လက်ရှိ Key အဟောင်း ပျောက်သွားပါမည်။ Private Key အဟောင်းကို သိမ်းထားပြီးမှ ဆက်လုပ်ပါ။'
        : 'တက္ကသိုလ်အတွက် Public Key နှင့် Private Key အသစ်တစ်စုံ ထုတ်ယူပါမည်။',
      confirmText: 'Key ထုတ်မည်',
      variant: keys ? 'danger' : 'primary',
      onConfirm: () => {
        setKeys(generateUniversityKeys());
        setSignedPayload(null);
        setPublishStatus('idle');
        setConfirmModal(null);
      },
    });
  };

  // ၃။ Cloud ပေါ် Public Key တင်ရန် Confirm Popup ဖွင့်ခြင်း
  const requestPublishPublicKey = () => {
    if (!keys) return;
    setConfirmModal({
      title: 'Public Key ကို Cloud ပေါ်တင်မှာ သေချာပါသလား?',
      message: `${uniName} (${formData.uniId}) ၏ Public Key ကို Supabase Cloud ပေါ်သို့ တင်ပါမည်။ Verifier App များတွင် ဤ Key အသစ်ဖြင့် စစ်ဆေးသွားပါမည်။`,
      confirmText: 'Cloud ပေါ်တင်မည်',
      variant: 'primary',
      onConfirm: async () => {
        setConfirmModal(null);
        setPublishStatus('saving');
        const { error } = await supabase.from('universities').upsert({
          uni_id: formData.uniId.trim(),
          name: uniName.trim(),
          public_key: keys.publicKey,
          updated_at: new Date().toISOString(),
        });

        if (error) {
          setPublishStatus('error');
        } else {
          setPublishStatus('saved');
          setTimeout(() => setPublishStatus('idle'), 3000);
        }
      },
    });
  };

  // ၄။ ဘွဲ့လက်မှတ် QR ထုတ်ရန် Confirm Popup ဖွင့်ခြင်း
  const requestIssueCertificate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keys) {
      alert('ကျေးဇူးပြု၍ တက္ကသိုလ် Key အရင်ထုတ်ပေးပါ။');
      return;
    }
    setConfirmModal({
      title: 'ဘွဲ့လက်မှတ် QR ထုတ်မှာ သေချာပါသလား?',
      message: `ကျောင်းသားအမည် "${formData.studentName}" (${formData.certId}) အတွက် ဒစ်ဂျစ်တယ်လက်မှတ်ထိုးပြီး QR Code ထုတ်ပေးပါမည်။`,
      confirmText: 'QR ထုတ်မည်',
      variant: 'primary',
      onConfirm: () => {
        setSignedPayload(signCertificate(formData, keys.privateKey));
        setConfirmModal(null);
      },
    });
  };

  const handleCopy = (text: string, type: 'pub' | 'priv') => {
    navigator.clipboard.writeText(text);
    setCopiedKey(type);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-sm">
        Loading VeriCred Admin...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="bg-slate-900 text-emerald-400 w-14 h-14 rounded-2xl flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">VeriCred Admin</h1>
            <p className="text-xs text-slate-500">
              တက္ကသိုလ်ရုံးသုံး ဘွဲ့လက်မှတ်ထုတ်ပေးရေးစနစ် (Authorized Staff Only)
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@vericred.com"
                className="w-full px-4 py-3 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-slate-900 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-slate-900 outline-none"
              />
            </div>

            {loginError && (
              <div className="bg-red-50 text-red-700 text-xs p-3 rounded-xl border border-red-200">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-3 rounded-xl transition cursor-pointer text-sm"
            >
              {loggingIn ? 'Signing in...' : 'Sign In to Admin Portal'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans print:bg-white">
      <header className="bg-slate-900 text-white shadow-md print:hidden">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-500 p-2 rounded-lg">
              <ShieldCheck className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">VeriCred Admin</h1>
              <p className="text-xs text-slate-400">{session.user.email}</p>
            </div>
          </div>
          <button
            onClick={requestLogout}
            className="flex items-center gap-2 text-xs bg-slate-800 hover:bg-red-600/90 text-slate-200 hover:text-white px-3.5 py-2 rounded-xl transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8 print:p-0 print:m-0 print:max-w-none">
        {/* Step 1: University Key Management */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-50 p-2.5 rounded-xl text-indigo-600">
                <Key className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-800">1. University Cryptographic Keys</h2>
                <p className="text-sm text-slate-500">
                  Key ထုတ်ပြီး Public Key ကို Cloud ပေါ်တင်ပါ (Verifier PWA များတွင် Auto-Sync ဖြစ်သွားပါမည်)။
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={requestGenerateKeys}
                className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                {keys ? 'Generate New Keys' : 'Generate Key Pair'}
              </button>
              {keys && (
                <button
                  onClick={requestPublishPublicKey}
                  disabled={publishStatus === 'saving'}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition cursor-pointer"
                >
                  {publishStatus === 'saved' ? <Check className="w-4 h-4" /> : <CloudUpload className="w-4 h-4" />}
                  {publishStatus === 'saving'
                    ? 'Publishing...'
                    : publishStatus === 'saved'
                    ? 'Published to Cloud!'
                    : 'Publish Public Key to Cloud'}
                </button>
              )}
            </div>
          </div>

          {publishStatus === 'error' && (
            <div className="mb-4 bg-red-50 text-red-700 text-xs p-3 rounded-xl border border-red-200">
              Cloud ပေါ်တင်ရာတွင် Error ဖြစ်နေပါသည်။ Supabase Table နှင့် Policy ကို ပြန်စစ်ပါ။
            </div>
          )}

          {keys ? (
            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold uppercase text-emerald-700">Public Key (Cloud ပေါ်တင်ရန်)</span>
                  <button onClick={() => handleCopy(keys.publicKey, 'pub')} className="text-slate-500 hover:text-slate-800 flex items-center gap-1 text-xs cursor-pointer">
                    {copiedKey === 'pub' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'pub' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="font-mono text-xs text-slate-700 break-all bg-white p-2.5 rounded-lg border border-slate-200">
                  {keys.publicKey}
                </p>
              </div>

              <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold uppercase text-amber-800 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Private Key (ရုံးတွင် လျှို့ဝှက်သိမ်းရန်)
                  </span>
                  <button onClick={() => handleCopy(keys.privateKey, 'priv')} className="text-amber-700 hover:text-amber-900 flex items-center gap-1 text-xs cursor-pointer">
                    {copiedKey === 'priv' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'priv' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="font-mono text-xs text-amber-900 break-all bg-white p-2.5 rounded-lg border border-amber-200">
                  {keys.privateKey}
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-sm text-slate-500">
              ဘွဲ့လက်မှတ်မထုတ်မီ <strong>Generate Key Pair</strong> ခလုတ်ကို နှိပ်ပါ။
            </div>
          )}
        </section>

        {/* Step 2: Issuance Form & Certificate Preview */}
        <div className="grid lg:grid-cols-12 gap-8 print:block">
          <section className="lg:col-span-5 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 print:hidden">
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-emerald-50 p-2.5 rounded-xl text-emerald-600">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-800">2. Issue Certificate</h2>
                <p className="text-sm text-slate-500">ကျောင်းသားအချက်အလက် ဖြည့်သွင်းပါ။</p>
              </div>
            </div>

            <form onSubmit={requestIssueCertificate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">University Name</label>
                <input
                  type="text"
                  required
                  value={uniName}
                  onChange={(e) => setUniName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">University ID</label>
                  <input
                    type="text"
                    required
                    value={formData.uniId}
                    onChange={(e) => setFormData({ ...formData, uniId: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Certificate No.</label>
                  <input
                    type="text"
                    required
                    value={formData.certId}
                    onChange={(e) => setFormData({ ...formData, certId: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Student Full Name</label>
                <input
                  type="text"
                  required
                  value={formData.studentName}
                  onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Degree Title</label>
                <input
                  type="text"
                  required
                  value={formData.degree}
                  onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Graduation Date</label>
                <input
                  type="date"
                  required
                  value={formData.gradDate}
                  onChange={(e) => setFormData({ ...formData, gradDate: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!keys}
                className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-medium py-3 rounded-xl transition cursor-pointer mt-2"
              >
                Sign & Generate QR Certificate
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col justify-between print:border-0 print:shadow-none print:p-0">
            {signedPayload ? (
              <div>
                <div className="border-2 border-slate-800 rounded-xl p-6 bg-gradient-to-br from-white to-slate-50">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
                    <div className="space-y-3 flex-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md">
                        VERIFIED DIGITAL CREDENTIAL • {signedPayload.d.uniId}
                      </div>
                      <h3 className="text-2xl font-serif font-bold text-slate-900">
                        {signedPayload.d.studentName}
                      </h3>
                      <p className="text-base font-medium text-slate-700">{signedPayload.d.degree}</p>
                      <div className="pt-2 text-xs text-slate-500 space-y-1">
                        <p>Certificate ID: <span className="font-mono text-slate-700">{signedPayload.d.certId}</span></p>
                        <p>Issued Date: <span className="text-slate-700">{signedPayload.d.gradDate}</span></p>
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-xl shadow-sm border border-slate-200 flex flex-col items-center">
                      <QRCodeSVG value={JSON.stringify(signedPayload)} size={150} level="M" />
                      <span className="text-[10px] font-medium text-slate-500 mt-2">Scan with VeriCred App</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-3 print:hidden">
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-5 py-2.5 rounded-xl transition cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Print Certificate (1 Page)
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl p-6 print:hidden">
                <Award className="w-12 h-12 mb-3 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">ဘွဲ့လက်မှတ် Preview ဤနေရာတွင် ပေါ်လာပါမည်</p>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Reusable Confirmation Modal Popup */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    confirmModal.variant === 'danger'
                      ? 'bg-red-50 text-red-600'
                      : 'bg-indigo-50 text-indigo-600'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{confirmModal.title}</h3>
              </div>
              <button
                onClick={() => setConfirmModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{confirmModal.message}</p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
              >
                မလုပ်တော့ပါ (Cancel)
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className={`px-4 py-2.5 text-sm font-semibold text-white rounded-xl transition cursor-pointer ${
                  confirmModal.variant === 'danger'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}