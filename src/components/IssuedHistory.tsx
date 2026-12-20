import { useState, useEffect } from 'react';
import { History, Search, RefreshCw } from 'lucide-react';
import { supabase, type IssuedCertificateRecord } from '../utils/supabase';

export default function IssuedHistory() {
  const [records, setRecords] = useState<IssuedCertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchHistory = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('issued_certificates')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (!error && data) {
      setRecords(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const filtered = records.filter(
    (r) =>
      r.student_name.toLowerCase().includes(search.toLowerCase()) ||
      r.cert_id.toLowerCase().includes(search.toLowerCase()) ||
      r.degree.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-5 print:hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-50 p-2.5 rounded-xl text-indigo-600">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Issued Certificates History</h2>
            <p className="text-sm text-slate-500">
              Database တွင် သိမ်းဆည်းထားသော ဘွဲ့လက်မှတ်မှတ်တမ်းများ ({records.length})
            </p>
          </div>
        </div>
        <button
          onClick={fetchHistory}
          className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium px-3.5 py-2 rounded-xl transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="ကျောင်းသားအမည်၊ လက်မှတ်အမှတ် သို့မဟုတ် ဘွဲ့အမည်ဖြင့် ရှာရန်..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
        />
      </div>

      {loading ? (
        <p className="text-center py-8 text-sm text-slate-500">Loading history...</p>
      ) : filtered.length === 0 ? (
        <p className="text-center py-8 text-sm text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          မှတ်တမ်းမတွေ့သေးပါ။
        </p>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Cert ID</th>
                <th className="px-4 py-3">Student Name</th>
                <th className="px-4 py-3">Degree</th>
                <th className="px-4 py-3">Key ID</th>
                <th className="px-4 py-3">Grad Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.cert_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-medium text-indigo-700">{r.cert_id}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{r.student_name}</td>
                  <td className="px-4 py-3 text-slate-700">{r.degree}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{r.key_id}</td>
                  <td className="px-4 py-3 text-slate-500">{r.grad_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}