import { BrowserRouter, Routes, Route } from 'react-router-dom';
import VerifierPWA from './components/VerifierPWA';
import AdminPortal from './components/AdminPortal';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* အများပြည်သူသုံး Offline Verifier PWA */}
        <Route path="/" element={<VerifierPWA />} />

        {/* တက္ကသိုလ်ရုံးသုံး Admin Portal (Login ပါဝင်သည်) */}
        <Route path="/admin" element={<AdminPortal />} />
      </Routes>
    </BrowserRouter>
  );
}