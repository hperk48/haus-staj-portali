import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config";
import ProfilFotoYukleyici from "./ProfilFotoYukleyici";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

function IKPaneli() {
  const navigate = useNavigate();
  const { yetkiHeader, cikisYap } = useAuth();
  const [aktifSekme, setAktifSekme] = useState(
    () => localStorage.getItem("ikAktifSekme") || "basvurular",
  );
  // ----- Bekleyen Başvurular state'leri -----
  const [basvurular, setBasvurular] = useState([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [onaylaniyor, setOnaylaniyor] = useState(null);
  const [reddediliyor, setReddediliyor] = useState(null);
  const [sonucMesaji, setSonucMesaji] = useState(null);

  // ----- Kullanıcı Yönetimi state'leri -----
  const [kullanicilar, setKullanicilar] = useState([]);
  const [kullanicilarYukleniyor, setKullanicilarYukleniyor] = useState(true);
  const [kullanicilarHata, setKullanicilarHata] = useState("");
  const [silinenKullaniciId, setSilinenKullaniciId] = useState(null);
  const [adSoyad, setAdSoyad] = useState("");
  const [yeniEmail, setYeniEmail] = useState("");
  const [yeniSifre, setYeniSifre] = useState("");
  const [yeniRol, setYeniRol] = useState("Mentor");
  const [yeniDepartman, setYeniDepartman] = useState("");
  const [olusturuluyor, setOlusturuluyor] = useState(false);
  const [kullaniciMesaj, setKullaniciMesaj] = useState(null);

  // ----- İstatistikler state'leri -----
  const [istatistik, setIstatistik] = useState(null);
  const [istatistikYukleniyor, setIstatistikYukleniyor] = useState(true);
  const [istatistikHata, setIstatistikHata] = useState("");

  // ----- Mentor Atama state'leri -----
  const [atamaStajyerler, setAtamaStajyerler] = useState([]);
  const [atamaMentorler, setAtamaMentorler] = useState([]);
  const [atamaYukleniyor, setAtamaYukleniyor] = useState(true);
  const [atamaHata, setAtamaHata] = useState("");
  const [atanıyorId, setAtanıyorId] = useState(null);
  const [atamaMesaj, setAtamaMesaj] = useState(null);
  const [seciliMentorlar, setSeciliMentorlar] = useState({});

  // ----- Arama state'leri -----
  const [basvuruArama, setBasvuruArama] = useState("");
  const [atamaArama, setAtamaArama] = useState("");
  const [kullaniciArama, setKullaniciArama] = useState("");

  // ----- Excel Dışa Aktarma state'leri -----
  const [excelIndiriliyor, setExcelIndiriliyor] = useState(false);
  const [excelHata, setExcelHata] = useState("");

  // ----- Toplu Kullanıcı Ekleme state'leri -----
  const [topluExcelDosyasi, setTopluExcelDosyasi] = useState(null);
  const [topluYukleniyor, setTopluYukleniyor] = useState(false);
  const [topluSonuc, setTopluSonuc] = useState(null);
  const [topluHata, setTopluHata] = useState("");

  // ----- Profilim state'leri -----
  const [ikProfil, setIkProfil] = useState(null);

  // ----- Toplu Duyuru state'leri -----
  const [duyuruMesaji, setDuyuruMesaji] = useState("");
  const [duyuruGonderiliyor, setDuyuruGonderiliyor] = useState(false);
  const [duyuruSonucMesaji, setDuyuruSonucMesaji] = useState(null);

  // ----- CV Önizleme state'leri -----
  const [onizlenenCvUrl, setOnizlenenCvUrl] = useState(null);

  useEffect(() => {
    const basvurulariGetir = async () => {
      try {
        const response = await fetch(API_URL + "/api/basvurular/bekleyen", {
          headers: yetkiHeader(),
        });
        if (!response.ok) {
          throw new Error("Başvurular getirilemedi.");
        }
        const data = await response.json();
        setBasvurular(data);
      } catch (err) {
        console.error(err);
        setHata("Başvurular yüklenirken bir hata oluştu.");
      } finally {
        setYukleniyor(false);
      }
    };

    basvurulariGetir();
  }, []);

  const kullanicilariGetir = async () => {
    setKullanicilarYukleniyor(true);
    setKullanicilarHata("");
    try {
      const response = await fetch(API_URL + "/api/ik/kullanicilar", {
        headers: yetkiHeader(),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Kullanıcılar getirilemedi.");
      setKullanicilar(data);
    } catch (err) {
      setKullanicilarHata(err.message);
    } finally {
      setKullanicilarYukleniyor(false);
    }
  };

  const handleKullaniciSil = async (kullaniciId, adSoyad) => {
    if (
      !window.confirm(
        `${adSoyad} adlı hesabı kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`,
      )
    ) {
      return;
    }

    setSilinenKullaniciId(kullaniciId);
    try {
      const response = await fetch(
        `${API_URL}/api/ik/kullanici/${kullaniciId}`,
        {
          method: "DELETE",
          headers: yetkiHeader(),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Hesap silinemedi.");

      await kullanicilariGetir();
    } catch (err) {
      alert(err.message);
    } finally {
      setSilinenKullaniciId(null);
    }
  };

  const istatistikleriGetir = async () => {
    setIstatistikYukleniyor(true);
    setIstatistikHata("");
    try {
      const response = await fetch(API_URL + "/api/ik/istatistikler", {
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

  const atamaVerileriniGetir = async () => {
    setAtamaYukleniyor(true);
    setAtamaHata("");
    try {
      const [stajyerRes, mentorRes] = await Promise.all([
        fetch(API_URL + "/api/ik/stajyerler", {
          headers: yetkiHeader(),
        }),
        fetch(API_URL + "/api/ik/mentorler", {
          headers: yetkiHeader(),
        }),
      ]);
      const stajyerData = await stajyerRes.json();
      const mentorData = await mentorRes.json();

      if (!stajyerRes.ok)
        throw new Error(stajyerData.error || "Stajyerler getirilemedi.");
      if (!mentorRes.ok)
        throw new Error(mentorData.error || "Mentörler getirilemedi.");

      setAtamaStajyerler(stajyerData);
      setAtamaMentorler(mentorData);
    } catch (err) {
      setAtamaHata(err.message);
    } finally {
      setAtamaYukleniyor(false);
    }
  };

  const mentorAta = async (stajyerId, mentorId) => {
    setAtanıyorId(stajyerId);
    setAtamaMesaj(null);
    try {
      const response = await fetch(API_URL + "/api/ik/mentor-ata", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({ stajyerId, mentorId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Mentor atanamadı.");

      setAtamaMesaj({ tip: "basari", metin: data.message });
      setSeciliMentorlar((prev) => {
        const yeni = { ...prev };
        delete yeni[stajyerId];
        return yeni;
      });
      await atamaVerileriniGetir();
    } catch (err) {
      setAtamaMesaj({ tip: "hata", metin: err.message });
    } finally {
      setAtanıyorId(null);
    }
  };

  const handleExcelIndir = async () => {
    setExcelIndiriliyor(true);
    setExcelHata("");
    try {
      const response = await fetch(API_URL + "/api/ik/excel-rapor", {
        headers: yetkiHeader(),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Excel raporu indirilemedi.");
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      const bugunTarihi = new Date().toISOString().split("T")[0];
      link.setAttribute("download", `HAUS_Stajyer_Raporu_${bugunTarihi}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setExcelHata(err.message);
    } finally {
      setExcelIndiriliyor(false);
    }
  };

  const handleTopluDosyaSec = (e) => {
    setTopluExcelDosyasi(e.target.files[0] || null);
    setTopluSonuc(null);
    setTopluHata("");
  };

  const handleTopluYukle = async () => {
    if (!topluExcelDosyasi) return;
    setTopluYukleniyor(true);
    setTopluHata("");
    setTopluSonuc(null);
    try {
      const formData = new FormData();
      formData.append("excel", topluExcelDosyasi);

      const response = await fetch(API_URL + "/api/ik/toplu-kullanici-ekle", {
        method: "POST",
        headers: yetkiHeader(),
        body: formData,
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Yükleme başarısız oldu.");

      setTopluSonuc(data);
      setTopluExcelDosyasi(null);
      await kullanicilariGetir();
    } catch (err) {
      setTopluHata(err.message);
    } finally {
      setTopluYukleniyor(false);
    }
  };

  const handleDuyuruGonder = async (e) => {
    e.preventDefault();
    setDuyuruSonucMesaji(null);

    if (!duyuruMesaji.trim()) {
      setDuyuruSonucMesaji({ tip: "hata", metin: "Duyuru mesajı boş olamaz." });
      return;
    }

    setDuyuruGonderiliyor(true);
    try {
      const response = await fetch(API_URL + "/api/ik/toplu-duyuru", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({ mesaj: duyuruMesaji }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Duyuru gönderilemedi.");

      setDuyuruSonucMesaji({
        tip: "basari",
        metin: `${data.message} (${data.ulasilanKisiSayisi} stajyer)`,
      });
      setDuyuruMesaji("");
    } catch (err) {
      setDuyuruSonucMesaji({ tip: "hata", metin: err.message });
    } finally {
      setDuyuruGonderiliyor(false);
    }
  };

  const handleCikisYap = () => {
    cikisYap();
    navigate("/");
  };

  const ikProfiliGetir = async () => {
    try {
      const response = await fetch(API_URL + "/api/ik/profil", {
        headers: yetkiHeader(),
      });
      const data = await response.json();
      if (response.ok) setIkProfil(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (aktifSekme === "kullanicilar") {
      kullanicilariGetir();
    } else if (aktifSekme === "istatistikler") {
      istatistikleriGetir();
    } else if (aktifSekme === "mentoratama") {
      atamaVerileriniGetir();
    } else if (aktifSekme === "profil") {
      ikProfiliGetir();
    }
  }, [aktifSekme]);

  useEffect(() => {
    localStorage.setItem("ikAktifSekme", aktifSekme);
  }, [aktifSekme]);

  const basvuruOnayla = async (stajyerId) => {
    setOnaylaniyor(stajyerId);
    setSonucMesaji(null);
    try {
      const response = await fetch(API_URL + "/api/basvuru-onayla", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({ stajyerId }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Onaylama işlemi başarısız oldu.");
      }

      setSonucMesaji({
        tip: "basari",
        metin: `${data.email} onaylandı. Geçici şifre: ${data.geciciSifre}`,
      });

      setBasvurular((prev) => prev.filter((b) => b.StajyerID !== stajyerId));
    } catch (err) {
      setSonucMesaji({ tip: "hata", metin: err.message });
    } finally {
      setOnaylaniyor(null);
    }
  };

  const basvuruReddet = async (stajyerId) => {
    if (!window.confirm("Bu başvuruyu reddetmek istediğinize emin misiniz?")) {
      return;
    }

    setReddediliyor(stajyerId);
    setSonucMesaji(null);
    try {
      const response = await fetch(API_URL + "/api/basvuru-reddet", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({ stajyerId }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Reddetme işlemi başarısız oldu.");
      }

      setSonucMesaji({ tip: "basari", metin: "Başvuru reddedildi." });
      setBasvurular((prev) => prev.filter((b) => b.StajyerID !== stajyerId));
    } catch (err) {
      setSonucMesaji({ tip: "hata", metin: err.message });
    } finally {
      setReddediliyor(null);
    }
  };

  const handleKullaniciOlustur = async (e) => {
    e.preventDefault();
    setKullaniciMesaj(null);

    if (!adSoyad.trim() || !yeniEmail.trim() || !yeniSifre.trim()) {
      setKullaniciMesaj({ tip: "hata", metin: "Tüm alanlar zorunludur." });
      return;
    }
    if (yeniSifre.length < 6) {
      setKullaniciMesaj({
        tip: "hata",
        metin: "Şifre en az 6 karakter olmalıdır.",
      });
      return;
    }
    if (yeniRol === "Mentor" && !yeniDepartman.trim()) {
      setKullaniciMesaj({
        tip: "hata",
        metin: "Mentor için departman zorunludur.",
      });
      return;
    }

    setOlusturuluyor(true);
    try {
      const response = await fetch(API_URL + "/api/ik/kullanici-olustur", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...yetkiHeader(),
        },
        body: JSON.stringify({
          adSoyad,
          email: yeniEmail,
          sifre: yeniSifre,
          rol: yeniRol,
          departman: yeniDepartman,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Hesap oluşturulamadı.");

      setKullaniciMesaj({ tip: "basari", metin: data.message });
      setAdSoyad("");
      setYeniEmail("");
      setYeniSifre("");
      setYeniRol("Mentor");
      setYeniDepartman("");
      await kullanicilariGetir();
    } catch (err) {
      setKullaniciMesaj({ tip: "hata", metin: err.message });
    } finally {
      setOlusturuluyor(false);
    }
  };

  const enBuyukDepartmanAdet =
    istatistik?.departmanDagilimi?.length > 0
      ? Math.max(...istatistik.departmanDagilimi.map((d) => d.adet))
      : 0;

  const filtreliBasvurular = basvurular.filter((b) => {
    const arama = basvuruArama.toLowerCase();
    return (
      b.AdSoyad.toLowerCase().includes(arama) ||
      b.Universite.toLowerCase().includes(arama) ||
      b.Bolum.toLowerCase().includes(arama) ||
      b.Departman.toLowerCase().includes(arama)
    );
  });

  const filtreliAtamaStajyerler = atamaStajyerler.filter((s) => {
    const arama = atamaArama.toLowerCase();
    return (
      s.AdSoyad.toLowerCase().includes(arama) ||
      s.Departman.toLowerCase().includes(arama)
    );
  });

  const filtreliKullanicilar = kullanicilar.filter((k) =>
    k.Email.toLowerCase().includes(kullaniciArama.toLowerCase()),
  );

  return (
    <div className="min-h-screen flex bg-[#f7f5f4]">
      {/* Sidebar */}
      <nav className="w-64 h-screen fixed left-0 top-0 bg-[#150f0f] flex flex-col py-6 px-4 z-50">
        <div className="mb-8 px-2">
          <span
            className="text-xl font-bold text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            HAUS Portal
          </span>
          <p className="text-xs text-white/60 mt-1">Industrial Admin</p>
        </div>
        <ul className="flex-1 space-y-2">
          <li>
            <a
              className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-200 ${
                aktifSekme === "istatistikler"
                  ? "bg-[#b1002c] text-white shadow-lg shadow-[#b1002c]/20"
                  : "text-white/60 hover:bg-white/5 hover:text-white/90"
              }`}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setAktifSekme("istatistikler");
              }}
            >
              <span className="material-symbols-outlined text-[20px]">
                dashboard
              </span>
              İstatistikler
            </a>
          </li>
          <li>
            <a
              className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-200 ${
                aktifSekme === "basvurular"
                  ? "bg-[#b1002c] text-white shadow-lg shadow-[#b1002c]/20"
                  : "text-white/60 hover:bg-white/5 hover:text-white/90"
              }`}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setAktifSekme("basvurular");
              }}
            >
              <span className="material-symbols-outlined text-[20px]">
                verified_user
              </span>
              Bekleyen Başvurular
            </a>
          </li>
          <li>
            <a
              className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-200 ${
                aktifSekme === "mentoratama"
                  ? "bg-[#b1002c] text-white shadow-lg shadow-[#b1002c]/20"
                  : "text-white/60 hover:bg-white/5 hover:text-white/90"
              }`}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setAktifSekme("mentoratama");
              }}
            >
              <span className="material-symbols-outlined text-[20px]">
                supervisor_account
              </span>
              Mentor Atama
            </a>
          </li>
          <li>
            <a
              className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-200 ${
                aktifSekme === "kullanicilar"
                  ? "bg-[#b1002c] text-white shadow-lg shadow-[#b1002c]/20"
                  : "text-white/60 hover:bg-white/5 hover:text-white/90"
              }`}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setAktifSekme("kullanicilar");
              }}
            >
              <span className="material-symbols-outlined text-[20px]">
                manage_accounts
              </span>
              Kullanıcı Yönetimi
            </a>
          </li>
          <li>
            <a
              className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-200 ${
                aktifSekme === "duyuru"
                  ? "bg-[#b1002c] text-white shadow-lg shadow-[#b1002c]/20"
                  : "text-white/60 hover:bg-white/5 hover:text-white/90"
              }`}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setAktifSekme("duyuru");
              }}
            >
              <span className="material-symbols-outlined text-[20px]">
                campaign
              </span>
              Duyuru Gönder
            </a>
          </li>
          <li>
            <a
              className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-200 ${
                aktifSekme === "profil"
                  ? "bg-[#b1002c] text-white shadow-lg shadow-[#b1002c]/20"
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
        <header className="fixed top-0 left-64 right-0 h-16 bg-white shadow-sm flex items-center justify-between px-8 z-40">
          <span
            className="text-lg font-bold tracking-tight text-[#281717]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            HAUS CENTRIFUGE TECHNOLOGIES
          </span>
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/mesajlar")}
              className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c] transition-colors flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[18px]">
                chat
              </span>
              Mesajlar
            </button>
            <button
              onClick={() => navigate("/topluluk")}
              className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c] transition-colors flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[18px]">
                groups
              </span>
              Topluluk
            </button>
            <button
              onClick={() => navigate("/hesap-ayarlari")}
              className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c] hover:underline"
            >
              Hesap Ayarları
            </button>
            <button
              onClick={handleCikisYap}
              className="text-sm font-semibold text-[#b1002c] hover:underline"
            >
              Çıkış Yap
            </button>
          </div>
        </header>

        <div className="mt-16 p-8 flex-1">
          {aktifSekme === "istatistikler" && (
            <>
              <div className="flex items-start justify-between mb-1">
                <h1 className="text-2xl font-semibold text-[#281717]">
                  Genel İstatistikler
                </h1>
                <button
                  onClick={handleExcelIndir}
                  disabled={excelIndiriliyor}
                  className="flex items-center gap-2 px-4 py-2 bg-[#1e7e42] hover:bg-[#166534] text-white rounded-md text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    download
                  </span>
                  {excelIndiriliyor ? "Hazırlanıyor..." : "Excel Olarak İndir"}
                </button>
              </div>
              <p className="text-sm text-[#5f5e5e] mb-6">
                Staj programının genel durumuna dair özet bilgiler.
              </p>
              {excelHata && (
                <div className="bg-[#fdecea] text-[#c0392b] border border-[#f5c2c0] rounded-lg px-4 py-3 text-sm mb-4">
                  {excelHata}
                </div>
              )}

              {istatistikYukleniyor && (
                <p className="text-sm text-[#5f5e5e]">
                  İstatistikler yükleniyor...
                </p>
              )}
              {istatistikHata && (
                <div className="bg-[#fdecea] text-[#c0392b] border border-[#f5c2c0] rounded-lg px-4 py-3 text-sm">
                  {istatistikHata}
                </div>
              )}

              {!istatistikYukleniyor && !istatistikHata && istatistik && (
                <div className="flex flex-col gap-6">
                  {/* Stajyer Sayı Kartları */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl shadow-sm p-5">
                      <span className="text-xs font-semibold text-[#5f5e5e] uppercase">
                        Toplam Stajyer
                      </span>
                      <p className="text-3xl font-bold text-[#281717] mt-2">
                        {istatistik.stajyerSayilari.toplam}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl shadow-sm p-5">
                      <span className="text-xs font-semibold text-[#5f5e5e] uppercase">
                        Aktif
                      </span>
                      <p className="text-3xl font-bold text-[#1e7e42] mt-2">
                        {istatistik.stajyerSayilari.aktif}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl shadow-sm p-5">
                      <span className="text-xs font-semibold text-[#5f5e5e] uppercase">
                        Pasif
                      </span>
                      <p className="text-3xl font-bold text-[#5f5e5e] mt-2">
                        {istatistik.stajyerSayilari.pasif}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl shadow-sm p-5">
                      <span className="text-xs font-semibold text-[#5f5e5e] uppercase">
                        Onay Bekleyen
                      </span>
                      <p className="text-3xl font-bold text-[#b26a00] mt-2">
                        {istatistik.stajyerSayilari.onayBekleyen}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Departman Dağılımı — Pasta Grafiği */}
                    <div className="bg-white rounded-2xl shadow-sm p-6">
                      <h3 className="text-sm font-semibold text-[#281717] mb-4">
                        Departmanlara Göre Dağılım
                      </h3>
                      {istatistik.departmanDagilimi.length === 0 ? (
                        <p className="text-sm text-[#5f5e5e]">
                          Henüz veri yok.
                        </p>
                      ) : (
                        <ResponsiveContainer width="100%" height={260}>
                          <PieChart>
                            <Pie
                              data={istatistik.departmanDagilimi}
                              dataKey="adet"
                              nameKey="Departman"
                              cx="50%"
                              cy="50%"
                              outerRadius={90}
                              label={({ Departman, adet }) =>
                                `${Departman}: ${adet}`
                              }
                            >
                              {istatistik.departmanDagilimi.map(
                                (entry, index) => (
                                  <Cell
                                    key={entry.Departman}
                                    fill={
                                      [
                                        "#b1002c",
                                        "#e0335c",
                                        "#f5829b",
                                        "#5f5e5e",
                                        "#281717",
                                        "#b26a00",
                                      ][index % 6]
                                    }
                                  />
                                ),
                              )}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </div>

                    {/* Rapor İstatistikleri — Kartlar + Çubuk Grafik */}
                    <div className="bg-white rounded-2xl shadow-sm p-6">
                      <h3 className="text-sm font-semibold text-[#281717] mb-4">
                        Rapor Durumları
                      </h3>
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="bg-[#fdf2f2] rounded-lg p-3">
                          <span className="text-xs text-[#5f5e5e]">
                            Toplam Rapor
                          </span>
                          <p className="text-xl font-bold text-[#281717]">
                            {istatistik.raporSayilari.toplam}
                          </p>
                        </div>
                        <div className="bg-[#eafaf1] rounded-lg p-3">
                          <span className="text-xs text-[#5f5e5e]">
                            Onaylanan
                          </span>
                          <p className="text-xl font-bold text-[#1e7e42]">
                            {istatistik.raporSayilari.onaylanan}
                          </p>
                        </div>
                        <div className="bg-[#fff4e5] rounded-lg p-3">
                          <span className="text-xs text-[#5f5e5e]">
                            Bekleyen
                          </span>
                          <p className="text-xl font-bold text-[#b26a00]">
                            {istatistik.raporSayilari.bekleyen}
                          </p>
                        </div>
                        <div className="bg-[#fdecea] rounded-lg p-3">
                          <span className="text-xs text-[#5f5e5e]">
                            Revizyon İstenen
                          </span>
                          <p className="text-xl font-bold text-[#c0392b]">
                            {istatistik.raporSayilari.revizyonIstenen}
                          </p>
                        </div>
                      </div>

                      <ResponsiveContainer width="100%" height={180}>
                        <BarChart
                          data={[
                            {
                              durum: "Onaylanan",
                              adet: istatistik.raporSayilari.onaylanan,
                              renk: "#1e7e42",
                            },
                            {
                              durum: "Bekleyen",
                              adet: istatistik.raporSayilari.bekleyen,
                              renk: "#b26a00",
                            },
                            {
                              durum: "Revizyon",
                              adet: istatistik.raporSayilari.revizyonIstenen,
                              renk: "#c0392b",
                            },
                          ]}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis dataKey="durum" tick={{ fontSize: 11 }} />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11 }}
                          />
                          <Tooltip />
                          <Bar dataKey="adet" radius={[4, 4, 0, 0]}>
                            {[
                              { renk: "#1e7e42" },
                              { renk: "#b26a00" },
                              { renk: "#c0392b" },
                            ].map((entry, index) => (
                              <Cell key={index} fill={entry.renk} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>

                      <div className="mt-4 pt-4 border-t border-[#f0e0e0]">
                        <span className="text-xs text-[#5f5e5e]">
                          Ortalama Rapor Onay Süresi
                        </span>
                        <p className="text-xl font-bold text-[#281717] mt-1">
                          {istatistik.ortalamaOnaySuresiSaat !== null
                            ? `${istatistik.ortalamaOnaySuresiSaat} saat`
                            : "Henüz veri yok"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {aktifSekme === "basvurular" && (
            <>
              <div className="flex items-center justify-between mb-1 flex-wrap gap-3">
                <h1
                  className="text-2xl font-bold text-[#281717]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Bekleyen Başvurular
                </h1>
                {!yukleniyor && !hata && (
                  <div className="flex items-center gap-2 bg-white rounded-full shadow-sm px-4 py-2">
                    <span className="material-symbols-outlined text-[18px] text-[#b1002c]">
                      pending_actions
                    </span>
                    <span className="text-sm font-bold text-[#281717]">
                      {basvurular.length}
                    </span>
                    <span className="text-xs text-[#5f5e5e]">bekliyor</span>
                  </div>
                )}
              </div>
              {sonucMesaji && (
                <div
                  className={`mb-4 mt-4 px-4 py-3 rounded-lg text-sm border-l-4 ${
                    sonucMesaji.tip === "basari"
                      ? "bg-[#eafaf1] text-[#1e7e42] border-[#4caf50]"
                      : "bg-[#fdecea] text-[#c0392b] border-[#f44336]"
                  }`}
                >
                  {sonucMesaji.metin}
                </div>
              )}
              <p className="text-sm text-[#5f5e5e] mb-4 mt-1">
                İK onayı bekleyen stajyer başvurularını görüntüleyin.
              </p>

              {basvurular.length > 0 && (
                <div className="relative mb-4">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[#9b9b9b] text-[18px]">
                    search
                  </span>
                  <input
                    type="text"
                    value={basvuruArama}
                    onChange={(e) => setBasvuruArama(e.target.value)}
                    placeholder="Ad soyad, üniversite, bölüm veya departmana göre ara..."
                    className="w-full bg-white rounded-full shadow-sm pl-11 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                  />
                </div>
              )}

              {yukleniyor && (
                <div className="grid grid-cols-1 gap-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="bg-white rounded-2xl shadow-sm p-4 h-16 animate-pulse"
                    />
                  ))}
                </div>
              )}

              {hata && (
                <div className="bg-[#fdecea] text-[#c0392b] border border-[#f5c2c0] rounded-lg px-4 py-3 text-sm">
                  {hata}
                </div>
              )}

              {!yukleniyor && !hata && basvurular.length === 0 && (
                <div className="bg-white rounded-2xl shadow-sm p-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-[#eafaf1] flex items-center justify-center mx-auto mb-4">
                    <span className="material-symbols-outlined text-[32px] text-[#1e7e42]">
                      task_alt
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#281717]">
                    Her şey güncel!
                  </p>
                  <p className="text-xs text-[#5f5e5e] mt-1">
                    Şu anda onay bekleyen bir başvuru bulunmuyor.
                  </p>
                </div>
              )}

              {!yukleniyor &&
                !hata &&
                basvurular.length > 0 &&
                filtreliBasvurular.length === 0 && (
                  <div className="bg-white rounded-2xl shadow-sm p-10 text-center">
                    <span className="material-symbols-outlined text-[32px] text-[#9b9b9b]">
                      search_off
                    </span>
                    <p className="text-sm text-[#5f5e5e] mt-2">
                      Aramanızla eşleşen başvuru bulunamadı.
                    </p>
                  </div>
                )}

              {!yukleniyor && !hata && filtreliBasvurular.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filtreliBasvurular.map((b) => {
                    const cvUrl = `${API_URL}/${b.CVPath.replace(/\\/g, "/")}`;
                    const tarih = new Date(b.KayitTarihi).toLocaleDateString(
                      "tr-TR",
                    );
                    const baslangicHarfleri = b.AdSoyad.split(" ")
                      .map((k) => k[0])
                      .join("")
                      .toUpperCase();

                    return (
                      <div
                        key={b.StajyerID}
                        className="bg-white rounded-2xl shadow-sm p-5 flex flex-col gap-4 transition-transform hover:-translate-y-0.5"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#b1002c] to-[#920022] text-white flex items-center justify-center text-sm font-bold shrink-0">
                            {baslangicHarfleri}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#281717] truncate">
                              {b.AdSoyad}
                            </p>
                            <p className="text-xs text-[#5f5e5e] truncate">
                              {b.Departman}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col gap-1.5 text-xs text-[#5f5e5e]">
                          <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[15px] text-[#9b9b9b]">
                              school
                            </span>
                            <span className="truncate">
                              {b.Universite} · {b.Bolum}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[15px] text-[#9b9b9b]">
                              event
                            </span>
                            {tarih}
                          </div>
                        </div>

                        <button
                          onClick={() => setOnizlenenCvUrl(cvUrl)}
                          className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#b1002c] border border-[#f5c2c0] rounded-full py-1.5 hover:bg-[#fdf2f2] transition-colors"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            description
                          </span>
                          CV'yi Görüntüle
                        </button>

                        <div className="flex gap-2 pt-1 border-t border-[#f0eeed]">
                          <button
                            onClick={() => basvuruOnayla(b.StajyerID)}
                            disabled={onaylaniyor === b.StajyerID}
                            className="flex-1 mt-3 px-3 py-2 bg-[#eafaf1] text-[#1e7e42] rounded-full text-xs font-semibold hover:bg-[#d4f4e0] transition-colors disabled:opacity-50"
                          >
                            {onaylaniyor === b.StajyerID
                              ? "İşleniyor..."
                              : "Onayla"}
                          </button>
                          <button
                            onClick={() => basvuruReddet(b.StajyerID)}
                            disabled={reddediliyor === b.StajyerID}
                            className="flex-1 mt-3 px-3 py-2 bg-[#fdecea] text-[#c0392b] rounded-full text-xs font-semibold hover:bg-[#fbd8d5] transition-colors disabled:opacity-50"
                          >
                            {reddediliyor === b.StajyerID
                              ? "İşleniyor..."
                              : "Reddet"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {aktifSekme === "mentoratama" && (
            <>
              <h1
                className="text-2xl font-bold text-[#281717] mb-1"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Mentor Atama
              </h1>
              <p className="text-sm text-[#5f5e5e] mb-4">
                Stajyerlere mentor atayın veya mevcut atamayı değiştirin.
              </p>

              <input
                type="text"
                value={atamaArama}
                onChange={(e) => setAtamaArama(e.target.value)}
                placeholder="🔍 Ad soyad veya departmana göre ara..."
                className="w-full mb-4 border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
              />

              {atamaMesaj && (
                <div
                  className={`mb-4 px-4 py-3 rounded-lg text-sm border-l-4 ${
                    atamaMesaj.tip === "basari"
                      ? "bg-[#eafaf1] text-[#1e7e42] border-[#4caf50]"
                      : "bg-[#fdecea] text-[#c0392b] border-[#f44336]"
                  }`}
                >
                  {atamaMesaj.metin}
                </div>
              )}

              {atamaYukleniyor && (
                <p className="text-sm text-[#5f5e5e]">Yükleniyor...</p>
              )}
              {atamaHata && (
                <div className="bg-[#fdecea] text-[#c0392b] border border-[#f5c2c0] rounded-lg px-4 py-3 text-sm">
                  {atamaHata}
                </div>
              )}

              {!atamaYukleniyor &&
                !atamaHata &&
                atamaStajyerler.length === 0 && (
                  <p className="text-sm text-[#5f5e5e]">
                    Aktif/pasif stajyer bulunmuyor.
                  </p>
                )}

              {!atamaYukleniyor &&
                !atamaHata &&
                atamaStajyerler.length > 0 &&
                filtreliAtamaStajyerler.length === 0 && (
                  <p className="text-sm text-[#5f5e5e]">
                    Aramanızla eşleşen stajyer bulunamadı.
                  </p>
                )}

              {!atamaYukleniyor &&
                !atamaHata &&
                filtreliAtamaStajyerler.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filtreliAtamaStajyerler.map((s) => {
                      const baslangicHarfleri = s.AdSoyad.split(" ")
                        .map((k) => k[0])
                        .join("")
                        .toUpperCase();
                      const mentorAtanmamis = !s.MentorID;
                      const seciliMentorId =
                        seciliMentorlar[s.StajyerID] ?? (s.MentorID || "");
                      const secimDegisti =
                        seciliMentorId &&
                        String(seciliMentorId) !== String(s.MentorID || "");

                      // Stajyerin departmanına uygun mentörleri üste, diğerlerini alta ayır
                      const uygunMentorler = atamaMentorler.filter(
                        (m) => m.Departman === s.Departman,
                      );
                      const digerMentorler = atamaMentorler.filter(
                        (m) => m.Departman !== s.Departman,
                      );

                      return (
                        <div
                          key={s.StajyerID}
                          className={`bg-white rounded-xl p-5 flex flex-col gap-4 border-2 ${
                            mentorAtanmamis
                              ? "border-[#f5c2c0]"
                              : "border-[#e6bdbc]"
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-full bg-[#b1002c] text-white flex items-center justify-center text-sm font-bold shrink-0">
                                {baslangicHarfleri}
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-[#281717]">
                                  {s.AdSoyad}
                                </p>
                                <p className="text-xs text-[#5f5e5e]">
                                  {s.Departman}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {s.Durum === "Aktif" ? (
                                <span className="text-[10px] font-semibold text-[#1e7e42] bg-[#eafaf1] px-2 py-0.5 rounded-full">
                                  Aktif
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-[#5f5e5e] bg-[#f5f5f5] px-2 py-0.5 rounded-full">
                                  Pasif
                                </span>
                              )}
                              <button
                                onClick={() =>
                                  handleKullaniciSil(s.KullaniciID, s.AdSoyad)
                                }
                                disabled={silinenKullaniciId === s.KullaniciID}
                                title="Hesabı Sil"
                                className="text-[#9b9b9b] hover:text-[#c0392b] transition-colors disabled:opacity-50"
                              >
                                <span className="material-symbols-outlined text-[16px]">
                                  {silinenKullaniciId === s.KullaniciID
                                    ? "hourglass_empty"
                                    : "delete"}
                                </span>
                              </button>
                            </div>
                          </div>

                          <div className="text-xs">
                            {mentorAtanmamis ? (
                              <span className="inline-block font-semibold text-[#c0392b] bg-[#fdecea] px-2.5 py-1 rounded-full">
                                ⚠ Mentor Atanmamış
                              </span>
                            ) : (
                              <p className="text-[#5f5e5e]">
                                Mevcut Mentor:{" "}
                                <span className="font-semibold text-[#281717]">
                                  {s.MentorAdi}
                                </span>
                              </p>
                            )}
                          </div>

                          <div className="flex flex-col gap-2 pt-1 border-t border-[#f0e0e0]">
                            <select
                              value={seciliMentorId}
                              disabled={atanıyorId === s.StajyerID}
                              onChange={(e) =>
                                setSeciliMentorlar((prev) => ({
                                  ...prev,
                                  [s.StajyerID]: e.target.value,
                                }))
                              }
                              className="border border-[#e2dfde] rounded-md px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                            >
                              <option value="" disabled>
                                Mentor seç...
                              </option>
                              {uygunMentorler.length > 0 && (
                                <optgroup label="Aynı Departman">
                                  {uygunMentorler.map((m) => (
                                    <option key={m.MentorID} value={m.MentorID}>
                                      {m.AdSoyad} ({m.Departman})
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              {digerMentorler.length > 0 && (
                                <optgroup label="Diğer Departmanlar">
                                  {digerMentorler.map((m) => (
                                    <option key={m.MentorID} value={m.MentorID}>
                                      {m.AdSoyad} ({m.Departman})
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                            </select>

                            <button
                              onClick={() =>
                                mentorAta(s.StajyerID, seciliMentorId)
                              }
                              disabled={
                                !secimDegisti || atanıyorId === s.StajyerID
                              }
                              className="w-full px-3 py-2 bg-[#b1002c] hover:bg-[#920022] text-white rounded-md text-xs font-semibold transition-colors disabled:opacity-40"
                            >
                              {atanıyorId === s.StajyerID
                                ? "Atanıyor..."
                                : "Mentoru Ata"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
            </>
          )}

          {aktifSekme === "kullanicilar" && (
            <>
              <h1
                className="text-2xl font-bold text-[#281717] mb-1"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Kullanıcı Yönetimi
              </h1>
              <p className="text-sm text-[#5f5e5e] mb-6">
                Mentor ve İK rolünde yeni hesaplar oluşturun.
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Yeni Kullanıcı Formu */}
                <div className="bg-white rounded-2xl shadow-sm p-6">
                  <h2 className="text-sm font-semibold text-[#281717] mb-4">
                    Yeni Hesap Oluştur
                  </h2>

                  {kullaniciMesaj && (
                    <div
                      className={`mb-4 px-3 py-2 rounded-lg text-xs border-l-4 ${
                        kullaniciMesaj.tip === "basari"
                          ? "bg-[#eafaf1] text-[#1e7e42] border-[#4caf50]"
                          : "bg-[#fdecea] text-[#c0392b] border-[#f44336]"
                      }`}
                    >
                      {kullaniciMesaj.metin}
                    </div>
                  )}

                  <form onSubmit={handleKullaniciOlustur} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#281717] mb-1">
                        Ad Soyad
                      </label>
                      <input
                        type="text"
                        value={adSoyad}
                        onChange={(e) => setAdSoyad(e.target.value)}
                        className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#281717] mb-1">
                        E-posta
                      </label>
                      <input
                        type="email"
                        value={yeniEmail}
                        onChange={(e) => setYeniEmail(e.target.value)}
                        className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#281717] mb-1">
                        Şifre
                      </label>
                      <input
                        type="password"
                        value={yeniSifre}
                        onChange={(e) => setYeniSifre(e.target.value)}
                        className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#281717] mb-1">
                        Rol
                      </label>
                      <select
                        value={yeniRol}
                        onChange={(e) => setYeniRol(e.target.value)}
                        className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                      >
                        <option value="Mentor">Mentor</option>
                        <option value="IK">İK</option>
                      </select>
                    </div>

                    {yeniRol === "Mentor" && (
                      <div>
                        <label className="block text-xs font-semibold text-[#281717] mb-1">
                          Departman
                        </label>
                        <input
                          type="text"
                          value={yeniDepartman}
                          onChange={(e) => setYeniDepartman(e.target.value)}
                          placeholder="Örn: Bilgi Teknolojileri"
                          className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={olusturuluyor}
                      className="w-full px-4 py-2.5 bg-[#b1002c] hover:bg-[#920022] text-white rounded-md text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                      {olusturuluyor ? "Oluşturuluyor..." : "Hesap Oluştur"}
                    </button>
                  </form>
                </div>

                {/* Kullanıcı Listesi */}
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#f0eeed] bg-[#faf9f8] flex flex-col gap-3">
                    <h2 className="text-base font-semibold text-[#281717]">
                      Mentor ve İK Hesapları
                    </h2>
                    <input
                      type="text"
                      value={kullaniciArama}
                      onChange={(e) => setKullaniciArama(e.target.value)}
                      placeholder="🔍 E-postaya göre ara..."
                      className="w-full border border-[#e2dfde] rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                    />
                  </div>

                  {kullanicilarYukleniyor && (
                    <p className="text-sm text-[#5f5e5e] p-4">Yükleniyor...</p>
                  )}
                  {kullanicilarHata && (
                    <p className="text-sm text-[#c0392b] p-4">
                      {kullanicilarHata}
                    </p>
                  )}
                  {!kullanicilarYukleniyor &&
                    !kullanicilarHata &&
                    kullanicilar.length === 0 && (
                      <p className="text-sm text-[#5f5e5e] p-4">
                        Henüz oluşturulmuş bir hesap yok.
                      </p>
                    )}
                  {!kullanicilarYukleniyor &&
                    !kullanicilarHata &&
                    kullanicilar.length > 0 &&
                    filtreliKullanicilar.length === 0 && (
                      <p className="text-sm text-[#5f5e5e] p-4">
                        Aramanızla eşleşen hesap bulunamadı.
                      </p>
                    )}

                  {!kullanicilarYukleniyor &&
                    !kullanicilarHata &&
                    filtreliKullanicilar.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-[#f0eeed] text-xs text-[#5f5e5e]">
                              <th className="py-3 px-4 font-semibold">
                                E-posta
                              </th>
                              <th className="py-3 px-4 font-semibold">Rol</th>
                              <th className="py-3 px-4 font-semibold">Durum</th>
                              <th className="py-3 px-4 font-semibold">
                                Oluşturulma
                              </th>
                              <th className="py-3 px-4 font-semibold text-right">
                                İşlem
                              </th>
                            </tr>
                          </thead>
                          <tbody className="text-sm text-[#281717] divide-y divide-[#f0eeed]">
                            {filtreliKullanicilar.map((k) => (
                              <tr key={k.KullaniciID}>
                                <td className="py-3 px-4">{k.Email}</td>
                                <td className="py-3 px-4">
                                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#eaf2fd] text-[#2563eb]">
                                    {k.Rol}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  {k.AktifMi ? (
                                    <span className="text-[#1e7e42] text-xs font-semibold">
                                      Aktif
                                    </span>
                                  ) : (
                                    <span className="text-[#5f5e5e] text-xs font-semibold">
                                      Pasif
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-[#5f5e5e]">
                                  {new Date(
                                    k.OlusturmaTarihi,
                                  ).toLocaleDateString("tr-TR")}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={() =>
                                      handleKullaniciSil(k.KullaniciID, k.Email)
                                    }
                                    disabled={
                                      silinenKullaniciId === k.KullaniciID
                                    }
                                    className="px-3 py-1.5 bg-[#fdecea] text-[#c0392b] rounded-md text-xs font-semibold hover:bg-[#fbd8d5] transition-colors disabled:opacity-50"
                                  >
                                    {silinenKullaniciId === k.KullaniciID
                                      ? "Siliniyor..."
                                      : "Sil"}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                </div>
              </div>

              {/* Toplu Ekle (Excel) */}
              <div className="mt-6 bg-white rounded-2xl shadow-sm p-6 max-w-xl">
                <h2 className="text-sm font-semibold text-[#281717] mb-1">
                  Toplu Ekle (Excel)
                </h2>
                <p className="text-xs text-[#5f5e5e] mb-4">
                  Çok sayıda Mentör/Stajyer hesabını tek seferde eklemek için
                  şablonu doldurup yükleyin.
                </p>

                <a
                  href="/sablonlar/Toplu_Kullanici_Ekleme_Sablonu.xlsx"
                  download
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#b1002c] hover:underline mb-4"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    download
                  </span>
                  Örnek Şablonu İndir
                </a>

                {topluHata && (
                  <div className="bg-[#fdecea] text-[#c0392b] border border-[#f5c2c0] rounded-lg px-3 py-2 text-xs mb-3">
                    {topluHata}
                  </div>
                )}

                {topluSonuc && (
                  <div className="bg-[#eafaf1] text-[#1e7e42] border border-[#c8ecd6] rounded-lg px-3 py-2 text-xs mb-3">
                    <p className="font-semibold">{topluSonuc.message}</p>
                    {topluSonuc.hatalar && topluSonuc.hatalar.length > 0 && (
                      <ul className="mt-2 list-disc pl-4 text-[#c0392b]">
                        {topluSonuc.hatalar.map((h, i) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleTopluDosyaSec}
                    className="flex-1 text-xs text-[#5f5e5e] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[#fdf2f2] file:text-[#b1002c] file:text-xs file:font-semibold"
                  />
                  <button
                    onClick={handleTopluYukle}
                    disabled={!topluExcelDosyasi || topluYukleniyor}
                    className="shrink-0 px-4 py-2 bg-[#1e7e42] hover:bg-[#166534] text-white rounded-md text-xs font-semibold disabled:opacity-50 transition-colors"
                  >
                    {topluYukleniyor ? "Yükleniyor..." : "Yükle"}
                  </button>
                </div>
              </div>
            </>
          )}

          {aktifSekme === "duyuru" && (
            <>
              <h1
                className="text-2xl font-bold text-[#281717] mb-1"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Duyuru Gönder
              </h1>
              <p className="text-sm text-[#5f5e5e] mb-6">
                Tüm aktif stajyerlere uygulama içi bildirim ve e-posta olarak
                duyuru gönderin.
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm p-6">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-11 h-11 rounded-full bg-[#fdf2f2] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[22px] text-[#b1002c]">
                        campaign
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#281717]">
                        Yeni Duyuru
                      </p>
                      <p className="text-xs text-[#5f5e5e]">
                        {istatistik?.stajyerSayilari?.aktif ?? "—"} aktif
                        stajyere ulaşacak
                      </p>
                    </div>
                  </div>

                  {duyuruSonucMesaji && (
                    <div
                      className={`mb-4 px-4 py-3 rounded-lg text-sm border-l-4 ${
                        duyuruSonucMesaji.tip === "basari"
                          ? "bg-[#eafaf1] text-[#1e7e42] border-[#4caf50]"
                          : "bg-[#fdecea] text-[#c0392b] border-[#f44336]"
                      }`}
                    >
                      {duyuruSonucMesaji.metin}
                    </div>
                  )}

                  <form onSubmit={handleDuyuruGonder} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#281717] mb-1">
                        Duyuru Mesajı
                      </label>
                      <textarea
                        value={duyuruMesaji}
                        onChange={(e) => setDuyuruMesaji(e.target.value)}
                        rows={6}
                        placeholder="Örn: Bu hafta Cuma günü staj değerlendirme toplantımız olacak, lütfen katılım sağlayınız."
                        className="w-full border border-[#e2dfde] rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                      />
                      <p className="text-[11px] text-[#9b9b9b] mt-1">
                        {duyuruMesaji.length} karakter
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={duyuruGonderiliyor}
                      className="w-full px-4 py-2.5 bg-[#b1002c] hover:bg-[#920022] text-white rounded-full text-sm font-semibold transition-all hover:-translate-y-0.5 disabled:opacity-50"
                    >
                      {duyuruGonderiliyor
                        ? "Gönderiliyor..."
                        : "Tüm Aktif Stajyerlere Gönder"}
                    </button>
                  </form>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="bg-white rounded-2xl shadow-sm p-5">
                    <h3
                      className="text-sm font-bold text-[#281717] mb-3"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Nasıl Çalışır?
                    </h3>
                    <ul className="flex flex-col gap-3 text-xs text-[#5f5e5e]">
                      <li className="flex items-start gap-2">
                        <span className="material-symbols-outlined text-[16px] text-[#1e7e42] mt-0.5">
                          notifications_active
                        </span>
                        Bildirim zilinde anında görünür
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="material-symbols-outlined text-[16px] text-[#1e7e42] mt-0.5">
                          mail
                        </span>
                        Aynı anda e-posta olarak da gönderilir
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="material-symbols-outlined text-[16px] text-[#1e7e42] mt-0.5">
                          bolt
                        </span>
                        E-postalar arka planda gönderilir, beklemeniz gerekmez
                      </li>
                    </ul>
                  </div>

                  <div className="bg-gradient-to-br from-[#b1002c] to-[#7a0020] text-white rounded-2xl p-5">
                    <span className="material-symbols-outlined text-[24px] mb-2 block">
                      groups
                    </span>
                    <p
                      className="text-2xl font-bold"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {istatistik?.stajyerSayilari?.aktif ?? "—"}
                    </p>
                    <p className="text-xs text-white/80">
                      aktif stajyer bu duyuruyu alacak
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {aktifSekme === "profil" && ikProfil && (
            <>
              <h1
                className="text-2xl font-bold text-[#281717] mb-1"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Profilim
              </h1>
              <p className="text-sm text-[#5f5e5e] mb-6">
                Hesap bilgilerinizi buradan görüntüleyebilirsiniz.
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 flex flex-col gap-6">
                  <div className="bg-gradient-to-br from-[#3f2b2b] to-[#150f0f] text-white rounded-2xl p-6 flex items-center gap-5">
                    <ProfilFotoYukleyici
                      fotoYolu={ikProfil.ProfilFotografi}
                      adSoyad="İK"
                      boyut="w-20 h-20"
                      onYuklendi={ikProfiliGetir}
                    />
                    <div>
                      <p
                        className="text-lg font-bold"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        İnsan Kaynakları
                      </p>
                      <p className="text-sm text-white/70 mt-0.5">
                        {ikProfil.Email}
                      </p>
                      <span className="inline-block mt-2 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/15">
                        Yetkili Hesap
                      </span>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl shadow-sm p-6">
                    <h3
                      className="text-sm font-bold text-[#281717] mb-4"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Hesap Bilgileri
                    </h3>
                    <div className="flex flex-col divide-y divide-[#f0eeed]">
                      <div className="flex items-center gap-3 py-3">
                        <span className="material-symbols-outlined text-[18px] text-[#b1002c]">
                          mail
                        </span>
                        <div>
                          <p className="text-[10px] text-[#9b9b9b] uppercase tracking-wide">
                            E-posta
                          </p>
                          <p className="text-sm text-[#281717]">
                            {ikProfil.Email}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 py-3">
                        <span className="material-symbols-outlined text-[18px] text-[#b1002c]">
                          badge
                        </span>
                        <div>
                          <p className="text-[10px] text-[#9b9b9b] uppercase tracking-wide">
                            Rol
                          </p>
                          <p className="text-sm text-[#281717]">
                            İnsan Kaynakları
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="bg-white rounded-2xl shadow-sm p-5">
                    <div className="w-10 h-10 rounded-full bg-[#fdf2f2] flex items-center justify-center mb-3">
                      <span className="material-symbols-outlined text-[20px] text-[#b1002c]">
                        lock
                      </span>
                    </div>
                    <h3
                      className="text-sm font-bold text-[#281717] mb-1"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Hesap Güvenliği
                    </h3>
                    <p className="text-xs text-[#5f5e5e] mb-4">
                      Şifreni değiştirmek istersen Hesap Ayarları sayfasına git.
                    </p>
                    <button
                      onClick={() => navigate("/hesap-ayarlari")}
                      className="w-full px-4 py-2 rounded-full text-sm font-semibold border-2 border-[#b1002c] text-[#b1002c] hover:bg-[#fdf2f2] transition-colors"
                    >
                      Şifremi Değiştir
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* CV Önizleme Modalı */}
      {onizlenenCvUrl && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-6"
          onClick={() => setOnizlenenCvUrl(null)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-3xl h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#e6bdbc]">
              <h3 className="text-sm font-semibold text-[#281717]">
                CV Önizleme
              </h3>
              <div className="flex items-center gap-3">
                <a
                  href={onizlenenCvUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-[#b1002c] hover:underline"
                >
                  Yeni sekmede aç
                </a>
                <button
                  onClick={() => setOnizlenenCvUrl(null)}
                  className="text-[#5f5e5e] hover:text-[#281717] transition-colors"
                >
                  <span className="material-symbols-outlined text-[22px]">
                    close
                  </span>
                </button>
              </div>
            </div>
            <iframe
              src={onizlenenCvUrl}
              title="CV Önizleme"
              className="flex-1 w-full"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default IKPaneli;
