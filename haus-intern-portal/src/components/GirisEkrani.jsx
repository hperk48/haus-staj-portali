import heroGorseli from "../assets/hero-fabrika.jpg";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import hausLogo from "../assets/haus-logo.png";
import axios from "axios";
import TemaDegistirici from "./TemaDegistirici";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config";

function GirisEkrani() {
  const navigate = useNavigate();
  const { girisYap } = useAuth();
  const [aktifRol, setAktifRol] = useState("aday");
  const [email, setEmail] = useState("");
  const [sifre, setSifre] = useState("");

  const [girisHatasi, setGirisHatasi] = useState("");
  const [girisYapiliyor, setGirisYapiliyor] = useState(false);
  // Giriş başarılı olduğunda (Örn: /api/login response sonrası)

  const handleGiris = async (e) => {
    e.preventDefault();
    setGirisHatasi("");
    setGirisYapiliyor(true);

    try {
      const response = await axios.post(`${API_URL}/api/login`, {
        email,
        sifre,
      });

      const { token, rol, stajyerId, mentorId } = response.data;

      // Context üzerinden giriş yap — hem state hem localStorage otomatik güncellenir
      girisYap({ token, rol, stajyerId, mentorId });

      // Role göre yönlendir
      // Role göre yönlendir
      let hedefSayfa = "/";
      if (rol === "IK") {
        hedefSayfa = "/ik";
      } else if (rol === "Mentor") {
        hedefSayfa = "/mentor";
      } else if (rol === "Stajyer") {
        hedefSayfa = "/stajyer";
      }

      navigate(hedefSayfa);
      // Panelin doğru hesapla, sıfırdan (eski verisi kalmadan) yüklenmesi için kısa bir gecikmeyle yenile
      setTimeout(() => window.location.reload(), 100);
    } catch (err) {
      setGirisHatasi(
        err.response?.data?.error || "Giriş sırasında bir hata oluştu.",
      );
    } finally {
      setGirisYapiliyor(false);
    }
  };

  const tabButtonClass = (rol) =>
    `flex-1 py-2 px-2 rounded-[4px] text-[12px] font-semibold text-center transition-all ${
      aktifRol === rol
        ? "bg-[var(--color-brand)] text-white shadow-sm"
        : "text-white/80 hover:text-white"
    }`;

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[var(--color-bg-page)] relative">
      {/* Tema değiştirici, sağ üstte sabit */}
      <div className="absolute top-4 right-4 z-10">
        <TemaDegistirici />
      </div>

      {/* Sol görsel panel (sadece geniş ekranlarda) */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[var(--color-bg-sidebar)]">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${heroGorseli})`,
          }}
        />
        <div className="absolute inset-0 bg-[var(--color-bg-sidebar)]/70 mix-blend-multiply" />
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--color-bg-sidebar)]/40 to-transparent" />
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white px-12">
          <h2 className="text-4xl font-bold tracking-tight mb-3 leading-tight">
            HAUS Centrifuge Technologies
          </h2>
          <p className="text-white/70 text-lg leading-relaxed max-w-md">
            Staj Yönetim ve Takip Portalı
          </p>
        </div>
      </div>

      {/* Sağ form paneli */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-10 overflow-y-auto">
        <div className="w-full max-w-sm space-y-6 text-center">
          <div className="flex justify-center mb-2">
            <div className="bg-white rounded-2xl p-3">
              <img
                alt="HAUS Logo"
                src={hausLogo}
                className="h-40 w-auto object-contain mix-blend-multiply"
              />
            </div>
          </div>

          <div>
            <h1 className="text-[24px] font-semibold text-[var(--color-text-primary)] mb-1">
              Hoş Geldiniz
            </h1>
            <p className="text-[14px] text-[var(--color-text-muted)] mb-5">
              Devam etmek için hesabınıza giriş yapın.
            </p>

            {/* Rol sekmeleri */}
            <div className="flex p-1 bg-[var(--color-bg-sidebar)] rounded-[8px] w-full mb-5 shadow-sm">
              <button
                type="button"
                className={tabButtonClass("aday")}
                onClick={() => setAktifRol("aday")}
              >
                Aday
              </button>
              <button
                type="button"
                className={tabButtonClass("stajyer-mentor")}
                onClick={() => setAktifRol("stajyer-mentor")}
              >
                Stajyer-Mentor
              </button>
              <button
                type="button"
                className={tabButtonClass("ik")}
                onClick={() => setAktifRol("ik")}
              >
                İK
              </button>
            </div>
          </div>

          {/* Aday sekmesi: giriş yerine başvuru yönlendirmesi */}
          {aktifRol === "aday" ? (
            <div className="space-y-4">
              <p className="text-[14px] text-[var(--color-text-muted)]">
                Henüz bir hesabınız yok mu? Staj başvurunuzu yaparak sürece
                başlayabilirsiniz. Başvurunuz İK tarafından onaylandıktan sonra
                size özel giriş bilgileriniz e-posta ile iletilecektir.
              </p>
              <button
                type="button"
                onClick={() => navigate("/basvuru")}
                className="w-full bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-white font-semibold py-3 rounded-[8px] shadow-sm active:scale-[0.98] transition-all flex justify-center items-center gap-2"
              >
                Stajyer Başvurusu Yap
                <span className="material-symbols-outlined text-[18px]">
                  arrow_forward
                </span>
              </button>
            </div>
          ) : (
            /* Stajyer-Mentor / İK sekmesi: normal giriş formu */
            <form onSubmit={handleGiris} className="space-y-4">
              <div>
                <label
                  className="block text-[12px] font-semibold text-[var(--color-text-primary)] mb-1"
                  htmlFor="email"
                >
                  E-posta Adresi
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-[20px]">
                    mail
                  </span>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@sirket.com"
                    className="w-full pl-10 pr-3 py-2.5 border border-[var(--color-border-input)] rounded-[6px] focus:ring-2 focus:ring-[var(--color-brand)] focus:border-[var(--color-brand)] outline-none text-[15px] text-[var(--color-text-primary)] bg-[var(--color-bg-card)] transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  className="block text-[12px] font-semibold text-[var(--color-text-primary)] mb-1"
                  htmlFor="sifre"
                >
                  Şifre
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-[20px]">
                    lock
                  </span>
                  <input
                    id="sifre"
                    type="password"
                    value={sifre}
                    onChange={(e) => setSifre(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-3 py-2.5 border border-[var(--color-border-input)] rounded-[6px] focus:ring-2 focus:ring-[var(--color-brand)] focus:border-[var(--color-brand)] outline-none text-[15px] text-[var(--color-text-primary)] bg-[var(--color-bg-card)] transition-all"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-[var(--color-border-input)] text-[var(--color-brand)]"
                  />
                  <span className="text-[13px] text-[var(--color-text-muted)]">
                    Beni Hatırla
                  </span>
                </label>
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/sifremi-unuttum");
                  }}
                  className="text-[13px] font-semibold text-[var(--color-brand)] hover:underline"
                >
                  Şifremi Unuttum
                </a>
              </div>

              {girisHatasi && (
                <div className="bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] border border-[var(--color-danger-border)] rounded-lg px-4 py-3 text-sm">
                  {girisHatasi}
                </div>
              )}

              <button
                type="submit"
                disabled={girisYapiliyor}
                className="w-full bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-white font-semibold py-3 rounded-[8px] shadow-sm active:scale-[0.98] transition-all flex justify-center items-center gap-2 mt-2 disabled:opacity-50"
              >
                {girisYapiliyor ? "Giriş yapılıyor..." : "Giriş Yap"}
                <span className="material-symbols-outlined text-[18px]">
                  arrow_forward
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default GirisEkrani;
