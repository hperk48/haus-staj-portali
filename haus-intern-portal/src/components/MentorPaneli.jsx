import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import BildirimZili from "./BildirimZili";
import ProfilFotoYukleyici from "./ProfilFotoYukleyici";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config";

function MentorPaneli() {
  const navigate = useNavigate();
  const { mentorId, yetkiHeader, cikisYap } = useAuth();
  const [aktifSekme, setAktifSekme] = useState(
    () => localStorage.getItem("mentorAktifSekme") || "dashboard",
  );

  // ----- Rapor Onayları state'leri -----
  const [raporlar, setRaporlar] = useState([]);
  const [seciliRapor, setSeciliRapor] = useState(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [islemMesaji, setIslemMesaji] = useState(null);
  const [revizeModuAcik, setRevizeModuAcik] = useState(false);
  const [revizyonNotu, setRevizyonNotu] = useState("");
  const [islemYapiliyor, setIslemYapiliyor] = useState(false);

  // ----- Dashboard state'leri -----
  const [istatistik, setIstatistik] = useState(null);
  const [istatistikYukleniyor, setIstatistikYukleniyor] = useState(true);
  const [istatistikHata, setIstatistikHata] = useState("");

  // ----- Görev Atama Modalı state'leri -----
  const [gorevModaliAcikStajyer, setGorevModaliAcikStajyer] = useState(null);
  const [modalGorevler, setModalGorevler] = useState([]);
  const [modalGorevlerYukleniyor, setModalGorevlerYukleniyor] = useState(false);
  const [yeniGorevBaslik, setYeniGorevBaslik] = useState("");
  const [yeniGorevAciklama, setYeniGorevAciklama] = useState("");
  const [gorevOlusturuluyor, setGorevOlusturuluyor] = useState(false);
  const [gorevHatasi, setGorevHatasi] = useState("");
  const [gorevOnaylaniyorId, setGorevOnaylaniyorId] = useState(null);
  const [profil, setProfil] = useState(null);
  const [formTelefon, setFormTelefon] = useState("");
  const [profilKaydediliyor, setProfilKaydediliyor] = useState(false);
  const [profilMesaj, setProfilMesaj] = useState(null);
  const [stajyerArama, setStajyerArama] = useState("");

  useEffect(() => {
    if (!mentorId) {
      navigate("/");
      return;
    }
    profilGetir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentorId, navigate, token]);

  const raporlariGetir = async (id) => {
    setYukleniyor(true);
    try {
      const response = await fetch(`${API_URL}/api/raporlar/bekleyen/${id}`, {
        headers: yetkiHeader(),
      });
      if (!response.ok) throw new Error("Raporlar getirilemedi.");
      const data = await response.json();
      setRaporlar(data);
      if (data.length > 0) {
        setSeciliRapor((onceki) =>
          onceki
            ? data.find((r) => r.RaporID === onceki.RaporID) || data[0]
            : data[0],
        );
      } else {
        setSeciliRapor(null);
      }
    } catch (err) {
      setHata("Raporlar yüklenirken bir hata oluştu.");
    } finally {
      setYukleniyor(false);
    }
  };

  const istatistikleriGetir = async () => {
    setIstatistikYukleniyor(true);
    setIstatistikHata("");
    try {
      const response = await fetch(API_URL + "/api/mentor/istatistikler", {
        headers: yetkiHeader(),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "İstatistikler getirilemedi.");
      setIstatistik(data);
    } catch (err) {
      setIstatistikHata(err.message);
    } finally {
      setIstatistikYukleniyor(false);
    }
  };

  const profilGetir = async () => {
    try {
      const response = await fetch(API_URL + "/api/mentor/profil", {
        headers: yetkiHeader(),
      });
      const data = await response.json();
      if (response.ok) {
        setProfil(data);
        setFormTelefon(data.Telefon || "");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleProfilKaydet = async (e) => {
    e.preventDefault();
    setProfilKaydediliyor(true);
    setProfilMesaj(null);
    try {
      const response = await fetch(API_URL + "/api/mentor/profil", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({ telefon: formTelefon }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kaydedilemedi.");
      setProfilMesaj({ tip: "basari", metin: data.message });
      await profilGetir();
    } catch (err) {
      setProfilMesaj({ tip: "hata", metin: err.message });
    } finally {
      setProfilKaydediliyor(false);
    }
  };

  const modalGorevleriGetir = async (stajyerId) => {
    setModalGorevlerYukleniyor(true);
    try {
      const response = await fetch(
        `${API_URL}/api/mentor/gorevler/${stajyerId}`,
        { headers: yetkiHeader() },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Görevler getirilemedi.");
      setModalGorevler(data);
    } catch (err) {
      console.error(err);
    } finally {
      setModalGorevlerYukleniyor(false);
    }
  };

  const handleGorevModaliniAc = (stajyer) => {
    setGorevModaliAcikStajyer(stajyer);
    setYeniGorevBaslik("");
    setYeniGorevAciklama("");
    setGorevHatasi("");
    modalGorevleriGetir(stajyer.StajyerID);
  };

  const handleGorevOlustur = async (e) => {
    e.preventDefault();
    setGorevHatasi("");

    if (!yeniGorevBaslik.trim()) {
      setGorevHatasi("Görev başlığı zorunludur.");
      return;
    }

    setGorevOlusturuluyor(true);
    try {
      const response = await fetch(API_URL + "/api/mentor/gorev-olustur", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({
          stajyerId: gorevModaliAcikStajyer.StajyerID,
          baslik: yeniGorevBaslik,
          aciklama: yeniGorevAciklama,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Görev oluşturulamadı.");

      setYeniGorevBaslik("");
      setYeniGorevAciklama("");
      await modalGorevleriGetir(gorevModaliAcikStajyer.StajyerID);
    } catch (err) {
      setGorevHatasi(err.message);
    } finally {
      setGorevOlusturuluyor(false);
    }
  };

  const handleGorevOnayla = async (gorevId) => {
    setGorevOnaylaniyorId(gorevId);
    try {
      const response = await fetch(API_URL + "/api/mentor/gorev-onayla", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({ gorevId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Görev onaylanamadı.");

      await modalGorevleriGetir(gorevModaliAcikStajyer.StajyerID);
      await istatistikleriGetir();
    } catch (err) {
      setGorevHatasi(err.message);
    } finally {
      setGorevOnaylaniyorId(null);
    }
  };

  useEffect(() => {
    if (!mentorId) return;
    if (aktifSekme === "raporlar") {
      raporlariGetir(mentorId);
    } else if (aktifSekme === "dashboard") {
      istatistikleriGetir();
    }
  }, [mentorId, aktifSekme]);

  useEffect(() => {
    localStorage.setItem("mentorAktifSekme", aktifSekme);
  }, [aktifSekme]);

  const handleCikisYap = () => {
    cikisYap();
    navigate("/");
  };

  const handleOnayla = async () => {
    if (!seciliRapor) return;
    setIslemYapiliyor(true);
    setIslemMesaji(null);
    try {
      const response = await fetch(API_URL + "/api/rapor-onayla", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({
          raporId: seciliRapor.RaporID,
          mentorId,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "İşlem başarısız.");

      setIslemMesaji({ tip: "basari", metin: "Rapor onaylandı." });
      await raporlariGetir(mentorId);
    } catch (err) {
      setIslemMesaji({ tip: "hata", metin: err.message });
    } finally {
      setIslemYapiliyor(false);
    }
  };

  const handleRevizeIste = async () => {
    if (!seciliRapor || !revizyonNotu.trim()) return;
    setIslemYapiliyor(true);
    setIslemMesaji(null);
    try {
      const response = await fetch(API_URL + "/api/rapor-revize-iste", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({
          raporId: seciliRapor.RaporID,
          mentorId,
          revizyonNotu,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "İşlem başarısız.");

      setIslemMesaji({ tip: "basari", metin: "Revizyon talebi gönderildi." });
      setRevizeModuAcik(false);
      setRevizyonNotu("");
      await raporlariGetir(mentorId);
    } catch (err) {
      setIslemMesaji({ tip: "hata", metin: err.message });
    } finally {
      setIslemYapiliyor(false);
    }
  };

  if (!mentorId) {
    return null;
  }

  const filtreliStajyerListesi =
    istatistik?.stajyerListesi?.filter((s) => {
      const arama = stajyerArama.toLowerCase();
      return (
        s.AdSoyad.toLowerCase().includes(arama) ||
        s.Departman.toLowerCase().includes(arama)
      );
    }) || [];

  return (
    <div className="min-h-screen flex bg-[var(--color-bg-page)]">
      {/* Sidebar */}
      <nav className="w-64 h-screen fixed left-0 top-0 bg-[var(--color-bg-sidebar)] flex flex-col py-6 px-4 z-50">
        <div className="mb-8 px-3">
          <span
            className="text-xl font-bold text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            HAUS Portal
          </span>
          <p className="text-xs text-white/50 mt-1 tracking-wide">
            Mentor Paneli
          </p>
        </div>
        <ul className="flex-1 space-y-1.5">
          <li>
            <a
              className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-200 ${
                aktifSekme === "dashboard"
                  ? "bg-[var(--color-brand)] text-white shadow-lg shadow-[var(--color-brand)]/20"
                  : "text-white/60 hover:bg-white/5 hover:text-white/90"
              }`}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setAktifSekme("dashboard");
              }}
            >
              <span className="material-symbols-outlined text-[20px]">
                dashboard
              </span>
              Dashboard
            </a>
          </li>
          <li>
            <a
              className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-200 ${
                aktifSekme === "raporlar"
                  ? "bg-[var(--color-brand)] text-white shadow-lg shadow-[var(--color-brand)]/20"
                  : "text-white/60 hover:bg-white/5 hover:text-white/90"
              }`}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setAktifSekme("raporlar");
              }}
            >
              <span className="material-symbols-outlined text-[20px]">
                verified_user
              </span>
              Rapor Onayları
              {raporlar.length > 0 && (
                <span className="ml-auto bg-white/20 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {raporlar.length}
                </span>
              )}
            </a>
          </li>
          <li>
            <a
              className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-200 ${
                aktifSekme === "profil"
                  ? "bg-[var(--color-brand)] text-white shadow-lg shadow-[var(--color-brand)]/20"
                  : "text-white/60 hover:bg-white/5 hover:text-white/90"
              }`}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setAktifSekme("profil");
              }}
            >
              <span className="material-symbols-outlined text-[20px]">
                person
              </span>
              Profilim
            </a>
          </li>
        </ul>
      </nav>

      {/* Ana içerik */}
      <main className="ml-64 flex-1 flex flex-col min-h-screen">
        <header
          className="fixed top-0 left-64 right-0 h-16 bg-[var(--color-bg-card)] flex items-center px-8 z-40"
          style={{ boxShadow: "var(--shadow-sm)" }}
        >
          <span
            className="text-lg font-bold tracking-tight text-[var(--color-text-primary)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            HAUS CENTRIFUGE TECHNOLOGIES
          </span>
        </header>

        <div className="mt-16 p-8 flex-1">
          <div className="flex items-center justify-between mb-6">
            <h1
              className="text-2xl font-bold text-[var(--color-text-primary)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {aktifSekme === "dashboard"
                ? "Mentor Dashboard"
                : aktifSekme === "profil"
                  ? "Profilim"
                  : "Günlük Rapor Onayı"}
            </h1>
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate("/mesajlar")}
                className="text-sm font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-brand)] transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[18px]">
                  chat
                </span>
                Mesajlar
              </button>

              <button
                onClick={() => navigate("/topluluk")}
                className="text-sm font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-brand)] transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[18px]">
                  groups
                </span>
                Topluluk
              </button>
              <BildirimZili />
              <button
                onClick={handleCikisYap}
                className="text-sm font-semibold text-[var(--color-brand)] hover:underline"
              >
                Çıkış Yap
              </button>
            </div>
          </div>

          {aktifSekme === "dashboard" && (
            <>
              {istatistikYukleniyor && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="bg-[var(--color-bg-card)] rounded-2xl p-5 h-[104px] animate-pulse"
                      style={{ boxShadow: "var(--shadow-sm)" }}
                    >
                      <div className="h-3 w-20 bg-[var(--color-bg-subtle)] rounded mb-3" />
                      <div className="h-8 w-14 bg-[var(--color-bg-subtle)] rounded" />
                    </div>
                  ))}
                </div>
              )}
              {istatistikHata && (
                <div className="bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] border border-[var(--color-danger-border)] rounded-xl px-4 py-3 text-sm">
                  {istatistikHata}
                </div>
              )}

              {!istatistikYukleniyor && !istatistikHata && istatistik && (
                <div className="flex flex-col gap-6">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div
                      className="bg-[var(--color-bg-card)] rounded-2xl p-5 flex flex-col gap-3"
                      style={{ boxShadow: "var(--shadow-sm)" }}
                    >
                      <div className="w-10 h-10 rounded-full bg-[var(--color-bg-subtle)] flex items-center justify-center">
                        <span className="material-symbols-outlined text-[20px] text-[var(--color-brand)]">
                          groups
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide">
                          Toplam Stajyerim
                        </span>
                        <p
                          className="text-3xl font-bold text-[var(--color-text-primary)] mt-1"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {istatistik.stajyerSayilari.toplam}
                        </p>
                      </div>
                    </div>

                    <div
                      className="bg-[var(--color-bg-card)] rounded-2xl p-5 flex flex-col gap-3"
                      style={{ boxShadow: "var(--shadow-sm)" }}
                    >
                      <div className="w-10 h-10 rounded-full bg-[var(--color-success-bg)] flex items-center justify-center">
                        <span className="material-symbols-outlined text-[20px] text-[var(--color-success-text)]">
                          person_check
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide">
                          Aktif
                        </span>
                        <p
                          className="text-3xl font-bold text-[var(--color-success-text)] mt-1"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {istatistik.stajyerSayilari.aktif}
                        </p>
                      </div>
                    </div>

                    <div
                      className="bg-[var(--color-bg-card)] rounded-2xl p-5 flex flex-col gap-3"
                      style={{ boxShadow: "var(--shadow-sm)" }}
                    >
                      <div className="w-10 h-10 rounded-full bg-[var(--color-warning-bg)] flex items-center justify-center">
                        <span className="material-symbols-outlined text-[20px] text-[var(--color-warning-text)]">
                          hourglass_empty
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide">
                          Bekleyen Rapor
                        </span>
                        <p
                          className="text-3xl font-bold text-[var(--color-warning-text)] mt-1"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {istatistik.raporSayilari.bekleyen}
                        </p>
                      </div>
                    </div>

                    <div
                      className="bg-[var(--color-bg-card)] rounded-2xl p-5 flex flex-col gap-3"
                      style={{ boxShadow: "var(--shadow-sm)" }}
                    >
                      <div className="w-10 h-10 rounded-full bg-[var(--color-bg-subtle)] flex items-center justify-center">
                        <span className="material-symbols-outlined text-[20px] text-[var(--color-brand)]">
                          schedule
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide">
                          Ortalama Onay Süresi
                        </span>
                        <p
                          className="text-3xl font-bold text-[var(--color-text-primary)] mt-1"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {istatistik.ortalamaOnaySuresiSaat !== null
                            ? `${istatistik.ortalamaOnaySuresiSaat} sa`
                            : "—"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h2
                      className="text-base font-bold text-[var(--color-text-primary)] mb-4"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Stajyerlerim
                    </h2>
                    <div className="relative mb-4">
                      <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-[18px]">
                        search
                      </span>
                      <input
                        type="text"
                        value={stajyerArama}
                        onChange={(e) => setStajyerArama(e.target.value)}
                        placeholder="Ad soyad veya departmana göre ara..."
                        className="w-full bg-[var(--color-bg-page)] rounded-full pl-11 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
                      />
                    </div>
                    {filtreliStajyerListesi.length === 0 ? (
                      <div
                        className="bg-[var(--color-bg-card)] rounded-2xl p-8 text-center"
                        style={{ boxShadow: "var(--shadow-sm)" }}
                      >
                        <p className="text-sm text-[var(--color-text-muted)]">
                          Henüz size atanmış bir stajyer yok.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {filtreliStajyerListesi.map((s) => {
                          const baslangicHarfleri = s.AdSoyad.split(" ")
                            .map((k) => k[0])
                            .join("")
                            .toUpperCase();

                          return (
                            <div
                              key={s.StajyerID}
                              className="bg-[var(--color-bg-card)] rounded-2xl p-5 flex flex-col gap-4 transition-transform hover:-translate-y-0.5"
                              style={{ boxShadow: "var(--shadow-sm)" }}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[var(--color-brand)] to-[var(--color-brand-hover)] text-white flex items-center justify-center text-sm font-bold shrink-0">
                                    {baslangicHarfleri}
                                  </div>
                                  <div>
                                    <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                                      {s.AdSoyad}
                                    </p>
                                    <p className="text-xs text-[var(--color-text-muted)]">
                                      {s.Departman}
                                    </p>
                                  </div>
                                </div>
                                {s.Durum === "Aktif" ? (
                                  <span className="text-[10px] font-semibold text-[var(--color-success-text)] bg-[var(--color-success-bg)] px-2 py-0.5 rounded-full">
                                    Aktif
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-semibold text-[var(--color-text-muted)] bg-[var(--color-bg-subtle)] px-2 py-0.5 rounded-full">
                                    Pasif
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between pt-3 border-t border-[var(--color-border)]/40">
                                <div>
                                  <p className="text-[10px] text-[var(--color-text-muted)] uppercase tracking-wide">
                                    Son Rapor
                                  </p>
                                  <p className="text-xs font-semibold text-[var(--color-text-primary)] mt-0.5">
                                    {s.SonRaporDurumu || "Henüz rapor yok"}
                                  </p>
                                </div>
                                <button
                                  onClick={() => handleGorevModaliniAc(s)}
                                  className="px-3 py-1.5 bg-[var(--color-bg-subtle)] text-[var(--color-brand)] rounded-full text-xs font-semibold hover:bg-[var(--color-brand)] hover:text-white transition-colors"
                                >
                                  Görevler
                                </button>
                              </div>

                              {s.ToplamGorev > 0 && (
                                <div>
                                  <div className="flex items-center justify-between text-[10px] text-[var(--color-text-muted)] mb-1">
                                    <span>Görev İlerlemesi</span>
                                    <span className="font-semibold">
                                      {s.TamamlananGorev}/{s.ToplamGorev}
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-[var(--color-bg-subtle)] rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-[var(--color-success-text)] rounded-full transition-all"
                                      style={{
                                        width: `${(s.TamamlananGorev / s.ToplamGorev) * 100}%`,
                                      }}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {aktifSekme === "raporlar" && (
            <>
              {islemMesaji && (
                <div
                  className={`mb-4 px-4 py-3 rounded-lg text-sm border-l-4 ${
                    islemMesaji.tip === "basari"
                      ? "bg-[#eafaf1] text-[#1e7e42] border-[#4caf50]"
                      : "bg-[#fdecea] text-[#c0392b] border-[#f44336]"
                  }`}
                >
                  {islemMesaji.metin}
                </div>
              )}

              {yukleniyor && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                  <div className="xl:col-span-3 flex flex-col gap-2">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="bg-white rounded-2xl shadow-sm p-3 h-14 animate-pulse"
                      />
                    ))}
                  </div>
                </div>
              )}
              {hata && <p className="text-sm text-[#c0392b]">{hata}</p>}

              {!yukleniyor && !hata && raporlar.length === 0 && (
                <div className="bg-white rounded-2xl shadow-sm p-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-[var(--color-success-bg)] flex items-center justify-center mx-auto mb-4">
                    <span className="material-symbols-outlined text-[32px] text-[var(--color-success-text)]">
                      task_alt
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#281717]">
                    Her şey güncel!
                  </p>
                  <p className="text-xs text-[#5f5e5e] mt-1">
                    Şu anda onay bekleyen bir rapor bulunmuyor.
                  </p>
                </div>
              )}

              {!yukleniyor && raporlar.length > 0 && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                  {/* Sol Panel: Bekleyen Raporlar Listesi */}
                  <div className="xl:col-span-3">
                    <h3 className="text-sm font-semibold text-[#5f5e5e] mb-3 px-2">
                      Bekleyen Raporlar ({raporlar.length})
                    </h3>
                    <div className="bg-white rounded-2xl shadow-sm p-2 flex flex-col gap-1 max-h-[600px] overflow-y-auto">
                      {raporlar.map((r) => {
                        const secili = seciliRapor?.RaporID === r.RaporID;
                        return (
                          <button
                            key={r.RaporID}
                            onClick={() => {
                              setSeciliRapor(r);
                              setRevizeModuAcik(false);
                              setIslemMesaji(null);
                            }}
                            className={`flex items-center gap-3 p-3 rounded-xl text-left transition-all ${
                              secili
                                ? "bg-[var(--color-brand)] shadow-sm"
                                : "hover:bg-[var(--color-bg-subtle)]"
                            }`}
                          >
                            <div
                              className={`w-10 h-10 rounded-full flex flex-col items-center justify-center leading-none shrink-0 ${
                                secili ? "bg-white/20" : "bg-[#fcdbda]"
                              }`}
                            >
                              <span
                                className={`text-[10px] font-bold ${secili ? "text-white" : "text-[#281717]"}`}
                              >
                                {new Date(r.Tarih).toLocaleDateString("tr-TR", {
                                  day: "2-digit",
                                })}
                              </span>
                              <span
                                className={`text-[8px] uppercase ${secili ? "text-white/80" : "text-[#5f5e5e]"}`}
                              >
                                {new Date(r.Tarih).toLocaleDateString("tr-TR", {
                                  month: "short",
                                })}
                              </span>
                            </div>
                            <span
                              className={`text-sm font-medium truncate ${secili ? "text-white" : "text-[#281717]"}`}
                            >
                              {r.AdSoyad}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sağ Panel: Rapor Detayı */}
                  {seciliRapor && (
                    <div className="xl:col-span-9 flex flex-col gap-6">
                      {/* Stajyer Bilgi Kartı */}
                      <div className="bg-white rounded-2xl shadow-sm p-6 flex items-center gap-6">
                        <div className="w-16 h-16 rounded-full bg-[#b1002c] text-white flex items-center justify-center text-lg font-bold">
                          {seciliRapor.AdSoyad.split(" ")
                            .map((k) => k[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-[#281717]">
                            {seciliRapor.AdSoyad}
                          </h3>
                          <p className="text-sm text-[#5f5e5e] mt-1">
                            {seciliRapor.Departman} Departmanı -{" "}
                            {seciliRapor.Bolum} Stajyeri
                          </p>
                        </div>
                      </div>

                      {/* Rapor İçeriği */}
                      <div className="bg-white rounded-2xl shadow-sm p-6 flex flex-col gap-5">
                        <div className="flex items-center justify-between border-b border-[#f0e0e0] pb-3">
                          <div className="flex items-center gap-2 text-[#281717]">
                            <span className="material-symbols-outlined">
                              calendar_today
                            </span>
                            <span className="font-semibold">
                              {new Date(seciliRapor.Tarih).toLocaleDateString(
                                "tr-TR",
                                {
                                  day: "2-digit",
                                  month: "long",
                                  year: "numeric",
                                },
                              )}{" "}
                              - Günlük Rapor
                            </span>
                          </div>
                          <span className="bg-[#f5f5f5] text-[#5f5e5e] px-3 py-1 rounded text-xs font-semibold">
                            Beklemede
                          </span>
                        </div>

                        <div className="flex flex-col gap-2">
                          <label className="text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">
                            Dün Ne Yaptı?
                          </label>
                          <div
                            className="bg-[#fdf2f2] p-4 rounded-lg border border-[#f0e0e0] text-sm text-[#281717] min-h-[60px]"
                            dangerouslySetInnerHTML={{
                              __html: seciliRapor.DunNeYapildi,
                            }}
                          />
                        </div>

                        <div className="flex flex-col gap-2">
                          <label className="text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">
                            Bugün Ne Yapacak?
                          </label>
                          <div
                            className="bg-[#fdf2f2] p-4 rounded-lg border border-[#f0e0e0] text-sm text-[#281717] min-h-[60px]"
                            dangerouslySetInnerHTML={{
                              __html: seciliRapor.BugunNeYapiyor,
                            }}
                          />
                        </div>

                        {seciliRapor.EngelVarMi && (
                          <div className="flex flex-col gap-2">
                            <label className="text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">
                              Engeli Var Mı?
                            </label>
                            <div
                              className="bg-[#fdf2f2] p-4 rounded-lg border border-[#f0e0e0] text-sm text-[#281717] min-h-[40px]"
                              dangerouslySetInnerHTML={{
                                __html: seciliRapor.EngelVarMi,
                              }}
                            />
                          </div>
                        )}

                        {/* Revize Notu Girişi (açılır) */}
                        {revizeModuAcik && (
                          <div className="flex flex-col gap-2 border-t border-[#f0e0e0] pt-4">
                            <label className="text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">
                              Revizyon Notu
                            </label>
                            <textarea
                              value={revizyonNotu}
                              onChange={(e) => setRevizyonNotu(e.target.value)}
                              rows={3}
                              placeholder="Stajyere ne düzeltmesi gerektiğini yazın..."
                              className="border border-[#e6bdbc] rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                            />
                          </div>
                        )}

                        {/* Aksiyon Butonları */}
                        <div className="flex justify-end gap-3 pt-2">
                          {!revizeModuAcik ? (
                            <button
                              onClick={() => setRevizeModuAcik(true)}
                              className="px-5 py-2.5 rounded-lg text-sm font-semibold border-2 border-[#b1002c] text-[#b1002c] hover:bg-[#fdf2f2] transition-colors"
                            >
                              Revize İste
                            </button>
                          ) : (
                            <button
                              onClick={() => setRevizeModuAcik(false)}
                              className="px-5 py-2.5 rounded-lg text-sm font-semibold border-2 border-[#e6bdbc] text-[#5f5e5e] hover:bg-[#fdf2f2] transition-colors"
                            >
                              Vazgeç
                            </button>
                          )}

                          {revizeModuAcik ? (
                            <button
                              onClick={handleRevizeIste}
                              disabled={islemYapiliyor || !revizyonNotu.trim()}
                              className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#b1002c] text-white hover:bg-[#920022] transition-colors disabled:opacity-50"
                            >
                              {islemYapiliyor
                                ? "Gönderiliyor..."
                                : "Revizyon Talebini Gönder"}
                            </button>
                          ) : (
                            <button
                              onClick={handleOnayla}
                              disabled={islemYapiliyor}
                              className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#b1002c] text-white hover:bg-[#920022] transition-colors disabled:opacity-50"
                            >
                              {islemYapiliyor ? "İşleniyor..." : "Onayla"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {aktifSekme === "profil" && profil && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 flex flex-col gap-6">
                <div className="bg-gradient-to-br from-[#3f2b2b] to-[#150f0f] text-white rounded-2xl p-6 flex items-center gap-5">
                  <ProfilFotoYukleyici
                    fotoYolu={profil.ProfilFotografi}
                    adSoyad={profil.AdSoyad}
                    boyut="w-20 h-20"
                    onYuklendi={profilGetir}
                  />
                  <div>
                    <p
                      className="text-lg font-bold"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {profil.AdSoyad}
                    </p>
                    <p className="text-sm text-white/70 mt-0.5">
                      {profil.Email}
                    </p>
                    <span className="inline-block mt-2 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/15">
                      {profil.Departman}
                    </span>
                  </div>
                </div>

                <div
                  className="bg-[var(--color-bg-card)] rounded-2xl p-6"
                  style={{ boxShadow: "var(--shadow-sm)" }}
                >
                  <h3
                    className="text-sm font-bold text-[var(--color-text-primary)] mb-4"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    Hesap Bilgileri
                  </h3>
                  <div className="flex flex-col divide-y divide-[var(--color-border)]/40 mb-4">
                    <div className="flex items-center gap-3 py-3">
                      <span className="material-symbols-outlined text-[18px] text-[var(--color-brand)]">
                        mail
                      </span>
                      <div>
                        <p className="text-[10px] text-[var(--color-text-muted)] uppercase tracking-wide">
                          E-posta
                        </p>
                        <p className="text-sm text-[var(--color-text-primary)]">
                          {profil.Email}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 py-3">
                      <span className="material-symbols-outlined text-[18px] text-[var(--color-brand)]">
                        apartment
                      </span>
                      <div>
                        <p className="text-[10px] text-[var(--color-text-muted)] uppercase tracking-wide">
                          Departman
                        </p>
                        <p className="text-sm text-[var(--color-text-primary)]">
                          {profil.Departman}
                        </p>
                      </div>
                    </div>
                  </div>

                  <form
                    onSubmit={handleProfilKaydet}
                    className="flex flex-col gap-3 pt-2 border-t border-[var(--color-border)]/40"
                  >
                    {profilMesaj && (
                      <div
                        className={`px-3 py-2 rounded-lg text-xs ${
                          profilMesaj.tip === "basari"
                            ? "bg-[var(--color-success-bg)] text-[var(--color-success-text)]"
                            : "bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]"
                        }`}
                      >
                        {profilMesaj.metin}
                      </div>
                    )}

                    <div className="max-w-xs">
                      <label className="block text-xs font-semibold text-[var(--color-text-muted)] mb-1">
                        Telefon
                      </label>
                      <input
                        type="text"
                        value={formTelefon}
                        onChange={(e) => setFormTelefon(e.target.value)}
                        className="w-full border border-[var(--color-border-input)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={profilKaydediliyor}
                      className="self-start px-5 py-2 rounded-full text-sm font-semibold bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-white transition-colors disabled:opacity-50"
                    >
                      {profilKaydediliyor ? "Kaydediliyor..." : "Kaydet"}
                    </button>
                  </form>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <div
                  className="bg-[var(--color-bg-card)] rounded-2xl p-5"
                  style={{ boxShadow: "var(--shadow-sm)" }}
                >
                  <div className="w-10 h-10 rounded-full bg-[var(--color-bg-subtle)] flex items-center justify-center mb-3">
                    <span className="material-symbols-outlined text-[20px] text-[var(--color-brand)]">
                      lock
                    </span>
                  </div>
                  <h3
                    className="text-sm font-bold text-[var(--color-text-primary)] mb-1"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    Hesap Güvenliği
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)] mb-4">
                    Şifreni değiştirmek istersen Hesap Ayarları sayfasına git.
                  </p>
                  <button
                    onClick={() => navigate("/hesap-ayarlari")}
                    className="w-full px-4 py-2 rounded-full text-sm font-semibold border-2 border-[var(--color-brand)] text-[var(--color-brand)] hover:bg-[var(--color-bg-subtle)] transition-colors"
                  >
                    Şifremi Değiştir
                  </button>
                </div>

                {istatistik && (
                  <div className="bg-gradient-to-br from-[var(--color-brand)] to-[#7a0020] text-white rounded-2xl p-5">
                    <span className="material-symbols-outlined text-[24px] mb-2 block">
                      groups
                    </span>
                    <p
                      className="text-2xl font-bold"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {istatistik.stajyerSayilari.toplam}
                    </p>
                    <p className="text-xs text-white/80">
                      stajyeriniz bulunuyor
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Görev Atama Modalı */}
      {gorevModaliAcikStajyer && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-6"
          onClick={() => setGorevModaliAcikStajyer(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#e6bdbc]">
              <h3 className="text-sm font-semibold text-[#281717]">
                {gorevModaliAcikStajyer.AdSoyad} — Görevler
              </h3>
              <button
                onClick={() => setGorevModaliAcikStajyer(null)}
                className="text-[#5f5e5e] hover:text-[#281717] transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">
                  close
                </span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {modalGorevlerYukleniyor ? (
                <p className="text-sm text-[#5f5e5e]">Görevler yükleniyor...</p>
              ) : modalGorevler.length === 0 ? (
                <p className="text-sm text-[#5f5e5e]">
                  Bu stajyere henüz görev atanmamış.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-[#f0e0e0]">
                  {modalGorevler.map((g) => {
                    const tamamlandi = g.Durum === "Tamamlandı";
                    const onayBekliyor = g.Durum === "Onay Bekliyor";

                    return (
                      <div
                        key={g.GorevID}
                        className="py-3 flex items-start gap-2"
                      >
                        <span
                          className={`mt-0.5 text-[16px] material-symbols-outlined ${
                            tamamlandi
                              ? "text-[#1e7e42]"
                              : onayBekliyor
                                ? "text-[#b26a00]"
                                : "text-[#e6bdbc]"
                          }`}
                        >
                          {tamamlandi
                            ? "check_circle"
                            : onayBekliyor
                              ? "hourglass_empty"
                              : "radio_button_unchecked"}
                        </span>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p
                              className={`text-sm font-semibold ${
                                tamamlandi
                                  ? "text-[#9b9b9b] line-through"
                                  : "text-[#281717]"
                              }`}
                            >
                              {g.Baslik}
                            </p>
                            {onayBekliyor && (
                              <button
                                onClick={() => handleGorevOnayla(g.GorevID)}
                                disabled={gorevOnaylaniyorId === g.GorevID}
                                className="shrink-0 px-2.5 py-1 bg-[#1e7e42] hover:bg-[#166534] text-white rounded-full text-[10px] font-semibold transition-colors disabled:opacity-50"
                              >
                                {gorevOnaylaniyorId === g.GorevID
                                  ? "..."
                                  : "Onayla"}
                              </button>
                            )}
                          </div>
                          {g.Aciklama && (
                            <p className="text-xs text-[#5f5e5e] mt-1">
                              {g.Aciklama}
                            </p>
                          )}
                          {(onayBekliyor || tamamlandi) && g.TamamlamaNotu && (
                            <div className="mt-2 bg-[#fdf2f2] border border-[#e6bdbc] rounded-lg p-2">
                              <p className="text-[10px] font-semibold text-[#5f5e5e] uppercase mb-1">
                                Stajyer Notu
                              </p>
                              <p className="text-xs text-[#281717]">
                                {g.TamamlamaNotu}
                              </p>
                            </div>
                          )}
                          {(onayBekliyor || tamamlandi) &&
                            g.TamamlamaDosyaYolu && (
                              <a
                                href={`${API_URL}/${g.TamamlamaDosyaYolu.replace(/\\/g, "/")}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-[#b1002c] hover:underline"
                              >
                                <span className="material-symbols-outlined text-[14px]">
                                  attach_file
                                </span>
                                Ekli dosyayı görüntüle
                              </a>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <form
              onSubmit={handleGorevOlustur}
              className="border-t border-[#e6bdbc] p-5 flex flex-col gap-3"
            >
              <h4 className="text-xs font-semibold text-[#281717]">
                Yeni Görev Ata
              </h4>

              {gorevHatasi && (
                <div className="bg-[#fdecea] text-[#c0392b] border border-[#f5c2c0] rounded-lg px-3 py-2 text-xs">
                  {gorevHatasi}
                </div>
              )}

              <input
                type="text"
                value={yeniGorevBaslik}
                onChange={(e) => setYeniGorevBaslik(e.target.value)}
                placeholder="Görev başlığı"
                className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
              />
              <textarea
                value={yeniGorevAciklama}
                onChange={(e) => setYeniGorevAciklama(e.target.value)}
                rows={2}
                placeholder="Açıklama (opsiyonel)"
                className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
              />
              <button
                type="submit"
                disabled={gorevOlusturuluyor}
                className="w-full px-4 py-2 bg-[#b1002c] hover:bg-[#920022] text-white rounded-md text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {gorevOlusturuluyor ? "Ekleniyor..." : "Görev Ekle"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default MentorPaneli;
