import { BrowserRouter, Routes, Route } from 'react-router-dom';
import VerifierPWA from './components/VerifierPWA';
import TrustedUniversities from './components/TrustedUniversities';
import AdminPortal from './components/AdminPortal';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* အများပြည်သူသုံး Offline QR Scanner PWA */}
        <Route path="/" element={<VerifierPWA />} />

        {/* Trusted Universities သီးသန့်စာမျက်နှာ */}
        <Route path="/universities" element={<TrustedUniversities />} />

        {/* တက္ကသိုလ်ရုံးသုံး Admin Portal (Login ပါဝင်သည်) */}
        <Route path="/admin" element={<AdminPortal />} />
      </Routes>
    </BrowserRouter>
  );
}