import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import BildirimZili from "./BildirimZili";
import ProfilFotoYukleyici from "./ProfilFotoYukleyici";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config";

function StajyerPaneli() {
  const navigate = useNavigate();
  const { token, yetkiHeader, cikisYap } = useAuth();
  const [profil, setProfil] = useState(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [indiriliyor, setIndiriliyor] = useState(false);
  const [pdfIndiriliyor, setPdfIndiriliyor] = useState(false);
  const [indirmeHatasi, setIndirmeHatasi] = useState("");
  const [sertifikaIndiriliyor, setSertifikaIndiriliyor] = useState(false);
  const [sertifikaHatasi, setSertifikaHatasi] = useState("");
  const [aktifTab, setAktifTab] = useState("genel");
  const [tumRaporlar, setTumRaporlar] = useState([]);
  const [tumRaporlarYukleniyor, setTumRaporlarYukleniyor] = useState(false);
  const [filtreBaslangic, setFiltreBaslangic] = useState("");
  const [filtreBitis, setFiltreBitis] = useState("");

  const [duzenlemeModu, setDuzenlemeModu] = useState(false);
  const [formTelefon, setFormTelefon] = useState("");
  const [formUniversite, setFormUniversite] = useState("");
  const [formBolum, setFormBolum] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [kaydetHatasi, setKaydetHatasi] = useState("");

  const [gorevler, setGorevler] = useState([]);
  const [gorevlerYukleniyor, setGorevlerYukleniyor] = useState(true);
  const [tamamlaniyorId, setTamamlaniyorId] = useState(null);
  const [acikBildirimGorevId, setAcikBildirimGorevId] = useState(null);
  const [bildirimNotu, setBildirimNotu] = useState("");
  const [bildirimDosyasi, setBildirimDosyasi] = useState(null);

  const profilGetir = async () => {
    setYukleniyor(true);
    setHata("");
    try {
      if (!token) {
        navigate("/");
        return;
      }
      const response = await axios.get(API_URL + "/api/stajyer/profil", {
        headers: yetkiHeader(),
      });
      setProfil(response.data);
    } catch (err) {
      if (err.response?.status === 401) {
        cikisYap();
        navigate("/");
        return;
      }
      setHata(
        err.response?.data?.error ||
          "Profil bilgileri yüklenirken bir hata oluştu.",
      );
    } finally {
      setYukleniyor(false);
    }
  };

  const gorevleriGetir = async () => {
    setGorevlerYukleniyor(true);
    try {
      const response = await axios.get(API_URL + "/api/stajyer/gorevler", {
        headers: yetkiHeader(),
      });
      setGorevler(response.data);
    } catch (err) {
      console.error(err);
    } finally {
      setGorevlerYukleniyor(false);
    }
  };

  const handleBildirimFormunuAc = (gorevId) => {
    setAcikBildirimGorevId(acikBildirimGorevId === gorevId ? null : gorevId);
    setBildirimNotu("");
    setBildirimDosyasi(null);
  };

  const handleGorevTamamla = async (gorevId) => {
    setTamamlaniyorId(gorevId);
    try {
      const formData = new FormData();
      formData.append("gorevId", gorevId);
      if (bildirimNotu.trim()) {
        formData.append("not", bildirimNotu.trim());
      }
      if (bildirimDosyasi) {
        formData.append("dosya", bildirimDosyasi);
      }

      await axios.post(API_URL + "/api/stajyer/gorev-tamamla", formData, {
        headers: yetkiHeader(),
      });
      setAcikBildirimGorevId(null);
      setBildirimNotu("");
      setBildirimDosyasi(null);
      await gorevleriGetir();
    } catch (err) {
      console.error(err);
    } finally {
      setTamamlaniyorId(null);
    }
  };

  const tumRaporlariGetir = async () => {
    setTumRaporlarYukleniyor(true);
    try {
      const response = await axios.get(API_URL + "/api/stajyer/tum-raporlar", {
        headers: yetkiHeader(),
      });
      setTumRaporlar(response.data);
    } catch (err) {
      console.error(err);
    } finally {
      setTumRaporlarYukleniyor(false);
    }
  };

  useEffect(() => {
    profilGetir();
    gorevleriGetir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, token]);

  useEffect(() => {
    if (aktifTab === "raporlar" && tumRaporlar.length === 0) {
      tumRaporlariGetir();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktifTab]);

  const handleDuzenlemeyiAc = () => {
    setFormTelefon(profil.stajyer.Telefon || "");
    setFormUniversite(profil.stajyer.Universite || "");
    setFormBolum(profil.stajyer.Bolum || "");
    setKaydetHatasi("");
    setDuzenlemeModu(true);
  };

  const handleVazgec = () => {
    setDuzenlemeModu(false);
    setKaydetHatasi("");
  };

  useEffect(() => {
    if (aktifTab === "profil" && profil) {
      setFormTelefon(profil.stajyer.Telefon || "");
      setFormUniversite(profil.stajyer.Universite || "");
      setFormBolum(profil.stajyer.Bolum || "");
      setKaydetHatasi("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktifTab, profil]);

  const handleKaydet = async (e) => {
    e.preventDefault();
    setKaydetHatasi("");

    if (!formTelefon.trim() || !formUniversite.trim() || !formBolum.trim()) {
      setKaydetHatasi("Tüm alanlar zorunludur.");
      return;
    }

    setKaydediliyor(true);
    try {
      await axios.put(
        API_URL + "/api/stajyer/profil",
        {
          telefon: formTelefon,
          universite: formUniversite,
          bolum: formBolum,
        },
        { headers: yetkiHeader() },
      );

      setDuzenlemeModu(false);
      await profilGetir();
    } catch (err) {
      setKaydetHatasi(
        err.response?.data?.error || "Profil güncellenirken bir hata oluştu.",
      );
    } finally {
      setKaydediliyor(false);
    }
  };

  const handleStajDefteriIndir = async () => {
    if (!profil?.stajyer?.StajyerID) return;
    setIndiriliyor(true);
    setIndirmeHatasi("");
    try {
      const response = await axios.get(
        `${API_URL}/api/staj-defteri/${profil.stajyer.StajyerID}/export`,
        { headers: yetkiHeader(), responseType: "blob" },
      );
      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = blobUrl;
      link.setAttribute(
        "download",
        `${(profil.stajyer.AdSoyad || "Stajyer").replace(/\s+/g, "_")}_Staj_Defteri.docx`,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setIndirmeHatasi(
        "Staj defteri indirilemedi. Henüz onaylı bir raporunuz olmayabilir.",
      );
    } finally {
      setIndiriliyor(false);
    }
  };

  const handleStajDefteriPdfIndir = async () => {
    if (!profil?.stajyer?.StajyerID) return;
    setPdfIndiriliyor(true);
    setIndirmeHatasi("");
    try {
      const response = await axios.get(
        `${API_URL}/api/staj-defteri/${profil.stajyer.StajyerID}/export-pdf`,
        { headers: yetkiHeader(), responseType: "blob" },
      );
      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = blobUrl;
      link.setAttribute(
        "download",
        `${(profil.stajyer.AdSoyad || "Stajyer").replace(/\s+/g, "_")}_Staj_Defteri.pdf`,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setIndirmeHatasi(
        "Staj defteri (PDF) indirilemedi. Henüz onaylı bir raporunuz olmayabilir.",
      );
    } finally {
      setPdfIndiriliyor(false);
    }
  };

  const handleSertifikaIndir = async () => {
    setSertifikaIndiriliyor(true);
    setSertifikaHatasi("");
    try {
      const response = await axios.get(API_URL + "/api/stajyer/sertifika", {
        headers: yetkiHeader(),
        responseType: "blob",
      });
      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = blobUrl;
      link.setAttribute(
        "download",
        `${(profil.stajyer.AdSoyad || "Stajyer").replace(/\s+/g, "_")}_Staj_Sertifikasi.pdf`,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setSertifikaHatasi(
        "Sertifika indirilemedi. Staj süreniz henüz tamamlanmamış olabilir.",
      );
    } finally {
      setSertifikaIndiriliyor(false);
    }
  };

  const handleCikisYap = () => {
    cikisYap();
    navigate("/");
  };

  const durumRengi = (durum) => {
    if (durum === "Aktif")
      return "bg-[#eafaf1] text-[#1e7e42] border-[#c8ecd6]";
    if (durum === "Pasif")
      return "bg-[#f5f5f5] text-[#5f5e5e] border-[#e2e2e2]";
    return "bg-[#fdf2f2] text-[#b1002c] border-[#f5c2c0]";
  };

  const onayDurumuRengi = (durum) => {
    if (durum === "Onaylandı")
      return "bg-[#eafaf1] text-[#1e7e42] border-[#c8ecd6]";
    if (durum === "Revizyon İstendi")
      return "bg-[#fdecea] text-[#c0392b] border-[#f5c2c0]";
    return "bg-[#fff4e5] text-[#b26a00] border-[#f5e0b8]";
  };

  const gorevDurumRengi = (durum) => {
    if (durum === "Tamamlandı")
      return "bg-[#eafaf1] text-[#1e7e42] border-[#c8ecd6]";
    if (durum === "Onay Bekliyor")
      return "bg-[#fff4e5] text-[#b26a00] border-[#f5e0b8]";
    return "bg-[#f0f0f0] text-[#5f5e5e] border-[#e2e2e2]";
  };

  const kontrolListesi = profil
    ? [
        {
          etiket: "Profil bilgilerini tamamla",
          tamam: !!profil.stajyer.Telefon,
          aksiyon: () => handleDuzenlemeyiAc(),
        },
        {
          etiket: "İlk günlük raporunu gönder",
          tamam: profil.istatistikler.toplamRapor > 0,
          aksiyon: () => navigate("/gunluk-rapor"),
        },
        {
          etiket: "İlk raporun onaylansın",
          tamam: profil.istatistikler.onaylanan > 0,
        },
        {
          etiket: "Staj defterini indir",
          tamam: false,
          aksiyon: handleStajDefteriIndir,
          devreDisi: profil.istatistikler.onaylanan === 0,
        },
      ]
    : [];
  const tamamlananAdim = kontrolListesi.filter((k) => k.tamam).length;

  const filtreliTumRaporlar = tumRaporlar.filter((r) => {
    const raporTarihi = new Date(r.Tarih);
    if (filtreBaslangic && raporTarihi < new Date(filtreBaslangic))
      return false;
    if (filtreBitis && raporTarihi > new Date(filtreBitis)) return false;
    return true;
  });

  const pastaVerisi = profil
    ? [
        {
          ad: "Onaylanan",
          deger: profil.istatistikler.onaylanan,
          renk: "#1e7e42",
        },
        {
          ad: "Bekleyen",
          deger: profil.istatistikler.bekleyen,
          renk: "#b26a00",
        },
        {
          ad: "Revizyon İstenen",
          deger: profil.istatistikler.revizyonIstenen,
          renk: "#c0392b",
        },
      ].filter((d) => d.deger > 0)
    : [];

  return (
    <div className="min-h-screen bg-[#f7f5f4]">
      <header className="bg-white border-b border-[#e6e2e1] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <span
              className="text-lg font-bold text-[#281717]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              HAUS Portal
            </span>
            <nav className="flex items-center gap-1">
              {[
                { id: "genel", etiket: "Genel Bakış" },
                { id: "gorevler", etiket: "Görevlerim" },
                { id: "raporlar", etiket: "Raporlarım" },
                { id: "profil", etiket: "Profilim" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setAktifTab(tab.id)}
                  className={`px-3 py-2 text-sm font-semibold transition-colors ${
                    aktifTab === tab.id
                      ? "text-[#b1002c] border-b-2 border-[#b1002c]"
                      : "text-[#5f5e5e] hover:text-[#281717] border-b-2 border-transparent"
                  }`}
                >
                  {tab.etiket}
                </button>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/topluluk")}
              className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c] transition-colors flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[18px]">
                groups
              </span>
              Topluluk
            </button>
            <div className="w-px h-6 bg-[#e6e2e1]" />
            <BildirimZili />
            <div className="w-px h-6 bg-[#e6e2e1]" />
            <button
              onClick={handleCikisYap}
              className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c] transition-colors"
            >
              Çıkış Yap
            </button>
          </div>
        </div>
      </header>

      {yukleniyor && (
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="bg-white rounded-lg h-20 animate-pulse mb-5" />
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-lg h-24 animate-pulse" />
            ))}
          </div>
        </div>
      )}
      {hata && (
        <p className="text-sm text-[#c0392b] px-6 py-8 max-w-7xl mx-auto">
          {hata}
        </p>
      )}

      {!yukleniyor && !hata && profil && (
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col lg:flex-row gap-6">
          <main className="flex-1 min-w-0 flex flex-col gap-5">
            {aktifTab !== "profil" && (
              <div className="bg-white border border-[#e6e2e1] rounded-lg p-5 flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  <ProfilFotoYukleyici
                    fotoYolu={profil.stajyer.ProfilFotografi}
                    adSoyad={profil.stajyer.AdSoyad}
                    boyut="w-12 h-12"
                    onYuklendi={profilGetir}
                  />
                  <div>
                    <h1 className="text-base font-bold text-[#281717]">
                      {profil.stajyer.AdSoyad}
                    </h1>
                    <button
                      onClick={() => setAktifTab("profil")}
                      className="text-xs font-semibold text-[#b1002c] hover:underline mt-0.5"
                    >
                      Profili Görüntüle
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${durumRengi(profil.stajyer.Durum)}`}
                  >
                    {profil.stajyer.Durum}
                  </span>
                  {profil.kalanGun !== null && (
                    <span className="text-xs text-[#5f5e5e]">
                      <span className="font-bold text-[#281717]">
                        {profil.kalanGun}
                      </span>{" "}
                      gün kaldı
                    </span>
                  )}
                  <button
                    onClick={() => navigate("/gunluk-rapor")}
                    className="px-4 py-2 bg-[#b1002c] hover:bg-[#920022] text-white rounded-md text-xs font-semibold transition-colors"
                  >
                    Günlük Rapor Gönder
                  </button>
                </div>
              </div>
            )}

            {aktifTab === "genel" && (
              <>
                {/* Renkli ipucu kartları — canlı, aksiyon odaklı üç kart */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <button
                    onClick={() => navigate("/gunluk-rapor")}
                    className="text-left rounded-lg p-5 transition-transform hover:-translate-y-1"
                    style={{ background: "#eafaf1" }}
                  >
                    <span className="material-symbols-outlined text-[28px] text-[#1e7e42]">
                      edit_calendar
                    </span>
                    <h4 className="text-sm font-bold text-[#0f4d27] mt-3">
                      Günlük Rapor Gönder
                    </h4>
                    <p className="text-xs text-[#1e7e42] mt-1 leading-relaxed">
                      Bugünkü çalışmanı kaydet, mentörünün onayına düşsün.
                    </p>
                  </button>

                  <button
                    onClick={() => setAktifTab("gorevler")}
                    className="text-left rounded-lg p-5 transition-transform hover:-translate-y-1"
                    style={{ background: "#fff4e5" }}
                  >
                    <span className="material-symbols-outlined text-[28px] text-[#b26a00]">
                      task_alt
                    </span>
                    <h4 className="text-sm font-bold text-[#7a4700] mt-3">
                      Görevlerini Takip Et
                    </h4>
                    <p className="text-xs text-[#b26a00] mt-1 leading-relaxed">
                      Mentörünün sana atadığı görevleri gör, tamamladıkça
                      bildir.
                    </p>
                  </button>

                  <button
                    onClick={() => navigate("/topluluk")}
                    className="text-left rounded-lg p-5 transition-transform hover:-translate-y-1"
                    style={{ background: "#eef2ff" }}
                  >
                    <span className="material-symbols-outlined text-[28px] text-[#4338ca]">
                      groups
                    </span>
                    <h4 className="text-sm font-bold text-[#312e81] mt-3">
                      Topluluğa Katıl
                    </h4>
                    <p className="text-xs text-[#4338ca] mt-1 leading-relaxed">
                      Diğer stajyerlerle bilgi paylaş, sorularını sor.
                    </p>
                  </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div
                    className="rounded-2xl p-5 text-white relative overflow-hidden"
                    style={{
                      background:
                        "linear-gradient(135deg, #b1002c 0%, #7a0020 100%)",
                      boxShadow: "0 4px 14px rgba(177,0,44,0.25)",
                    }}
                  >
                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center mb-3">
                      <span className="material-symbols-outlined text-[18px] text-white">
                        description
                      </span>
                    </div>
                    <p className="text-xs text-white/75 uppercase tracking-wide font-semibold">
                      Toplam Rapor
                    </p>
                    <p
                      className="text-2xl font-bold mt-1"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {profil.istatistikler.toplamRapor}
                    </p>
                  </div>

                  <div
                    className="rounded-2xl p-5 text-white relative overflow-hidden"
                    style={{
                      background:
                        "linear-gradient(135deg, #1e7e42 0%, #0f4d27 100%)",
                      boxShadow: "0 4px 14px rgba(30,126,66,0.25)",
                    }}
                  >
                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center mb-3">
                      <span className="material-symbols-outlined text-[18px] text-white">
                        check_circle
                      </span>
                    </div>
                    <p className="text-xs text-white/75 uppercase tracking-wide font-semibold">
                      Onaylanan
                    </p>
                    <p
                      className="text-2xl font-bold mt-1"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {profil.istatistikler.onaylanan}
                    </p>
                  </div>

                  <div
                    className="rounded-2xl p-5 text-white relative overflow-hidden"
                    style={{
                      background:
                        "linear-gradient(135deg, #b26a00 0%, #7a4700 100%)",
                      boxShadow: "0 4px 14px rgba(178,106,0,0.25)",
                    }}
                  >
                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center mb-3">
                      <span className="material-symbols-outlined text-[18px] text-white">
                        hourglass_empty
                      </span>
                    </div>
                    <p className="text-xs text-white/75 uppercase tracking-wide font-semibold">
                      Bekleyen
                    </p>
                    <p
                      className="text-2xl font-bold mt-1"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {profil.istatistikler.bekleyen}
                    </p>
                  </div>

                  <div className="rounded-2xl p-5 bg-white border border-[#e6e2e1] relative overflow-hidden">
                    <div className="w-9 h-9 rounded-full bg-[#fdecea] flex items-center justify-center mb-3">
                      <span className="material-symbols-outlined text-[18px] text-[#c0392b]">
                        edit_note
                      </span>
                    </div>
                    <p className="text-xs text-[#5f5e5e] uppercase tracking-wide font-semibold">
                      Revizyon İstenen
                    </p>
                    <p
                      className="text-2xl font-bold text-[#c0392b] mt-1"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {profil.istatistikler.revizyonIstenen}
                    </p>
                  </div>
                </div>

                {pastaVerisi.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-sm p-5">
                    <h3 className="text-sm font-bold text-[#281717] mb-3">
                      Rapor Dağılımım
                    </h3>
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie
                          data={pastaVerisi}
                          dataKey="deger"
                          nameKey="ad"
                          cx="50%"
                          cy="50%"
                          outerRadius={75}
                          label={({ ad, deger }) => `${ad}: ${deger}`}
                        >
                          {pastaVerisi.map((d) => (
                            <Cell key={d.ad} fill={d.renk} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#f0eeed] flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#fdf2f2] flex items-center justify-center">
                      <span className="material-symbols-outlined text-[18px] text-[#b1002c]">
                        summarize
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#281717]">
                      Son Raporlarım
                    </h3>
                  </div>
                  {profil.sonRaporlar.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="w-14 h-14 rounded-full bg-[#f0eeed] flex items-center justify-center mx-auto mb-3">
                        <span className="material-symbols-outlined text-[26px] text-[#9b9b9b]">
                          description
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#281717]">
                        Henüz rapor göndermedin
                      </p>
                      <p className="text-xs text-[#5f5e5e] mt-1">
                        İlk günlük raporunu göndererek başla.
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="text-xs text-[#5f5e5e] border-b border-[#e6e2e1]">
                          <th className="py-2.5 px-5 font-semibold">Tarih</th>
                          <th className="py-2.5 px-5 font-semibold">Durum</th>
                          <th className="py-2.5 px-5 font-semibold"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {profil.sonRaporlar.map((r) => (
                          <tr
                            key={r.RaporID}
                            className="border-b border-[#f0eeed] last:border-0 hover:bg-[#faf9f8]"
                          >
                            <td className="py-2.5 px-5 text-sm text-[#281717]">
                              {new Date(r.Tarih).toLocaleDateString("tr-TR", {
                                day: "2-digit",
                                month: "long",
                                year: "numeric",
                              })}
                            </td>
                            <td className="py-2.5 px-5">
                              <span
                                className={`px-2 py-0.5 rounded-md text-xs font-semibold border ${onayDurumuRengi(r.OnayDurumu)}`}
                              >
                                {r.OnayDurumu}
                              </span>
                            </td>
                            <td className="py-2.5 px-5 text-right">
                              {r.OnayDurumu === "Revizyon İstendi" && (
                                <button
                                  onClick={() =>
                                    navigate(`/rapor-duzenle/${r.RaporID}`)
                                  }
                                  className="text-xs font-semibold text-[#b26a00] hover:underline"
                                >
                                  Düzenle ve Gönder
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            )}

            {aktifTab === "raporlar" && (
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-[#f0eeed] flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#fdf2f2] flex items-center justify-center">
                      <span className="material-symbols-outlined text-[18px] text-[#b1002c]">
                        history
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#281717]">
                      Raporlarım
                    </h3>
                  </div>
                  <span className="text-xs text-[#5f5e5e] bg-[#f7f5f4] px-3 py-1 rounded-full">
                    {filtreliTumRaporlar.length} rapor
                  </span>
                </div>

                <div className="px-5 py-3 border-b border-[#f0eeed] flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[#5f5e5e]">Başlangıç:</label>
                    <input
                      type="date"
                      value={filtreBaslangic}
                      onChange={(e) => setFiltreBaslangic(e.target.value)}
                      className="border border-[#e2dfde] rounded-md px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[#5f5e5e]">Bitiş:</label>
                    <input
                      type="date"
                      value={filtreBitis}
                      onChange={(e) => setFiltreBitis(e.target.value)}
                      className="border border-[#e2dfde] rounded-md px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                    />
                  </div>
                  {(filtreBaslangic || filtreBitis) && (
                    <button
                      onClick={() => {
                        setFiltreBaslangic("");
                        setFiltreBitis("");
                      }}
                      className="text-xs font-semibold text-[#b1002c] hover:underline"
                    >
                      Filtreyi Temizle
                    </button>
                  )}
                </div>

                {tumRaporlarYukleniyor ? (
                  <div className="p-5 flex flex-col gap-2">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="bg-[#f7f5f4] rounded-lg h-10 animate-pulse"
                      />
                    ))}
                  </div>
                ) : filtreliTumRaporlar.length === 0 ? (
                  <div className="text-center py-10">
                    <div className="w-14 h-14 rounded-full bg-[#f0eeed] flex items-center justify-center mx-auto mb-3">
                      <span className="material-symbols-outlined text-[26px] text-[#9b9b9b]">
                        {tumRaporlar.length === 0
                          ? "description"
                          : "filter_alt_off"}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#281717]">
                      {tumRaporlar.length === 0
                        ? "Henüz rapor göndermedin"
                        : "Bu aralıkta rapor bulunamadı"}
                    </p>
                    <p className="text-xs text-[#5f5e5e] mt-1">
                      {tumRaporlar.length === 0
                        ? "İlk günlük raporunu göndererek başla."
                        : "Farklı bir tarih aralığı dener misin?"}
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="text-xs text-[#5f5e5e] border-b border-[#e6e2e1]">
                        <th className="py-2.5 px-5 font-semibold">Tarih</th>
                        <th className="py-2.5 px-5 font-semibold">Durum</th>
                        <th className="py-2.5 px-5 font-semibold"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtreliTumRaporlar.map((r) => (
                        <tr
                          key={r.RaporID}
                          className="border-b border-[#f0eeed] last:border-0 hover:bg-[#faf9f8]"
                        >
                          <td className="py-2.5 px-5 text-sm text-[#281717]">
                            {new Date(r.Tarih).toLocaleDateString("tr-TR", {
                              day: "2-digit",
                              month: "long",
                              year: "numeric",
                            })}
                          </td>
                          <td className="py-2.5 px-5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-xs font-semibold border ${onayDurumuRengi(r.OnayDurumu)}`}
                            >
                              {r.OnayDurumu}
                            </span>
                          </td>
                          <td className="py-2.5 px-5 text-right">
                            {r.OnayDurumu === "Revizyon İstendi" && (
                              <button
                                onClick={() =>
                                  navigate(`/rapor-duzenle/${r.RaporID}`)
                                }
                                className="text-xs font-semibold text-[#b26a00] hover:underline"
                              >
                                Düzenle ve Gönder
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {aktifTab === "gorevler" && (
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-[#f0eeed] flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#eafaf1] flex items-center justify-center">
                      <span className="material-symbols-outlined text-[18px] text-[#1e7e42]">
                        task_alt
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#281717]">
                      Görevlerim
                    </h3>
                  </div>
                  {gorevler.length > 0 && (
                    <span className="text-xs text-[#5f5e5e] bg-[#f7f5f4] px-3 py-1 rounded-full">
                      {gorevler.filter((g) => g.Durum === "Tamamlandı").length}/
                      {gorevler.length} tamamlandı
                    </span>
                  )}
                </div>
                <div className="p-5">
                  {gorevlerYukleniyor ? (
                    <div className="flex flex-col gap-2">
                      {[1, 2].map((i) => (
                        <div
                          key={i}
                          className="bg-[#f7f5f4] rounded-lg h-14 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : gorevler.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="w-14 h-14 rounded-full bg-[#f0eeed] flex items-center justify-center mx-auto mb-3">
                        <span className="material-symbols-outlined text-[26px] text-[#9b9b9b]">
                          task_alt
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#281717]">
                        Henüz görev yok
                      </p>
                      <p className="text-xs text-[#5f5e5e] mt-1">
                        Mentörünüz size bir görev atadığında burada görünecek.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col divide-y divide-[#f0eeed]">
                      {gorevler.map((g) => {
                        const tamamlandi = g.Durum === "Tamamlandı";

                        return (
                          <div key={g.GorevID} className="py-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <p
                                    className={`text-sm font-semibold ${
                                      tamamlandi
                                        ? "text-[#9b9b9b] line-through"
                                        : "text-[#281717]"
                                    }`}
                                  >
                                    {g.Baslik}
                                  </p>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${gorevDurumRengi(g.Durum)}`}
                                  >
                                    {g.Durum}
                                  </span>
                                </div>
                                {g.Aciklama && (
                                  <p className="text-xs text-[#5f5e5e] mt-1">
                                    {g.Aciklama}
                                  </p>
                                )}
                                <p className="text-[10px] text-[#9b9b9b] mt-1">
                                  {tamamlandi
                                    ? `Onaylandı: ${new Date(g.TamamlanmaTarihi).toLocaleDateString("tr-TR")}`
                                    : `Atandı: ${new Date(g.OlusturmaTarihi).toLocaleDateString("tr-TR")}`}
                                </p>
                              </div>
                              {g.Durum === "Devam Ediyor" && (
                                <button
                                  onClick={() =>
                                    handleBildirimFormunuAc(g.GorevID)
                                  }
                                  className="shrink-0 px-3 py-1.5 bg-[#f7f5f4] hover:bg-[#b1002c] hover:text-white text-[#b1002c] rounded-md text-xs font-semibold transition-colors"
                                >
                                  {acikBildirimGorevId === g.GorevID
                                    ? "Vazgeç"
                                    : "Tamamladım, bildir"}
                                </button>
                              )}
                            </div>

                            {acikBildirimGorevId === g.GorevID && (
                              <div className="mt-2 flex flex-col gap-2 bg-[#faf9f8] border border-[#e6e2e1] rounded-md p-3">
                                <textarea
                                  value={bildirimNotu}
                                  onChange={(e) =>
                                    setBildirimNotu(e.target.value)
                                  }
                                  rows={2}
                                  placeholder="Nasıl tamamladığını kısaca yaz (opsiyonel)..."
                                  className="w-full text-xs border border-[#e2dfde] rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                                />
                                <input
                                  type="file"
                                  onChange={(e) =>
                                    setBildirimDosyasi(
                                      e.target.files[0] || null,
                                    )
                                  }
                                  className="text-xs text-[#5f5e5e]"
                                />
                                <button
                                  onClick={() => handleGorevTamamla(g.GorevID)}
                                  disabled={tamamlaniyorId === g.GorevID}
                                  className="self-end px-3 py-1.5 bg-[#b1002c] hover:bg-[#920022] text-white rounded-md text-xs font-semibold transition-colors disabled:opacity-50"
                                >
                                  {tamamlaniyorId === g.GorevID
                                    ? "Gönderiliyor..."
                                    : "Gönder"}
                                </button>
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

            {aktifTab === "profil" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 flex flex-col gap-6">
                  <div className="bg-gradient-to-br from-[#3f2b2b] to-[#150f0f] text-white rounded-lg p-6 flex items-center gap-5">
                    <ProfilFotoYukleyici
                      fotoYolu={profil.stajyer.ProfilFotografi}
                      adSoyad={profil.stajyer.AdSoyad}
                      boyut="w-20 h-20"
                      onYuklendi={profilGetir}
                    />
                    <div>
                      <p
                        className="text-lg font-bold"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {profil.stajyer.AdSoyad}
                      </p>
                      <p className="text-sm text-white/70 mt-0.5">
                        {profil.stajyer.Departman}
                      </p>
                      <span className="inline-block mt-2 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/15">
                        {profil.stajyer.Durum}
                      </span>
                    </div>
                  </div>

                  <div className="bg-white border border-[#e6e2e1] rounded-lg p-6">
                    <h3 className="text-sm font-bold text-[#281717] mb-4">
                      Hesap Bilgileri
                    </h3>
                    <div className="flex flex-col divide-y divide-[#f0eeed] mb-4">
                      <div className="flex items-center gap-3 py-3">
                        <span className="material-symbols-outlined text-[18px] text-[#b1002c]">
                          mail
                        </span>
                        <div>
                          <p className="text-[10px] text-[#9b9b9b] uppercase tracking-wide">
                            E-posta
                          </p>
                          <p className="text-sm text-[#281717]">
                            {profil.stajyer.Email}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 py-3">
                        <span className="material-symbols-outlined text-[18px] text-[#b1002c]">
                          apartment
                        </span>
                        <div>
                          <p className="text-[10px] text-[#9b9b9b] uppercase tracking-wide">
                            Departman
                          </p>
                          <p className="text-sm text-[#281717]">
                            {profil.stajyer.Departman}
                          </p>
                        </div>
                      </div>
                    </div>

                    <form
                      onSubmit={handleKaydet}
                      className="flex flex-col gap-4 pt-2 border-t border-[#f0eeed]"
                    >
                      {kaydetHatasi && (
                        <div className="bg-[#fdecea] text-[#c0392b] border border-[#f5c2c0] rounded-md px-3 py-2 text-xs">
                          {kaydetHatasi}
                        </div>
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#5f5e5e] mb-1">
                            Telefon
                          </label>
                          <input
                            type="text"
                            value={formTelefon}
                            onChange={(e) => setFormTelefon(e.target.value)}
                            className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#5f5e5e] mb-1">
                            Üniversite
                          </label>
                          <input
                            type="text"
                            value={formUniversite}
                            onChange={(e) => setFormUniversite(e.target.value)}
                            className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#5f5e5e] mb-1">
                            Bölüm
                          </label>
                          <input
                            type="text"
                            value={formBolum}
                            onChange={(e) => setFormBolum(e.target.value)}
                            className="w-full border border-[#e2dfde] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={kaydediliyor}
                        className="self-start px-5 py-2 rounded-full text-sm font-semibold bg-[#b1002c] hover:bg-[#920022] text-white transition-colors disabled:opacity-50"
                      >
                        {kaydediliyor ? "Kaydediliyor..." : "Kaydet"}
                      </button>
                    </form>
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="bg-white border border-[#e6e2e1] rounded-lg p-5">
                    <div className="w-10 h-10 rounded-full bg-[#fdf2f2] flex items-center justify-center mb-3">
                      <span className="material-symbols-outlined text-[20px] text-[#b1002c]">
                        lock
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#281717] mb-1">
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

                  {profil.kalanGun !== null && (
                    <div className="bg-gradient-to-br from-[#b1002c] to-[#7a0020] text-white rounded-lg p-5">
                      <span className="material-symbols-outlined text-[24px] mb-2 block">
                        event_available
                      </span>
                      <p
                        className="text-2xl font-bold"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {profil.kalanGun}
                      </p>
                      <p className="text-xs text-white/80">gün kaldı</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>

          <aside className="w-full lg:w-72 shrink-0 flex flex-col gap-4">
            <div className="bg-white border border-[#e6e2e1] rounded-lg p-5">
              <h3 className="text-sm font-bold text-[#281717] mb-1">
                Staja Başlangıç
              </h3>
              <p className="text-xs text-[#5f5e5e] mb-4">
                {tamamlananAdim}/{kontrolListesi.length} adım tamamlandı
              </p>
              <div className="w-full h-1.5 bg-[#f0eeed] rounded-full overflow-hidden mb-4">
                <div
                  className="h-full bg-[#1e7e42] rounded-full transition-all"
                  style={{
                    width: `${(tamamlananAdim / kontrolListesi.length) * 100}%`,
                  }}
                />
              </div>
              <div className="flex flex-col gap-3">
                {kontrolListesi.map((adim, i) => (
                  <button
                    key={i}
                    onClick={adim.aksiyon}
                    disabled={adim.tamam || adim.devreDisi || !adim.aksiyon}
                    className={`flex items-center gap-2.5 text-left group ${
                      adim.aksiyon && !adim.tamam && !adim.devreDisi
                        ? "cursor-pointer"
                        : "cursor-default"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        adim.tamam
                          ? "bg-[#1e7e42]"
                          : "bg-[#f0eeed] border border-[#e2dfde]"
                      }`}
                    >
                      {adim.tamam && (
                        <span className="material-symbols-outlined text-white text-[13px]">
                          check
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        adim.tamam
                          ? "text-[#9b9b9b] line-through"
                          : "text-[#281717] group-hover:text-[#b1002c]"
                      } ${adim.devreDisi ? "opacity-50" : ""}`}
                    >
                      {adim.etiket}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#e6e2e1] rounded-lg p-5">
              <h3 className="text-sm font-bold text-[#281717] mb-2">
                Staj Defterim
              </h3>
              <p className="text-xs text-[#5f5e5e] mb-3">
                Onaylanmış tüm günlük raporlarınız resmi A4 staj defteri
                formatında indirilir. Word, düzenleyip kendi okulunun formatına
                uyarlamak isteyenler için; PDF, doğrudan yazdırmak isteyenler
                için uygundur.
              </p>
              {indirmeHatasi && (
                <div className="bg-[#fdecea] text-[#c0392b] border border-[#f5c2c0] rounded-md px-3 py-2 text-xs mb-3">
                  {indirmeHatasi}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  onClick={handleStajDefteriIndir}
                  disabled={indiriliyor || profil.istatistikler.onaylanan === 0}
                  className="flex-1 px-4 py-2 bg-[#b1002c] hover:bg-[#920022] text-white rounded-md text-xs font-semibold disabled:opacity-50 transition-colors"
                >
                  {indiriliyor ? "Hazırlanıyor..." : "Word"}
                </button>
                <button
                  onClick={handleStajDefteriPdfIndir}
                  disabled={
                    pdfIndiriliyor || profil.istatistikler.onaylanan === 0
                  }
                  className="flex-1 px-4 py-2 bg-[#281717] hover:bg-[#3d2a2a] text-white rounded-md text-xs font-semibold disabled:opacity-50 transition-colors"
                >
                  {pdfIndiriliyor ? "Hazırlanıyor..." : "PDF"}
                </button>
              </div>

              <button
                onClick={() => navigate("/sablon-tasarimi")}
                className="w-full mt-2 text-xs font-semibold text-[#b1002c] hover:underline"
              >
                Kendi şablonumu tasarla
              </button>
            </div>

            {profil.stajyer.Durum === "Pasif" && (
              <div className="bg-white border border-[#e6e2e1] rounded-lg p-5">
                <div className="flex items-center gap-2 mb-2">
                  <span className="material-symbols-outlined text-[18px] text-[#b26a00]">
                    workspace_premium
                  </span>
                  <h3 className="text-sm font-bold text-[#281717]">
                    Staj Sertifikam
                  </h3>
                </div>
                <p className="text-xs text-[#5f5e5e] mb-3">
                  Stajınızı başarıyla tamamladınız — resmi sertifikanızı buradan
                  indirebilirsiniz.
                </p>
                {sertifikaHatasi && (
                  <div className="bg-[#fdecea] text-[#c0392b] border border-[#f5c2c0] rounded-md px-3 py-2 text-xs mb-3">
                    {sertifikaHatasi}
                  </div>
                )}
                <button
                  onClick={handleSertifikaIndir}
                  disabled={sertifikaIndiriliyor}
                  className="w-full px-4 py-2 bg-[#b26a00] hover:bg-[#7a4700] text-white rounded-md text-xs font-semibold disabled:opacity-50 transition-colors"
                >
                  {sertifikaIndiriliyor
                    ? "Hazırlanıyor..."
                    : "Sertifikayı İndir (PDF)"}
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export default StajyerPaneli;
