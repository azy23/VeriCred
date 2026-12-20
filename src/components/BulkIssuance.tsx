import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { QRCodeSVG } from 'qrcode.react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  Printer,
  CheckCircle2,
  AlertCircle,
  Database,
} from 'lucide-react';
import { signCertificate, type SignedQRPayload } from '../utils/crypto';
import { supabase } from '../utils/supabase';

interface BulkRow {
  certId: string;
  studentName: string;
  degree: string;
  gradDate: string;
}

interface BulkIssuanceProps {
  keys: { publicKey: string; privateKey: string } | null;
  uniId: string;
  activeKeyId: string;
  adminEmail?: string;
}

export default function BulkIssuance({
  keys,
  uniId,
  activeKeyId,
  adminEmail,
}: BulkIssuanceProps) {
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [signedList, setSignedList] = useState<SignedQRPayload[]>([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // နမူနာ CSV ဖိုင် Download ပေးခြင်း
  const handleDownloadTemplate = () => {
    const csvContent =
      'certId,studentName,degree,gradDate\n' +
      '2026-CS-0001,Mg Aung Zaw,B.C.Sc (Hons) in Computer Science,2026-12-20\n' +
      '2026-CS-0002,Ma Su Myat Noe,B.C.Tech in Computer Technology,2026-12-20\n';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'VeriCred-Bulk-Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Excel (.xlsx, .xls) သို့မဟုတ် CSV ဖိုင် ဖတ်ခြင်း
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setSignedList([]);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

        const parsed: BulkRow[] = json
          .map((item) => ({
            certId: String(item.certId || '').trim(),
            studentName: String(item.studentName || '').trim(),
            degree: String(item.degree || '').trim(),
            gradDate: String(item.gradDate || '').trim(),
          }))
          .filter((r) => r.certId && r.studentName && r.degree);

        if (parsed.length === 0) {
          setStatusMsg({
            type: 'error',
            text: 'ဖိုင်ထဲတွင် ဒေတာမတွေ့ပါ။ Column နာမည်များ (certId, studentName, degree, gradDate) မှန်မမှန် စစ်ဆေးပါ။',
          });
        } else {
          setRows(parsed);
        }
      } catch {
        setStatusMsg({ type: 'error', text: 'Excel/CSV ဖိုင်ကို ဖတ်၍မရပါ။' });
      } finally {
        if (fileRef.current) fileRef.current.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // အားလုံးကို လက်မှတ်ထိုးပြီး Supabase Database ထဲ သိမ်းခြင်း
  const handleSignAndSaveAll = async () => {
    if (!keys) {
      setStatusMsg({ type: 'error', text: 'ကျေးဇူးပြု၍ အပေါ်တွင် တက္ကသိုလ် Key အရင်ထုတ် (သို့မဟုတ် Import) လုပ်ပါ။' });
      return;
    }
    if (rows.length === 0) return;

    setSaving(true);
    setStatusMsg(null);

    try {
      const generated: SignedQRPayload[] = rows.map((row) =>
        signCertificate(
          {
            uniId: uniId.trim(),
            keyId: activeKeyId,
            certId: row.certId,
            studentName: row.studentName,
            degree: row.degree,
            gradDate: row.gradDate,
          },
          keys.privateKey
        )
      );

      // Supabase issued_certificates Table ထဲသို့ အားလုံး တစ်ပြိုင်တည်း သိမ်းခြင်း
      const dbRecords = generated.map((item) => ({
        cert_id: item.d.certId,
        uni_id: item.d.uniId,
        key_id: activeKeyId,
        student_name: item.d.studentName,
        degree: item.d.degree,
        grad_date: item.d.gradDate,
        signature: item.s,
        issued_by: adminEmail || 'admin',
      }));

      const { error } = await supabase.from('issued_certificates').upsert(dbRecords);

      if (error) {
        setStatusMsg({ type: 'error', text: `Database သိမ်းရာတွင် Error ဖြစ်နေပါသည်: ${error.message}` });
      } else {
        setSignedList(generated);
        setStatusMsg({
          type: 'success',
          text: `ကျောင်းသား (${generated.length}) ဦး၏ ဘွဲ့လက်မှတ် QR များထုတ်ပြီး Database တွင် အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီ။`,
        });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'QR ထုတ်ရာတွင် မမျှော်လင့်သော Error ဖြစ်ပွားပါသည်။' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload & Controls Card */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-5 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-50 p-2.5 rounded-xl text-emerald-600">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Bulk Certificate Issuance (Excel / CSV)</h2>
              <p className="text-sm text-slate-500">
                ကျောင်းသားစာရင်း Excel/CSV ဖိုင်တင်ပြီး တစ်ပြိုင်တည်း QR ထုတ်ကာ Database တွင် သိမ်းဆည်းပါ။
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium px-3.5 py-2.5 rounded-xl transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Sample CSV
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-4 py-2.5 rounded-xl transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload Excel / CSV
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2 border ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Preview Table before Signing */}
        {rows.length > 0 && (
          <div className="space-y-4">
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Cert ID</th>
                    <th className="px-4 py-2.5">Student Name</th>
                    <th className="px-4 py-2.5">Degree</th>
                    <th className="px-4 py-2.5">Grad Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-slate-700">{r.certId}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{r.studentName}</td>
                      <td className="px-4 py-2.5 text-slate-700">{r.degree}</td>
                      <td className="px-4 py-2.5 text-slate-500">{r.gradDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleSignAndSaveAll}
                disabled={saving || !keys}
                className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-medium px-5 py-2.5 rounded-xl transition cursor-pointer"
              >
                <Database className="w-4 h-4" />
                {saving ? 'Signing & Saving...' : `Sign & Save All (${rows.length}) to DB`}
              </button>

              {signedList.length > 0 && (
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium px-5 py-2.5 rounded-xl transition cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print All Certificates ({signedList.length} Pages)
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Printable Bulk Certificates Area */}
      {signedList.length > 0 && (
        <div className="space-y-6 print:space-y-0">
          {signedList.map((payload) => (
            <div
              key={payload.d.certId}
              className="border-2 border-slate-800 rounded-xl p-6 bg-white print:break-after-page print:mb-0"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
                <div className="space-y-3 flex-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md">
                    VERIFIED DIGITAL CREDENTIAL • {payload.d.keyId || payload.d.uniId}
                  </div>
                  <h3 className="text-2xl font-serif font-bold text-slate-900">
                    {payload.d.studentName}
                  </h3>
                  <p className="text-base font-medium text-slate-700">{payload.d.degree}</p>
                  <div className="pt-2 text-xs text-slate-500 space-y-1">
                    <p>Certificate ID: <span className="font-mono text-slate-700">{payload.d.certId}</span></p>
                    <p>Issued Date: <span className="text-slate-700">{payload.d.gradDate}</span></p>
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl shadow-sm border border-slate-200 flex flex-col items-center">
                  <QRCodeSVG value={JSON.stringify(payload)} size={150} level="M" />
                  <span className="text-[10px] font-medium text-slate-500 mt-2">Scan with VeriCred App</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}