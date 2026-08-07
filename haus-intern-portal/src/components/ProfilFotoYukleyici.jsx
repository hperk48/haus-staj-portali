import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";

function ProfilFotoYukleyici({
  fotoYolu,
  adSoyad,
  boyut = "w-14 h-14",
  onYuklendi,
}) {
  const { yetkiHeader } = useAuth();
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState("");

  const baslangicHarfleri = adSoyad
    ? adSoyad
        .split(" ")
        .map((k) => k[0])
        .join("")
        .toUpperCase()
    : "?";

  const handleDosyaSec = async (e) => {
    const dosya = e.target.files[0];
    if (!dosya) return;

    setYukleniyor(true);
    setHata("");
    try {
      const formData = new FormData();
      formData.append("fotograf", dosya);

      const response = await fetch(
        "http://localhost:3000/api/profil-fotografi-yukle",
        {
          method: "POST",
          headers: yetkiHeader(),
          body: formData,
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Fotoğraf yüklenemedi.");

      if (onYuklendi) onYuklendi();
    } catch (err) {
      setHata(err.message);
    } finally {
      setYukleniyor(false);
      e.target.value = "";
    }
  };

  return (
    <div className="relative inline-block">
      <div
        className={`${boyut} rounded-full overflow-hidden bg-gradient-to-br from-[var(--color-brand)] to-[var(--color-brand-hover)] text-white flex items-center justify-center text-base font-bold shrink-0`}
      >
        {fotoYolu ? (
          <img
            src={`http://localhost:3000/${fotoYolu}`}
            alt="Profil Fotoğrafı"
            className="w-full h-full object-cover"
          />
        ) : (
          baslangicHarfleri
        )}
      </div>

      <label
        title="Fotoğrafı Değiştir"
        className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white border border-[var(--color-border)] flex items-center justify-center cursor-pointer hover:bg-[var(--color-bg-subtle)] transition-colors shadow-sm"
      >
        <span className="material-symbols-outlined text-[13px] text-[var(--color-brand)]">
          {yukleniyor ? "hourglass_empty" : "photo_camera"}
        </span>
        <input
          type="file"
          accept="image/*"
          onChange={handleDosyaSec}
          disabled={yukleniyor}
          className="hidden"
        />
      </label>

      {hata && (
        <p className="absolute top-full left-0 mt-1 text-[10px] text-[var(--color-danger-text)] whitespace-nowrap">
          {hata}
        </p>
      )}
    </div>
  );
}

export default ProfilFotoYukleyici;
