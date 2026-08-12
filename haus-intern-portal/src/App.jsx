import { Routes, Route } from "react-router-dom";
import AdayBasvuruFormu from "./components/AdayBasvuruFormu";
import GirisEkrani from "./components/GirisEkrani";
import IKPaneli from "./components/IKPaneli";
import GunlukRaporFormu from "./components/GunlukRapor";
import MentorPaneli from "./components/MentorPaneli";
import TopluluAlani from "./components/TopluluAlani";
import StajyerPaneli from "./components/StajyerPaneli";
import SifremiUnuttum from "./components/SifremiUnuttum";
import SifreSifirla from "./components/SifreSifirla";
import SifreDegistir from "./components/SifreDegistir";
import { AuthProvider } from "./context/AuthContext";
import MesajlarSayfasi from "./components/MesajlarSayfasi";
import SablonTasarimi from "./components/SablonTasarimi";
import RaporDuzenle from "./components/RaporDuzenle";

function YakindaSayfasi({ baslik }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#fff8f7]">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-[#281717] mb-2">{baslik}</h1>
        <p className="text-[#5f5e5e]">Bu panel henüz geliştirme aşamasında.</p>
      </div>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<GirisEkrani />} />
        <Route path="/basvuru" element={<AdayBasvuruFormu />} />
        <Route path="/ik" element={<IKPaneli />} />
        <Route path="/stajyer" element={<StajyerPaneli />} />
        <Route path="/mentor" element={<MentorPaneli />} />
        <Route path="/gunluk-rapor" element={<GunlukRaporFormu />} />
        <Route path="/topluluk" element={<TopluluAlani />} />
        <Route path="/topluluk/:stajyerId" element={<TopluluAlani />} />
        <Route path="/sifremi-unuttum" element={<SifremiUnuttum />} />
        <Route path="/sifre-sifirla" element={<SifreSifirla />} />
        <Route path="/hesap-ayarlari" element={<SifreDegistir />} />
        <Route path="/mesajlar" element={<MesajlarSayfasi />} />
        <Route path="/sablon-tasarimi" element={<SablonTasarimi />} />
        <Route path="/rapor-duzenle/:raporId" element={<RaporDuzenle />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
