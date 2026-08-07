import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { API_URL } from "../config";

function SifreSifirla() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [yeniSifre, setYeniSifre] = useState("");
  const [yeniSifreTekrar, setYeniSifreTekrar] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [mesaj, setMesaj] = useState(null);
  const [basariliMi, setBasariliMi] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMesaj(null);

    if (!token) {
      setMesaj({
        tip: "hata",
        metin: "Geçersiz bağlantı. Lütfen tekrar sıfırlama isteği oluşturun.",
      });
      return;
    }
    if (yeniSifre.length < 6) {
      setMesaj({ tip: "hata", metin: "Şifre en az 6 karakter olmalıdır." });
      return;
    }
    if (yeniSifre !== yeniSifreTekrar) {
      setMesaj({ tip: "hata", metin: "Şifreler eşleşmiyor." });
      return;
    }

    setGonderiliyor(true);
    try {
      const response = await axios.post(API_URL + "/api/sifre-sifirla", {
        token,
        yeniSifre,
      });
      setMesaj({ tip: "basari", metin: response.data.message });
      setBasariliMi(true);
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
                {basariliMi ? "check_circle" : "key"}
              </span>
            </div>
            <h1
              className="text-xl font-bold"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Yeni Şifre Belirle
            </h1>
            <p className="text-xs text-white/70 mt-1">
              Hesabınız için yeni bir şifre girin.
            </p>
          </div>

          <div className="p-8">
            {!basariliMi ? (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#281717] mb-1">
                    Yeni Şifre
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9b9b9b] text-[18px]">
                      lock
                    </span>
                    <input
                      type="password"
                      value={yeniSifre}
                      onChange={(e) => setYeniSifre(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-3 py-2.5 border border-[#e2dfde] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b1002c] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#281717] mb-1">
                    Yeni Şifre (Tekrar)
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9b9b9b] text-[18px]">
                      lock
                    </span>
                    <input
                      type="password"
                      value={yeniSifreTekrar}
                      onChange={(e) => setYeniSifreTekrar(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-3 py-2.5 border border-[#e2dfde] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b1002c] text-sm"
                    />
                  </div>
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
              </form>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="bg-[#eafaf1] text-[#1e7e42] border-l-4 border-[#4caf50] px-4 py-3 rounded-lg text-sm">
                  {mesaj.metin}
                </div>
                <button
                  onClick={() => navigate("/")}
                  className="w-full bg-[#b1002c] hover:bg-[#920022] text-white font-semibold py-2.5 rounded-full transition-all hover:-translate-y-0.5"
                >
                  Giriş Yap
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default SifreSifirla;
