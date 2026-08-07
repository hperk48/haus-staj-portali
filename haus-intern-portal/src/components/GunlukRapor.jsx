import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Editor } from "@tinymce/tinymce-react";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config";

const TINY_API_KEY = import.meta.env.VITE_TINYMCE_API_KEY;

function GunlukRaporFormu() {
  const navigate = useNavigate();
  const { yetkiHeader } = useAuth();
  const [dunNeYapildi, setDunNeYapildi] = useState("");
  const [bugunNeYapiyor, setBugunNeYapiyor] = useState("");
  const [engelVarMi, setEngelVarMi] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [mesaj, setMesaj] = useState({ tip: "", metin: "" });

  const bugununTarihi = new Date().toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const editorAyarlari = {
    height: 260,
    menubar: false,
    plugins: ["lists", "link", "code", "codesample"],
    toolbar:
      "undo redo | bold italic underline | bullist numlist | link gorselYukle | codesample | code",
    codesample_languages: [
      { text: "JavaScript", value: "javascript" },
      { text: "Python", value: "python" },
      { text: "SQL", value: "sql" },
      { text: "HTML/XML", value: "markup" },
      { text: "CSS", value: "css" },
      { text: "Java", value: "java" },
      { text: "C#", value: "csharp" },
    ],
    content_style:
      "body { font-family: Inter, sans-serif; font-size: 14px; } pre { background: #f5f5f5; padding: 10px; border-radius: 6px; }",
    setup: (editor) => {
      editor.on("NodeChange Change", () => {
        const govde = editor.getBody();
        const sonEleman = govde.lastElementChild;
        if (sonEleman && sonEleman.nodeName === "PRE") {
          editor.dom.add(govde, "p", {}, '<br data-mce-bogus="1">');
        }
      });

      // Özel "Görsel Yükle" butonu — TinyMCE'nin varsayılan URL/Yükle sekmeli
      // penceresi yerine, direkt dosya seçiciyi açar.
      editor.ui.registry.addButton("gorselYukle", {
        icon: "image",
        tooltip: "Bilgisayardan Görsel Yükle",
        onAction: () => {
          const input = document.createElement("input");
          input.type = "file";
          input.accept = "image/*";
          input.onchange = async () => {
            const dosya = input.files[0];
            if (!dosya) return;

            const token = localStorage.getItem("token");
            const formData = new FormData();
            formData.append("file", dosya);

            try {
              const response = await fetch(
                API_URL + "/api/gunluk-rapor/gorsel-yukle",
                {
                  method: "POST",
                  headers: { Authorization: `Bearer ${token}` },
                  body: formData,
                },
              );
              const data = await response.json();
              if (!response.ok)
                throw new Error(data.error || "Yükleme başarısız.");

              editor.insertContent(
                `<img src="${data.location}" alt="Rapor Görseli" style="max-width:100%;" />`,
              );
            } catch (err) {
              alert("Görsel yüklenirken bir hata oluştu: " + err.message);
            }
          };
          input.click();
        },
      });
    },
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMesaj({ tip: "", metin: "" });

    if (!dunNeYapildi.trim() || !bugunNeYapiyor.trim()) {
      setMesaj({
        tip: "hata",
        metin:
          "Lütfen en az 'Dün Ne Yaptın' ve 'Bugün Ne Yapacaksın' alanlarını doldurun.",
      });
      return;
    }

    setGonderiliyor(true);
    try {
      const stajyerId = localStorage.getItem("stajyerId");

      if (!stajyerId) {
        setMesaj({
          tip: "hata",
          metin: "Oturum bilgisi bulunamadı, lütfen tekrar giriş yapın.",
        });
        setGonderiliyor(false);
        return;
      }

      await axios.post(
        API_URL + "/api/gunluk-rapor",
        { stajyerId, dunNeYapildi, bugunNeYapiyor, engelVarMi },
        { headers: yetkiHeader() },
      );

      setMesaj({ tip: "basari", metin: "Günlük rapor başarıyla gönderildi." });
      setDunNeYapildi("");
      setBugunNeYapiyor("");
      setEngelVarMi("");
    } catch (err) {
      console.error(err);
      setMesaj({
        tip: "hata",
        metin:
          err.response?.data?.error || "Rapor gönderilirken bir hata oluştu.",
      });
    } finally {
      setGonderiliyor(false);
    }
  };

  const doluAlanSayisi = [dunNeYapildi, bugunNeYapiyor, engelVarMi].filter(
    (v) => v && v.replace(/<[^>]*>/g, "").trim().length > 0,
  ).length;

  return (
    <div className="min-h-screen bg-[#f7f5f4] p-6">
      <div className="max-w-6xl mx-auto">
        <button
          onClick={() => navigate("/stajyer")}
          className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c] mb-4 inline-flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[18px]">
            arrow_back
          </span>
          Genel Özet'e Dön
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-br from-[#3f2b2b] to-[#150f0f] text-white">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">
                      edit_calendar
                    </span>
                  </div>
                  <div>
                    <h1
                      className="text-lg font-bold"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Günlük Rapor Oluştur
                    </h1>
                    <p className="text-xs text-white/70 mt-0.5">
                      {bugununTarihi}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className={`w-2 h-2 rounded-full ${
                        i < doluAlanSayisi ? "bg-white" : "bg-white/25"
                      }`}
                    />
                  ))}
                  <span className="text-[10px] text-white/70 ml-1">
                    {doluAlanSayisi}/3
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-6">
              {mesaj.metin && (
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

              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-[#281717] mb-2">
                  <span className="w-5 h-5 rounded-full bg-[#fdf2f2] text-[#b1002c] text-[11px] font-bold flex items-center justify-center">
                    1
                  </span>
                  Dün Ne Yaptın? <span className="text-[#b1002c]">*</span>
                </label>
                <Editor
                  apiKey={TINY_API_KEY}
                  value={dunNeYapildi}
                  onEditorChange={(icerik) => setDunNeYapildi(icerik)}
                  init={editorAyarlari}
                />
              </div>

              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-[#281717] mb-2">
                  <span className="w-5 h-5 rounded-full bg-[#fdf2f2] text-[#b1002c] text-[11px] font-bold flex items-center justify-center">
                    2
                  </span>
                  Bugün Ne Yapacaksın? <span className="text-[#b1002c]">*</span>
                </label>
                <Editor
                  apiKey={TINY_API_KEY}
                  value={bugunNeYapiyor}
                  onEditorChange={(icerik) => setBugunNeYapiyor(icerik)}
                  init={editorAyarlari}
                />
              </div>

              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-[#281717] mb-2">
                  <span className="w-5 h-5 rounded-full bg-[#f7f5f4] text-[#9b9b9b] text-[11px] font-bold flex items-center justify-center">
                    3
                  </span>
                  Engelin Var mı?{" "}
                  <span className="text-[10px] font-normal text-[#9b9b9b]">
                    (opsiyonel)
                  </span>
                </label>
                <Editor
                  apiKey={TINY_API_KEY}
                  value={engelVarMi}
                  onEditorChange={(icerik) => setEngelVarMi(icerik)}
                  init={{ ...editorAyarlari, height: 140 }}
                />
              </div>

              <button
                type="submit"
                disabled={gonderiliyor}
                className="self-start px-6 py-2.5 bg-[#b1002c] hover:bg-[#920022] text-white rounded-full text-sm font-semibold transition-all hover:-translate-y-0.5 disabled:opacity-50"
              >
                {gonderiliyor ? "Gönderiliyor..." : "Raporu Gönder"}
              </button>
            </form>
          </div>

          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-2xl shadow-sm p-5">
              <h3
                className="text-sm font-bold text-[#281717] mb-3"
                style={{ fontFamily: "var(--font-display)" }}
              >
                İyi Bir Rapor İçin
              </h3>
              <ul className="flex flex-col gap-3 text-xs text-[#5f5e5e]">
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[16px] text-[#1e7e42] mt-0.5">
                    check_circle
                  </span>
                  Somut ve ölçülebilir işlerden bahset
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[16px] text-[#1e7e42] mt-0.5">
                    code
                  </span>
                  Kod yazdıysan, kod bloğu ({"{ }"}) aracını kullan
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[16px] text-[#1e7e42] mt-0.5">
                    image
                  </span>
                  Ekran görüntüsü eklemek için görsel simgesini kullan
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[16px] text-[#1e7e42] mt-0.5">
                    forum
                  </span>
                  Bir engelin varsa mentörüne mutlaka yaz
                </li>
              </ul>
            </div>

            <div className="bg-gradient-to-br from-[#b1002c] to-[#7a0020] text-white rounded-2xl p-5">
              <span className="material-symbols-outlined text-[24px] mb-2 block">
                schedule
              </span>
              <p
                className="text-sm font-semibold"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Onay Süreci
              </p>
              <p className="text-xs text-white/80 mt-1 leading-relaxed">
                Raporun gönderildikten sonra mentörüne bildirim gider;
                onaylandığında sen de bildirim alırsın.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default GunlukRaporFormu;
