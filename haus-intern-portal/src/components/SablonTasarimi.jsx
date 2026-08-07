import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Editor } from "@tinymce/tinymce-react";
import { useAuth } from "../context/AuthContext";

function SablonTasarimi() {
  const navigate = useNavigate();
  const { yetkiHeader } = useAuth();
  const [tasarim, setTasarim] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [indiriliyor, setIndiriliyor] = useState(false);
  const [mesaj, setMesaj] = useState(null);

  const tasarimiGetir = async () => {
    setYukleniyor(true);
    try {
      const response = await fetch(
        "http://localhost:3000/api/stajyer/sablon-tasarimi",
        {
          headers: yetkiHeader(),
        },
      );
      const data = await response.json();
      setTasarim(
        data.tasarimHtml ||
          `<p style="text-align:center;font-weight:bold;font-size:16px;">{ogrenciAdi}</p>
<p style="text-align:center;">{universite} - {bolum}</p>
<hr />
<p>[GÜN_BAŞLA]</p>
<table style="width:100%;">
  <tr><td><b>Sayfa No:</b> {sayfaNo}</td><td><b>Tarih:</b> {tarih}</td></tr>
</table>
<p><b>Yapılan İş:</b> {yapilanIs}</p>
<p><b>Açıklama:</b> {icerik}</p>
<p>Öğrencinin İmzası: ______________&nbsp;&nbsp;&nbsp;&nbsp;Kurum Yetkilisinin İmzası: ______________</p>
<p>[GÜN_BİTİR]</p>`,
      );
    } catch (err) {
      console.error(err);
    } finally {
      setYukleniyor(false);
    }
  };

  useEffect(() => {
    tasarimiGetir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleKaydet = async () => {
    setKaydediliyor(true);
    setMesaj(null);
    try {
      const response = await fetch(
        "http://localhost:3000/api/stajyer/sablon-tasarimi",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...yetkiHeader(),
          },
          body: JSON.stringify({ tasarimHtml: tasarim }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kaydedilemedi.");
      setMesaj({ tip: "basari", metin: data.message });
    } catch (err) {
      setMesaj({ tip: "hata", metin: err.message });
    } finally {
      setKaydediliyor(false);
    }
  };

  const handeIndir = async () => {
    setIndiriliyor(true);
    setMesaj(null);
    try {
      const stajyerId = localStorage.getItem("stajyerId");
      const response = await fetch(
        `http://localhost:3000/api/staj-defteri/${stajyerId}/export-ozel-tasarim`,
        { headers: yetkiHeader() },
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "İndirilemedi.");
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.setAttribute("download", "Staj_Defteri_Ozel.pdf");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setMesaj({ tip: "hata", metin: err.message });
    } finally {
      setIndiriliyor(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f5f4] p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold text-[#281717]">
            Kendi Şablonumu Tasarla
          </h1>
          <button
            onClick={() => navigate("/stajyer")}
            className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c]"
          >
            ← Genel Özet'e Dön
          </button>
        </div>

        <div className="bg-white border border-[#e6e2e1] rounded-lg p-4 mb-4">
          <h3 className="text-sm font-bold text-[#281717] mb-2">
            Nasıl Kullanılır?
          </h3>
          <ul className="text-xs text-[#5f5e5e] list-disc pl-5 space-y-1">
            <li>
              Aşağıdaki editörde istediğin tasarımı serbestçe oluştur — tablo
              ekle, hizala, yazı tipini değiştir, ne istersen.
            </li>
            <li>
              <code className="bg-[#f7f5f4] px-1 rounded">[GÜN_BAŞLA]</code> ve{" "}
              <code className="bg-[#f7f5f4] px-1 rounded">[GÜN_BİTİR]</code>{" "}
              arasındaki bölüm,{" "}
              <b>her onaylı rapor için otomatik tekrarlanır</b> — bu iki etiketi
              silme.
            </li>
            <li>
              Kullanabileceğin veri etiketleri:{" "}
              <code className="bg-[#f7f5f4] px-1 rounded">
                {"{ogrenciAdi}"}
              </code>{" "}
              <code className="bg-[#f7f5f4] px-1 rounded">
                {"{universite}"}
              </code>{" "}
              <code className="bg-[#f7f5f4] px-1 rounded">{"{bolum}"}</code>{" "}
              <code className="bg-[#f7f5f4] px-1 rounded">{"{departman}"}</code>{" "}
              <code className="bg-[#f7f5f4] px-1 rounded">{"{sayfaNo}"}</code>{" "}
              <code className="bg-[#f7f5f4] px-1 rounded">{"{tarih}"}</code>{" "}
              <code className="bg-[#f7f5f4] px-1 rounded">{"{yapilanIs}"}</code>{" "}
              <code className="bg-[#f7f5f4] px-1 rounded">{"{icerik}"}</code>
            </li>
          </ul>
        </div>

        {mesaj && (
          <div
            className={`mb-4 px-4 py-3 rounded-lg text-sm ${
              mesaj.tip === "basari"
                ? "bg-[#eafaf1] text-[#1e7e42]"
                : "bg-[#fdecea] text-[#c0392b]"
            }`}
          >
            {mesaj.metin}
          </div>
        )}

        {yukleniyor ? (
          <p className="text-sm text-[#5f5e5e]">Tasarımınız yükleniyor...</p>
        ) : (
          <div className="bg-white border border-[#e6e2e1] rounded-lg p-4">
            <Editor
              apiKey={import.meta.env.VITE_TINYMCE_API_KEY}
              value={tasarim}
              onEditorChange={(content) => setTasarim(content)}
              init={{
                height: 500,
                menubar: false,
                plugins: ["lists", "link", "table", "image", "code"],
                toolbar:
                  "undo redo | fontsize | bold italic underline | alignleft aligncenter alignright | bullist numlist | table image link | code",
                content_style:
                  "body { font-family: Arial, sans-serif; font-size: 13px; }",
              }}
            />

            <div className="flex gap-3 mt-4">
              <button
                onClick={handleKaydet}
                disabled={kaydediliyor}
                className="px-5 py-2.5 bg-[#b1002c] hover:bg-[#920022] text-white rounded-md text-sm font-semibold disabled:opacity-50 transition-colors"
              >
                {kaydediliyor ? "Kaydediliyor..." : "Tasarımı Kaydet"}
              </button>
              <button
                onClick={handeIndir}
                disabled={indiriliyor}
                className="px-5 py-2.5 bg-[#281717] hover:bg-[#3d2a2a] text-white rounded-md text-sm font-semibold disabled:opacity-50 transition-colors"
              >
                {indiriliyor ? "Hazırlanıyor..." : "PDF Olarak İndir"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SablonTasarimi;
