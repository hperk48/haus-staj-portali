import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_URL } from "../config";

function SifreDegistir() {
  const navigate = useNavigate();
  const [mevcutSifre, setMevcutSifre] = useState("");
  const [yeniSifre, setYeniSifre] = useState("");
  const [yeniSifreTekrar, setYeniSifreTekrar] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [mesaj, setMesaj] = useState(null);

  const rolDenAnaSayfa = () => {
    const rol = localStorage.getItem("rol");
    if (rol === "IK") return "/ik";
    if (rol === "Mentor") return "/mentor";
    if (rol === "Stajyer") return "/stajyer";
    return "/";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMesaj(null);

    if (!mevcutSifre || !yeniSifre || !yeniSifreTekrar) {
      setMesaj({ tip: "hata", metin: "Tüm alanlar zorunludur." });
      return;
    }
    if (yeniSifre.length < 6) {
      setMesaj({
        tip: "hata",
        metin: "Yeni şifre en az 6 karakter olmalıdır.",
      });
      return;
    }
    if (yeniSifre !== yeniSifreTekrar) {
      setMesaj({ tip: "hata", metin: "Yeni şifreler eşleşmiyor." });
      return;
    }

    setGonderiliyor(true);
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        API_URL + "/api/sifre-degistir",
        { mevcutSifre, yeniSifre },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setMesaj({ tip: "basari", metin: response.data.message });
      setMevcutSifre("");
      setYeniSifre("");
      setYeniSifreTekrar("");
    } catch (err) {
      setMesaj({
        tip: "hata",
        metin: err.response?.data?.error || "Bir hata oluştu, tekrar deneyin.",
      });
    } finally {
      setGonderiliyor(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f5f4] flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-8 py-8 bg-gradient-to-br from-[#3f2b2b] to-[#150f0f] text-white text-center">
            <div className="w-14 h-14 rounded-full bg-white/15 flex items-center justify-center mx-auto mb-3">
              <span className="material-symbols-outlined text-[26px]">
                password
              </span>
            </div>
            <h1
              className="text-xl font-bold"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Hesap Ayarları
            </h1>
            <p className="text-xs text-white/70 mt-1">
              Şifrenizi buradan güncelleyebilirsiniz.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-8 flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#281717] mb-1">
                Mevcut Şifre
              </label>
              <input
                type="password"
                value={mevcutSifre}
                onChange={(e) => setMevcutSifre(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-[#e2dfde] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b1002c] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#281717] mb-1">
                Yeni Şifre
              </label>
              <input
                type="password"
                value={yeniSifre}
                onChange={(e) => setYeniSifre(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-[#e2dfde] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b1002c] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#281717] mb-1">
                Yeni Şifre (Tekrar)
              </label>
              <input
                type="password"
                value={yeniSifreTekrar}
                onChange={(e) => setYeniSifreTekrar(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-[#e2dfde] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b1002c] text-sm"
              />
            </div>

            {mesaj && (
              <div
                className={`px-4 py-3 rounded-lg text-sm border-l-4 ${
                  mesaj.tip === "basari"
                    ? "bg-[#eafaf1] text-[#1e7e42] border-[#4caf50]"
                    : "bg-[#fdecea] text-[#c0392b] border-[#f44336]"
                }`}
              >
                {mesaj.metin}
              </div>
            )}

            <button
              type="submit"
              disabled={gonderiliyor}
              className="w-full bg-[#b1002c] hover:bg-[#920022] text-white font-semibold py-2.5 rounded-full transition-all hover:-translate-y-0.5 disabled:opacity-50"
            >
              {gonderiliyor ? "Kaydediliyor..." : "Şifreyi Güncelle"}
            </button>

            <button
              type="button"
              onClick={() => navigate(rolDenAnaSayfa())}
              className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c] py-1"
            >
              ← Geri Dön
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default SifreDegistir;
