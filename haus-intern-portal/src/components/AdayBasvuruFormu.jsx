import React, { useState } from "react";
import axios from "axios";
import hausLogo from "../assets/haus-logo.png";
import { API_URL } from "../config";

const UNIVERSITELER = [
  "Boğaziçi Üniversitesi",
  "İstanbul Teknik Üniversitesi",
  "Orta Doğu Teknik Üniversitesi",
  "Yıldız Teknik Üniversitesi",
  "İstanbul Üniversitesi",
  "İstanbul Üniversitesi-Cerrahpaşa",
  "Ankara Üniversitesi",
  "Hacettepe Üniversitesi",
  "Gazi Üniversitesi",
  "Marmara Üniversitesi",
  "Ege Üniversitesi",
  "Dokuz Eylül Üniversitesi",
  "Bilkent Üniversitesi",
  "Koç Üniversitesi",
  "Sabancı Üniversitesi",
  "Sakarya Üniversitesi",
  "Kocaeli Üniversitesi",
  "Bursa Uludağ Üniversitesi",
  "Bursa Teknik Üniversitesi",
  "Gebze Teknik Üniversitesi",
  "Eskişehir Osmangazi Üniversitesi",
  "Eskişehir Teknik Üniversitesi",
  "Anadolu Üniversitesi",
  "Selçuk Üniversitesi",
  "Necmettin Erbakan Üniversitesi",
  "Erciyes Üniversitesi",
  "Çukurova Üniversitesi",
  "Akdeniz Üniversitesi",
  "Karadeniz Teknik Üniversitesi",
  "Atatürk Üniversitesi",
  "Fırat Üniversitesi",
  "İnönü Üniversitesi",
  "Süleyman Demirel Üniversitesi",
  "Pamukkale Üniversitesi",
  "Trakya Üniversitesi",
  "TOBB Ekonomi ve Teknoloji Üniversitesi",
  "Yıldırım Beyazıt Üniversitesi",
  "Yeditepe Üniversitesi",
  "Bahçeşehir Üniversitesi",
  "İstanbul Aydın Üniversitesi",
  "Özyeğin Üniversitesi",
  "Işık Üniversitesi",
  "Çankaya Üniversitesi",
  "Atılım Üniversitesi",
  "Diğer",
];

const BOLUMLER = [
  // Üretim & Mekanik ağırlıklı (HAUS'un ana faaliyet alanı)
  "Makine Mühendisliği",
  "Endüstri Mühendisliği",
  "Mekatronik Mühendisliği",
  "Otomotiv Mühendisliği",
  "Malzeme Bilimi ve Mühendisliği",
  "Metalurji ve Malzeme Mühendisliği",
  "Endüstriyel Tasarım Mühendisliği",
  "Kimya Mühendisliği",

  // Elektrik & Yazılım (Ar-Ge / otomasyon tarafı)
  "Elektrik-Elektronik Mühendisliği",
  "Elektronik ve Haberleşme Mühendisliği",
  "Bilgisayar Mühendisliği",
  "Yazılım Mühendisliği",
  "Kontrol ve Otomasyon Mühendisliği",

  // Kalite & Çevre
  "Çevre Mühendisliği",

  // İdari birimler (İK, Finans, Bilgi İşlem departmanlarına başvuranlar)
  "İşletme",
  "Endüstri Mühendisliği ve İşletme",
  "İktisat",
  "İnsan Kaynakları Yönetimi",
  "Uluslararası Ticaret ve Lojistik",

  "Diğer",
];

