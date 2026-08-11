import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { API_URL } from "../config";

// Token'ın içinden gerçek KullaniciID'yi okuyoruz (giriş yapan herkes için, role bakılmaksızın)
function tokenKullaniciIdOku() {
  try {
    const token = localStorage.getItem("token");
    if (!token) return null;
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.kullaniciId;
  } catch {
    return null;
  }
}

const AKTIF_KULLANICI_ID = tokenKullaniciIdOku();
const AKTIF_STAJYER_ID = localStorage.getItem("stajyerId") || 1;

function TopluluAlani() {
  const navigate = useNavigate();
  const [stajyerBilgi, setStajyerBilgi] = useState({
    adSoyad: localStorage.getItem("stajyerAdi") || "HAUS Stajyeri",
    departman: "Stajyer",
  });

  const [gonderiler, setGonderiler] = useState([]);
  const [seciliKategori, setSeciliKategori] = useState("Tümü");
  const [aramaMetni, setAramaMetni] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [dahaFazlaYukleniyor, setDahaFazlaYukleniyor] = useState(false);

  // Sayfalama durumları
  const [sayfa, setSayfa] = useState(1);
  const [toplamSayfa, setToplamSayfa] = useState(1);
  const [gundem, setGundem] = useState(null);
  const [siliniyorId, setSiliniyorId] = useState(null);

  // Form Durumları
  const [baslik, setBaslik] = useState("");
  const [icerik, setIcerik] = useState("");
  const [gorselDosyasi, setGorselDosyasi] = useState(null);
  const [kategori, setKategori] = useState("Genel");
  const [gorselInputAcik, setGorselInputAcik] = useState(false);
  const [gonderiliyor, setGonderiliyor] = useState(false);

  // Etkileşim Durumları
  const [yeniYorumlar, setYeniYorumlar] = useState({});
  const [acikYorumlar, setAcikYorumlar] = useState({});
  const [kaydedilenler, setKaydedilenler] = useState({});
  const [kopyalandiId, setKopyalandiId] = useState(null);

  // 1. Gönderileri Getir (ilk sayfa, listeyi sıfırlar)
  const gonderileriGetir = async () => {
    setYukleniyor(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        API_URL + "/api/community/gonderiler?sayfa=1",
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) throw new Error("Gönderiler getirilemedi.");
      const data = await response.json();
      setGonderiler(data.gonderiler);
      setSayfa(data.sayfa);
      setToplamSayfa(data.toplamSayfa);
      setGundem(data.gundem || null);
    } catch (err) {
      console.error(err);
    } finally {
      setYukleniyor(false);
    }
  };

  // 2. Daha fazla gönderi yükle (mevcut listenin sonuna ekler)
  const dahaFazlaYukle = async () => {
    const sonrakiSayfa = sayfa + 1;
    setDahaFazlaYukleniyor(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `${API_URL}/api/community/gonderiler?sayfa=${sonrakiSayfa}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) throw new Error("Gönderiler getirilemedi.");
      const data = await response.json();
      setGonderiler((prev) => [...prev, ...data.gonderiler]);
      setSayfa(data.sayfa);
      setToplamSayfa(data.toplamSayfa);
    } catch (err) {
      console.error(err);
    } finally {
      setDahaFazlaYukleniyor(false);
    }
  };

  const handleGonderiSil = async (gonderiId) => {
    if (!window.confirm("Bu gönderiyi silmek istediğine emin misin?")) return;
    setSiliniyorId(gonderiId);
    try {
      const token = localStorage.getItem("token");
      await fetch(`${API_URL}/api/community/gonderi/${gonderiId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setGonderiler((prev) => prev.filter((g) => g.GonderiID !== gonderiId));
    } catch (err) {
      console.error(err);
    } finally {
      setSiliniyorId(null);
    }
  };

  // Gerçek profil bilgisini API'den çek (localStorage'da adSoyad hiç saklanmıyordu)
  const profilBilgisiniGetir = async () => {
    try {
      const token = localStorage.getItem("token");
      const rol = localStorage.getItem("rol");

      let endpoint = "/api/stajyer/profil";
      if (rol === "Mentor") endpoint = "/api/mentor/profil";
      else if (rol === "IK") endpoint = "/api/ik/profil";

      const response = await fetch(API_URL + endpoint, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return;
      const data = await response.json();

      if (rol === "Stajyer") {
        setStajyerBilgi({
          adSoyad: data.stajyer.AdSoyad,
          departman: data.stajyer.Departman,
          rol: rol,
        });
      } else if (rol === "Mentor") {
        setStajyerBilgi({
          adSoyad: data.AdSoyad,
          departman: data.Departman,
          rol: rol,
        });
      } else if (rol === "IK") {
        setStajyerBilgi({
          adSoyad: "İnsan Kaynakları",
          departman: "İK",
          rol: rol,
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    profilBilgisiniGetir();
    gonderileriGetir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Profil Başharfleri Hesabı
  const profilBasHarfleri = stajyerBilgi.adSoyad
    ? stajyerBilgi.adSoyad
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : "ST";

  const handleBegeni = async (gonderiId) => {
    try {
      const token = localStorage.getItem("token");
      await fetch(API_URL + "/api/community/gonderi-begen", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ gonderiId }),
      });
      gonderileriGetir();
    } catch (err) {
      console.error(err);
    }
  };

  const handleYorumGonder = async (gonderiId) => {
    const metin = yeniYorumlar[gonderiId];
    if (!metin || !metin.trim()) return;

    try {
      const token = localStorage.getItem("token");
      await fetch(API_URL + "/api/community/yorum-yap", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gonderiId,
          yorumMetni: metin,
        }),
      });
      setYeniYorumlar({ ...yeniYorumlar, [gonderiId]: "" });
      gonderileriGetir();
    } catch (err) {
      console.error(err);
    }
  };

  const handleGonderiPaylas = async (e) => {
    e.preventDefault();
    if (!icerik.trim()) return;

    setGonderiliyor(true);
    const nihaiBaslik = baslik.trim() || icerik.trim().slice(0, 40) + "...";

    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("baslik", nihaiBaslik);
      formData.append("icerik", icerik);
      formData.append("kategori", kategori);
      if (gorselDosyasi) {
        formData.append("gorsel", gorselDosyasi);
      }

      await fetch(API_URL + "/api/community/gonderi-olustur", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      setBaslik("");
      setIcerik("");
      setGorselDosyasi(null);
      setGorselInputAcik(false);
      setKategori("Genel");
      await gonderileriGetir();
    } catch (err) {
      console.error(err);
    } finally {
      setGonderiliyor(false);
    }
  };

  const BaglantiyiKopyala = (id) => {
    navigator.clipboard.writeText(window.location.href);
    setKopyalandiId(id);
    setTimeout(() => setKopyalandiId(null), 2000);
  };

  const KaydetToggle = (id) => {
    setKaydedilenler({ ...kaydedilenler, [id]: !kaydedilenler[id] });
  };

  // Filtreleme (şu an yüklenmiş olan sayfalar üzerinde, client-side)
  const filtreliGonderiler = gonderiler.filter((g) => {
    const kategoriUyumlu =
      seciliKategori === "Tümü" || g.Kategori === seciliKategori;
    const aramaUyumlu =
      (g.Baslik && g.Baslik.toLowerCase().includes(aramaMetni.toLowerCase())) ||
      (g.Icerik && g.Icerik.toLowerCase().includes(aramaMetni.toLowerCase())) ||
      (g.AdSoyad && g.AdSoyad.toLowerCase().includes(aramaMetni.toLowerCase()));
    return kategoriUyumlu && aramaUyumlu;
  });

  const kategoriBadge = (k) => {
    if (k === "Duyuru")
      return {
        text: "📢 Duyuru",
        style: "bg-red-50 text-red-600 border-red-200",
      };
    if (k === "Teknik")
      return {
        text: "💻 Teknik",
        style: "bg-blue-50 text-blue-600 border-blue-200",
      };
    if (k === "Soru")
      return {
        text: "❓ Soru",
        style: "bg-amber-50 text-amber-600 border-amber-200",
      };
    return {
      text: "💬 Genel",
      style: "bg-gray-100 text-gray-600 border-gray-200",
    };
  };

  return (
    <div className="min-h-screen bg-[#f3f4f6] text-gray-900 py-6 px-3 sm:px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* ================= 1. SOL YAN PANEL ================= */}
        <div className="hidden lg:block lg:col-span-1 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="h-20 bg-gradient-to-r from-[#b1002c] to-[#70001c]" />
            <div className="px-4 pb-4 pt-0 relative text-center">
              <div className="w-16 h-16 rounded-full bg-white p-1 mx-auto -mt-8 shadow-md">
                <div className="w-full h-full rounded-full bg-[#b1002c] text-white font-bold flex items-center justify-center text-lg">
                  {profilBasHarfleri}
                </div>
              </div>
              <h3 className="font-bold text-gray-900 mt-2 text-base">
                {stajyerBilgi.adSoyad}
              </h3>
              <span
                className={`inline-block mt-1 text-[9px] font-bold px-2 py-0.5 rounded-full ${
                  stajyerBilgi.rol === "Mentor"
                    ? "bg-[#eaf2fd] text-[#2563eb]"
                    : stajyerBilgi.rol === "IK"
                      ? "bg-[#fdf2f2] text-[#b1002c]"
                      : "bg-[#eafaf1] text-[#1e7e42]"
                }`}
              >
                {stajyerBilgi.rol === "IK" ? "İK" : stajyerBilgi.rol}
              </span>
              <p className="text-xs text-gray-500 mt-1">
                {stajyerBilgi.departman}
              </p>

              <button
                onClick={() => {
                  const rol = localStorage.getItem("rol");
                  if (rol === "IK") navigate("/ik");
                  else if (rol === "Mentor") navigate("/mentor");
                  else navigate("/stajyer");
                }}
                className="mt-2 text-[10px] font-semibold text-[#b1002c] hover:underline"
              >
                Profili Düzenle
              </button>

              <div className="mt-4 pt-3 border-t border-gray-100 flex justify-around text-center">
                <div>
                  <p className="text-xs text-gray-400">Gönderiler</p>
                  <p className="font-bold text-sm text-gray-800">
                    {gonderiler.length}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={() => navigate("/mesajlar")}
            className="w-full bg-white rounded-2xl border border-gray-100 p-4 flex items-center gap-3 hover:-translate-y-0.5 transition-all"
            style={{
              boxShadow:
                "0 1px 3px rgba(40,23,23,0.05), 0 8px 24px rgba(40,23,23,0.04)",
            }}
          >
            <div className="w-9 h-9 rounded-full bg-[#fdf2f2] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px] text-[#b1002c]">
                chat
              </span>
            </div>
            <div className="text-left">
              <p className="text-xs font-bold text-gray-900">Mesajlar</p>
              <p className="text-[10px] text-gray-400">
                Stajyerlerle birebir konuş
              </p>
            </div>
          </button>

          <div
            className="bg-white rounded-2xl border border-gray-100 p-4 space-y-2"
            style={{
              boxShadow:
                "0 1px 3px rgba(40,23,23,0.05), 0 8px 24px rgba(40,23,23,0.04)",
            }}
          >
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
              Kategoriler
            </p>
            {[
              { ad: "Tümü", ikon: "apps" },
              { ad: "Genel", ikon: "chat_bubble" },
              { ad: "Teknik", ikon: "code" },
              { ad: "Duyuru", ikon: "campaign" },
              { ad: "Soru", ikon: "help" },
            ].map(({ ad: kat, ikon }) => (
              <button
                key={kat}
                onClick={() => setSeciliKategori(kat)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
                  seciliKategori === kat
                    ? "bg-[#b1002c] text-white shadow-sm"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">
                  {ikon}
                </span>
                <span className="flex-1">{kat}</span>
                {seciliKategori === kat && (
                  <span className="material-symbols-outlined text-[14px]">
                    check
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ================= 2. ORTA AKIŞ ================= */}
        <div className="lg:col-span-2 space-y-5">
          <div
            className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3 relative overflow-hidden"
            style={{
              boxShadow:
                "0 2px 8px rgba(40,23,23,0.06), 0 12px 32px rgba(40,23,23,0.04)",
            }}
          >
            <div
              className="absolute top-0 left-0 right-0 h-1"
              style={{
                background: "linear-gradient(90deg, #b1002c, #f5829b, #b1002c)",
              }}
            />
            <div className="flex gap-3">
              <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#b1002c] to-[#e0335c] text-white font-bold flex items-center justify-center text-sm shrink-0 shadow-sm">
                {profilBasHarfleri}
              </div>
              <div className="flex-1 space-y-2">
                <input
                  type="text"
                  value={baslik}
                  onChange={(e) => setBaslik(e.target.value)}
                  placeholder="Başlık (Opsiyonel)"
                  className="w-full text-sm font-bold border-b border-gray-100 pb-2 focus:outline-none focus:border-[#b1002c] transition-colors"
                  style={{ fontFamily: "var(--font-display)" }}
                />
                <textarea
                  value={icerik}
                  onChange={(e) => setIcerik(e.target.value)}
                  rows={2}
                  placeholder={`Ne düşünüyorsun, ${stajyerBilgi.adSoyad}?`}
                  className="w-full text-sm text-gray-800 focus:outline-none resize-none placeholder-gray-400"
                />
              </div>
            </div>

            {/* Sadece Butona Basılınca Açılan Görsel Yükleyici */}
            {gorselInputAcik && (
              <div className="pt-2 border-t border-gray-100 animate-fade-in">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setGorselDosyasi(e.target.files[0] || null)}
                  className="w-full text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#fdf2f2] file:text-[#b1002c] file:text-xs file:font-semibold hover:file:bg-red-100"
                />
                {gorselDosyasi && (
                  <p className="text-[11px] text-gray-500 mt-1">
                    Seçilen dosya: {gorselDosyasi.name}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <button
                  type="button"
                  onClick={() => setGorselInputAcik(!gorselInputAcik)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 font-semibold ${
                    gorselInputAcik
                      ? "bg-red-50 text-[#b1002c]"
                      : "hover:bg-gray-100 text-gray-600"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    image
                  </span>
                  <span className="hidden sm:inline">Görsel</span>
                </button>
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                  className="bg-gray-50 border border-gray-200 text-xs font-semibold rounded-lg px-2.5 py-1.5 focus:outline-none cursor-pointer"
                >
                  <option value="Genel">💬 Genel</option>
                  <option value="Teknik">💻 Teknik</option>
                  <option value="Duyuru">📢 Duyuru</option>
                  <option value="Soru">❓ Soru</option>
                </select>
              </div>

              <button
                onClick={handleGonderiPaylas}
                disabled={gonderiliyor || !icerik.trim()}
                className="px-6 py-2 bg-[#b1002c] hover:bg-[#920022] text-white font-semibold text-xs rounded-full transition-all disabled:opacity-40 hover:-translate-y-0.5"
                style={{ boxShadow: "0 4px 12px rgba(177,0,44,0.25)" }}
              >
                {gonderiliyor ? "Paylaşılıyor..." : "Paylaş"}
              </button>
            </div>
          </div>

          <div className="relative">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-[18px]">
              search
            </span>
            <input
              type="text"
              value={aramaMetni}
              onChange={(e) => setAramaMetni(e.target.value)}
              placeholder="Akışta ara (içerik, stajyer adı, konu)..."
              className="w-full bg-white border border-gray-200 rounded-full pl-11 pr-4 py-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c] transition-shadow"
            />
          </div>

          {yukleniyor ? (
            <div className="text-center py-10 text-gray-400 text-xs">
              Akış yükleniyor...
            </div>
          ) : filtreliGonderiler.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-gray-300">
              <span className="material-symbols-outlined text-[40px] text-gray-300">
                forum
              </span>
              <p className="text-sm font-bold text-gray-700 mt-2">
                Henüz bir paylaşım yok
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Bir soru sor, bir ipucu paylaş — ilk gönderiyi sen yap!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filtreliGonderiler.map((g) => {
                const badge = kategoriBadge(g.Kategori);
                const imgMatch = g.Icerik
                  ? g.Icerik.match(/<img[^>]+src="([^">]+)"/)
                  : null;
                const gorselSrc = imgMatch ? imgMatch[1] : null;
                const temizMetin = g.Icerik
                  ? g.Icerik.replace(/<img[^>]*>/gi, "").trim()
                  : "";

                return (
                  <div
                    key={g.GonderiID}
                    className="bg-white rounded-2xl border border-gray-100 hover:-translate-y-0.5 transition-all overflow-hidden"
                    style={{
                      boxShadow:
                        "0 1px 3px rgba(40,23,23,0.05), 0 8px 24px rgba(40,23,23,0.04)",
                    }}
                  >
                    <div className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#b1002c] to-[#f5829b] text-white font-bold flex items-center justify-center text-xs shadow-sm">
                          {g.AdSoyad
                            ? g.AdSoyad.split(" ")
                                .map((n) => n[0])
                                .join("")
                                .toUpperCase()
                            : "ST"}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4
                              className="text-sm font-bold text-gray-900 leading-tight"
                              style={{ fontFamily: "var(--font-display)" }}
                            >
                              {g.AdSoyad}
                            </h4>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                g.YazarRol === "Mentor"
                                  ? "bg-[#eaf2fd] text-[#2563eb]"
                                  : g.YazarRol === "IK"
                                    ? "bg-[#fdf2f2] text-[#b1002c]"
                                    : "bg-[#eafaf1] text-[#1e7e42]"
                              }`}
                            >
                              {g.YazarRol === "IK" ? "İK" : g.YazarRol}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-400">
                            {g.Departman || "Stajyer"} •{" "}
                            {new Date(g.OlusturmaTarihi).toLocaleDateString(
                              "tr-TR",
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${badge.style}`}
                        >
                          {badge.text}
                        </span>
                        {String(g.YazarKullaniciID) ===
                          String(AKTIF_KULLANICI_ID) && (
                          <button
                            onClick={() => handleGonderiSil(g.GonderiID)}
                            disabled={siliniyorId === g.GonderiID}
                            title="Gönderiyi Sil"
                            className="text-gray-300 hover:text-[#c0392b] transition-colors disabled:opacity-50"
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              delete
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="px-4 pb-3 space-y-2">
                      {g.Baslik && (
                        <h3 className="text-sm font-bold text-gray-900">
                          {g.Baslik}
                        </h3>
                      )}
                      <p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">
                        {temizMetin}
                      </p>
                    </div>

                    {gorselSrc && (
                      <div className="w-full bg-gray-100 max-h-80 overflow-hidden flex items-center justify-center border-y border-gray-100">
                        <img
                          src={gorselSrc}
                          alt="Paylaşım Medyası"
                          className="w-full object-cover max-h-80"
                        />
                      </div>
                    )}

                    {/* Beğeni/Yorum özet satırı */}
                    {(g.BegeniSayisi > 0 ||
                      (g.yorumlar && g.yorumlar.length > 0)) && (
                      <div className="px-4 pb-2 flex items-center justify-between text-[11px] text-gray-500">
                        {g.BegeniSayisi > 0 ? (
                          <span className="flex items-center gap-1">
                            <span className="w-4 h-4 rounded-full bg-[#b1002c] text-white flex items-center justify-center text-[9px]">
                              ❤
                            </span>
                            {g.BegeniSayisi}
                          </span>
                        ) : (
                          <span />
                        )}
                        {g.yorumlar && g.yorumlar.length > 0 && (
                          <button
                            onClick={() =>
                              setAcikYorumlar({
                                ...acikYorumlar,
                                [g.GonderiID]: !acikYorumlar[g.GonderiID],
                              })
                            }
                            className="hover:underline"
                          >
                            {g.yorumlar.length} yorum
                          </button>
                        )}
                      </div>
                    )}

                    <div className="px-2 py-1 border-t border-gray-100 grid grid-cols-3 text-xs text-gray-600 font-semibold">
                      <button
                        onClick={() => handleBegeni(g.GonderiID)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          favorite
                        </span>
                        Beğen
                      </button>

                      <button
                        onClick={() =>
                          setAcikYorumlar({
                            ...acikYorumlar,
                            [g.GonderiID]: !acikYorumlar[g.GonderiID],
                          })
                        }
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          chat_bubble
                        </span>
                        Yorum Yap
                      </button>

                      <button
                        onClick={() => BaglantiyiKopyala(g.GonderiID)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {kopyalandiId === g.GonderiID ? "check" : "share"}
                        </span>
                        {kopyalandiId === g.GonderiID ? "Kopyalandı" : "Paylaş"}
                      </button>
                    </div>

                    {acikYorumlar[g.GonderiID] && (
                      <div className="px-4 pb-4 pt-2 border-t border-gray-100 space-y-3">
                        {g.yorumlar && g.yorumlar.length > 0 ? (
                          g.yorumlar.map((y) => (
                            <div
                              key={y.YorumID}
                              className="flex items-start gap-2"
                            >
                              <div className="w-8 h-8 rounded-full bg-gray-300 text-white font-bold flex items-center justify-center text-[10px] shrink-0">
                                {y.AdSoyad
                                  ? y.AdSoyad.split(" ")
                                      .map((n) => n[0])
                                      .join("")
                                      .toUpperCase()
                                  : "ST"}
                              </div>
                              <div className="flex-1 bg-gray-100 rounded-2xl px-3 py-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-gray-800">
                                    {y.AdSoyad}
                                  </span>
                                  <span className="text-[10px] text-gray-400">
                                    {new Date(
                                      y.OlusturmaTarihi,
                                    ).toLocaleTimeString("tr-TR", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-700 mt-0.5">
                                  {y.YorumMetni}
                                </p>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-[11px] text-gray-400 italic">
                            İlk yorumu sen yaz...
                          </p>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <div className="w-8 h-8 rounded-full bg-[#b1002c] text-white font-bold flex items-center justify-center text-[10px] shrink-0">
                            {profilBasHarfleri}
                          </div>
                          <input
                            type="text"
                            value={yeniYorumlar[g.GonderiID] || ""}
                            onChange={(e) =>
                              setYeniYorumlar({
                                ...yeniYorumlar,
                                [g.GonderiID]: e.target.value,
                              })
                            }
                            placeholder="Yorum ekle..."
                            className="flex-1 bg-gray-100 border-0 rounded-full px-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                          />
                          <button
                            onClick={() => handleYorumGonder(g.GonderiID)}
                            className="px-3 py-2 bg-[#b1002c] text-white text-xs font-semibold rounded-full hover:bg-[#920022]"
                          >
                            Gönder
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {sayfa < toplamSayfa && (
                <div className="flex justify-center pt-2">
                  <button
                    onClick={dahaFazlaYukle}
                    disabled={dahaFazlaYukleniyor}
                    className="px-6 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-full shadow-sm transition-all disabled:opacity-50"
                  >
                    {dahaFazlaYukleniyor ? "Yükleniyor..." : "Daha Fazla Yükle"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ================= 3. SAĞ YAN PANEL ================= */}
        <div className="hidden lg:block lg:col-span-1 space-y-4">
          <div
            className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3"
            style={{
              boxShadow:
                "0 1px 3px rgba(40,23,23,0.05), 0 8px 24px rgba(40,23,23,0.04)",
            }}
          >
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1">
              🔥 Gündemdeki Konular
            </h3>
            {!gundem || (!gundem.enCokBegenilen && !gundem.populerKategori) ? (
              <p className="text-xs text-gray-400">
                Henüz yeterli veri yok, ilk gündem konusu sen olabilirsin!
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {gundem.enCokBegenilen && (
                  <div className="p-2 hover:bg-gray-50 rounded-xl transition-colors">
                    <p className="text-gray-400 text-[10px]">
                      En Çok Beğenilen
                    </p>
                    <p className="font-bold text-gray-800 truncate">
                      {gundem.enCokBegenilen.Baslik}
                    </p>
                    <p className="text-gray-400 text-[10px] mt-0.5">
                      ❤️ {gundem.enCokBegenilen.BegeniSayisi} beğeni
                    </p>
                  </div>
                )}
                {gundem.populerKategori && (
                  <div className="p-2 hover:bg-gray-50 rounded-xl transition-colors">
                    <p className="text-gray-400 text-[10px]">
                      En Popüler Kategori
                    </p>
                    <p className="font-bold text-gray-800">
                      {gundem.populerKategori.Kategori}
                    </p>
                    <p className="text-gray-400 text-[10px] mt-0.5">
                      {gundem.populerKategori.adet} gönderi
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-gradient-to-br from-[#b1002c] to-[#800020] text-white rounded-2xl p-4 shadow-md space-y-2">
            <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-md uppercase">
              📌 İK Duyurusu
            </span>
            <h4 className="text-xs font-bold pt-1">Günlük Rapor Onayları</h4>
            <p className="text-[11px] opacity-90 leading-relaxed">
              Günlük raporlarınızı eksiksiz doldurmayı unutmayınız.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TopluluAlani;
