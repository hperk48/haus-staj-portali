import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_URL } from "../config";

function SifremiUnuttum() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [mesaj, setMesaj] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMesaj(null);

    if (!email.trim()) {
      setMesaj({ tip: "hata", metin: "Lütfen e-posta adresinizi girin." });
      return;
    }

    setGonderiliyor(true);
    try {
      const response = await axios.post(API_URL + "/api/sifremi-unuttum", {
        email,
      });
      setMesaj({ tip: "basari", metin: response.data.message });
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
                lock_reset
              </span>
            </div>
            <h1
              className="text-xl font-bold"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Şifremi Unuttum
            </h1>
            <p className="text-xs text-white/70 mt-1">
              E-posta adresinizi girin, size sıfırlama bağlantısı gönderelim.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-8 flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#281717] mb-1">
                E-posta Adresi
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9b9b9b] text-[18px]">
                  mail
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@sirket.com"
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
              {gonderiliyor ? "Gönderiliyor..." : "Sıfırlama Bağlantısı Gönder"}
            </button>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c] py-1"
            >
              ← Giriş ekranına dön
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default SifremiUnuttum;