function AdayBasvuruFormu() {
  const [formData, setFormData] = useState({
    ad_soyad: "",
    telefon: "",
    eposta: "",
    okul: "",
    bolum: "",
    bolum_kategorisi: "",
    sinif: "",
    departman: "",
  });

  const [cvDosya, setCvDosya] = useState(null);
  const [hatalar, setHatalar] = useState({});
  const [mesaj, setMesaj] = useState({ tip: "", metin: "" });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleDosyaChange = (e) => {
    const dosya = e.target.files[0];
    if (!dosya) return;

    if (dosya.type !== "application/pdf") {
      setHatalar((prev) => ({
        ...prev,
        cv: "Sadece PDF formatı kabul edilir.",
      }));
      return;
    }
    if (dosya.size > 5 * 1024 * 1024) {
      setHatalar((prev) => ({ ...prev, cv: "Dosya boyutu 5MB'ı geçemez." }));
      return;
    }
    setHatalar((prev) => ({ ...prev, cv: undefined }));
    setCvDosya(dosya);
  };

  const validate = () => {
    const yeniHatalar = {};
    if (!formData.ad_soyad.trim())
      yeniHatalar.ad_soyad = "Ad Soyad zorunludur.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.eposta))
      yeniHatalar.eposta = "Geçerli bir e-posta adresi girin.";
    if (!/^0?5\d{9}$/.test(formData.telefon.replace(/\s/g, "")))
      yeniHatalar.telefon = "Geçerli bir telefon numarası girin (05XXXXXXXXX).";
    if (!formData.okul) yeniHatalar.okul = "Üniversite seçiniz.";
    if (!formData.bolum) yeniHatalar.bolum = "Bölüm seçiniz.";
    if (!formData.bolum_kategorisi)
      yeniHatalar.bolum_kategorisi = "Kategori seçiniz.";
    if (!formData.sinif) yeniHatalar.sinif = "Sınıf seçiniz.";
    if (!cvDosya) yeniHatalar.cv = "Özgeçmiş (CV) yüklemeniz zorunludur.";
    if (!formData.departman) yeniHatalar.departman = "Departman seçiniz.";

    setHatalar(yeniHatalar);
    return Object.keys(yeniHatalar).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMesaj({ tip: "", metin: "" });
    if (!validate()) return;

    try {
      const gonderilecekVeri = new FormData();
      Object.keys(formData).forEach((key) =>
        gonderilecekVeri.append(key, formData[key]),
      );
      gonderilecekVeri.append("cv", cvDosya);

      await axios.post(
        "http://localhost:3000/api/staj-basvuru",
        gonderilecekVeri,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );

      setMesaj({
        tip: "basari",
        metin:
          "✅ Başvurunuz başarıyla alındı! İK onayından sonra bilgilendirme yapılacaktır.",
      });
      setFormData({
        ad_soyad: "",
        telefon: "",
        eposta: "",
        okul: "",
        bolum: "",
        bolum_kategorisi: "",
        sinif: "",
        departman: "",
      });
      setCvDosya(null);
      setHatalar({});
    } catch (err) {
      console.error(err);
      setMesaj({
        tip: "hata",
        metin: "❌ Başvuru gönderilirken bir hata oluştu.",
      });
    }
  };

  const inputClass =
    "w-full border border-[#e2dfde] rounded-[8px] p-[12px] bg-[#fff8f7] text-[#281717] text-[16px] focus:outline-none focus:ring-2 focus:ring-[#b1002c] focus:border-[#b1002c] transition-shadow";
  const selectClass = inputClass + " appearance-none";
  const labelClass =
    "text-[12px] font-semibold tracking-wide text-[#5c3f3f] flex gap-1";

  return (
    <div className="w-full min-h-screen flex items-center justify-center p-4 bg-[#fff8f7] font-['Inter']">
      <main className="w-full max-w-[800px] bg-white rounded-[8px] shadow-sm border border-[#e2dfde] overflow-hidden">
        {/* Header */}
        <header className="p-8 border-b border-[#fcdbda] text-center bg-[#fff8f7] flex flex-col items-center">
          <img
            alt="HAUS Logo"
            className="h-48 w-auto object-contain mb-2 mix-blend-multiply"
            src={hausLogo}
          />
          <p className="text-[16px] text-[#5f5e5e] mt-1">Aday Başvuru Formu</p>
        </header>

        {/* Form Body */}
        <div className="p-8">
          {mesaj.metin && (
            <div
              className={`mb-6 p-3 rounded-[8px] text-[14px] border-l-4 ${
                mesaj.tip === "basari"
                  ? "bg-[#eafaf1] text-[#1e7e42] border-[#4caf50]"
                  : "bg-[#fdecea] text-[#c0392b] border-[#f44336]"
              }`}
            >
              {mesaj.metin}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {/* Ad / Soyad */}
            <div className="flex flex-col gap-1">
              <label className={labelClass} htmlFor="fullName">
                Ad / Soyad <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                id="fullName"
                name="ad_soyad"
                type="text"
                placeholder="Örn: Ahmet Yılmaz"
                value={formData.ad_soyad}
                onChange={handleChange}
                className={inputClass}
              />
              {hatalar.ad_soyad && (
                <span className="text-[12px] text-[#c0392b]">
                  {hatalar.ad_soyad}
                </span>
              )}
            </div>

            {/* Telefon */}
            <div className="flex flex-col gap-1">
              <label className={labelClass} htmlFor="phone">
                Telefon <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                id="phone"
                name="telefon"
                type="tel"
                placeholder="+90 (555) 000 00 00"
                value={formData.telefon}
                onChange={handleChange}
                className={inputClass}
              />
              {hatalar.telefon && (
                <span className="text-[12px] text-[#c0392b]">
                  {hatalar.telefon}
                </span>
              )}
            </div>

            {/* E-posta */}
            <div className="flex flex-col gap-1 md:col-span-2">
              <label className={labelClass} htmlFor="email">
                E-posta Adresi <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                id="email"
                name="eposta"
                type="email"
                placeholder="ahmet.yilmaz@ornek.com"
                value={formData.eposta}
                onChange={handleChange}
                className={inputClass}
              />
              {hatalar.eposta && (
                <span className="text-[12px] text-[#c0392b]">
                  {hatalar.eposta}
                </span>
              )}
            </div>

            {/* Üniversite */}
            <div className="flex flex-col gap-1">
              <label className={labelClass} htmlFor="university">
                Üniversite <span className="text-[#ba1a1a]">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-[#5f5e5e]">
                    school
                  </span>
                </div>
                <select
                  id="university"
                  name="okul"
                  value={formData.okul}
                  onChange={handleChange}
                  className={selectClass + " pl-[40px]"}
                >
                  <option disabled value="">
                    Seçiniz
                  </option>
                  {UNIVERSITELER.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-[#5f5e5e]">
                    expand_more
                  </span>
                </div>
              </div>
              {hatalar.okul && (
                <span className="text-[12px] text-[#c0392b]">
                  {hatalar.okul}
                </span>
              )}
            </div>

            {/* Bölüm */}
            <div className="flex flex-col gap-1">
              <label className={labelClass} htmlFor="department">
                Bölüm <span className="text-[#ba1a1a]">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-[#5f5e5e]">
                    engineering
                  </span>
                </div>
                <select
                  id="department"
                  name="bolum"
                  value={formData.bolum}
                  onChange={handleChange}
                  className={selectClass + " pl-[40px]"}
                >
                  <option disabled value="">
                    Seçiniz
                  </option>
                  {BOLUMLER.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-[#5f5e5e]">
                    expand_more
                  </span>
                </div>
              </div>
              {hatalar.bolum && (
                <span className="text-[12px] text-[#c0392b]">
                  {hatalar.bolum}
                </span>
              )}
            </div>

            {/* Bölüm Kategorisi */}
            <div className="flex flex-col gap-1">
              <label className={labelClass} htmlFor="category">
                Bölüm Kategorisi <span className="text-[#ba1a1a]">*</span>
              </label>
              <div className="relative">
                <select
                  id="category"
                  name="bolum_kategorisi"
                  value={formData.bolum_kategorisi}
                  onChange={handleChange}
                  className={selectClass}
                >
                  <option disabled value="">
                    Kategori Seçiniz
                  </option>
                  <option value="Mühendislik Fakültesi">
                    Mühendislik Fakültesi
                  </option>
                  <option value="İİBF">İİBF</option>
                  <option value="Meslek Yüksekokulu">Meslek Yüksekokulu</option>
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-[#5f5e5e]">
                    expand_more
                  </span>
                </div>
              </div>
              {hatalar.bolum_kategorisi && (
                <span className="text-[12px] text-[#c0392b]">
                  {hatalar.bolum_kategorisi}
                </span>
              )}
            </div>

            {/* Sınıf */}
            <div className="flex flex-col gap-1">
              <label className={labelClass} htmlFor="grade">
                Sınıf <span className="text-[#ba1a1a]">*</span>
              </label>
              <div className="relative">
                <select
                  id="grade"
                  name="sinif"
                  value={formData.sinif}
                  onChange={handleChange}
                  className={selectClass}
                >
                  <option disabled value="">
                    Sınıf Seçiniz
                  </option>
                  <option value="1. Sınıf">1. Sınıf</option>
                  <option value="2. Sınıf">2. Sınıf</option>
                  <option value="3. Sınıf">3. Sınıf</option>
                  <option value="4. Sınıf">4. Sınıf</option>
                  <option value="Mezun">Mezun</option>
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-[#5f5e5e]">
                    expand_more
                  </span>
                </div>
              </div>
              {hatalar.sinif && (
                <span className="text-[12px] text-[#c0392b]">
                  {hatalar.sinif}
                </span>
              )}
            </div>

            {/* Departman */}
            <div className="flex flex-col gap-1">
              <label className={labelClass} htmlFor="departman">
                Departman <span className="text-[#ba1a1a]">*</span>
              </label>
              <div className="relative">
                <select
                  id="departman"
                  name="departman"
                  value={formData.departman}
                  onChange={handleChange}
                  className={selectClass}
                >
                  <option disabled value="">
                    Departman Seçiniz
                  </option>
                  <option value="Mühendislik">Mühendislik</option>
                  <option value="Üretim">Üretim</option>
                  <option value="AR-GE">AR-GE</option>
                  <option value="Kalite Kontrol">Kalite Kontrol</option>
                  <option value="Bilgi İşlem">Bilgi İşlem</option>
                  <option value="İnsan Kaynakları">İnsan Kaynakları</option>
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-[#5f5e5e]">
                    expand_more
                  </span>
                </div>
              </div>
              {hatalar.departman && (
                <span className="text-[12px] text-[#c0392b]">
                  {hatalar.departman}
                </span>
              )}
            </div>

            {/* CV Yükleme */}
            <div className="md:col-span-2 mt-3 flex flex-col gap-1">
              <label className={labelClass}>
                Özgeçmiş (CV) <span className="text-[#ba1a1a]">*</span>
              </label>
              <label className="w-full border-2 border-dashed border-[#e6bdbc] rounded-[8px] p-8 flex flex-col items-center justify-center bg-[#fff0f0] hover:bg-[#ffe9e8] transition-colors cursor-pointer group">
                <span className="material-symbols-outlined text-[48px] text-[#5f5e5e] group-hover:text-[#b1002c] transition-colors mb-2">
                  upload_file
                </span>
                <p className="text-[16px] text-[#281717] font-semibold text-center">
                  {cvDosya
                    ? cvDosya.name
                    : "Dosyayı buraya sürükleyin veya seçmek için tıklayın"}
                </p>
                <p className="text-[14px] text-[#5f5e5e] mt-1 text-center">
                  PDF formatında yükleyin (Maks. 5MB)
                </p>
                <input
                  accept=".pdf"
                  className="hidden"
                  type="file"
                  onChange={handleDosyaChange}
                />
              </label>
              {hatalar.cv && (
                <span className="text-[12px] text-[#c0392b]">{hatalar.cv}</span>
              )}
            </div>

            {/* Buton */}
            <div className="md:col-span-2 mt-6">
              <button
                type="submit"
                className="w-full bg-[#b1002c] text-white text-[20px] font-semibold py-[16px] rounded-[8px] hover:bg-[#920022] active:scale-[0.99] transition-all shadow-sm"
              >
                Başvuruyu Tamamla
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

export default AdayBasvuruFormu;
