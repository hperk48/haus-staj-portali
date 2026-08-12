import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { Editor } from "@tinymce/tinymce-react";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config";

const TINY_API_KEY = import.meta.env.VITE_TINYMCE_API_KEY;

function RaporDuzenle() {
  const navigate = useNavigate();
  const { raporId } = useParams();
  const { yetkiHeader } = useAuth();

  const [yukleniyor, setYukleniyor] = useState(true);
  const [rapor, setRapor] = useState(null);
  const [dunNeYapildi, setDunNeYapildi] = useState("");
  const [bugunNeYapiyor, setBugunNeYapiyor] = useState("");
  const [engelVarMi, setEngelVarMi] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [mesaj, setMesaj] = useState({ tip: "", metin: "" });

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
                `${API_URL}/api/gunluk-rapor/gorsel-yukle`,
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

  useEffect(() => {
    const raporuGetir = async () => {
      setYukleniyor(true);
      try {
        const response = await axios.get(
          `${API_URL}/api/stajyer/rapor/${raporId}`,
          { headers: yetkiHeader() },
        );
        setRapor(response.data);
        setDunNeYapildi(response.data.DunNeYapildi || "");
        setBugunNeYapiyor(response.data.BugunNeYapiyor || "");
        setEngelVarMi(response.data.EngelVarMi || "");
      } catch (err) {
        setMesaj({
          tip: "hata",
          metin:
            err.response?.data?.error || "Rapor yüklenirken bir hata oluştu.",
        });
      } finally {
        setYukleniyor(false);
      }
    };
    raporuGetir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raporId]);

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
      await axios.put(
        `${API_URL}/api/stajyer/rapor/${raporId}`,
        { dunNeYapildi, bugunNeYapiyor, engelVarMi },
        { headers: yetkiHeader() },
      );

      setMesaj({
        tip: "basari",
        metin: "Raporunuz güncellenip tekrar gönderildi.",
      });
      setTimeout(() => navigate("/stajyer"), 1500);
    } catch (err) {
      setMesaj({
        tip: "hata",
        metin:
          err.response?.data?.error || "Rapor gönderilirken bir hata oluştu.",
      });
    } finally {
      setGonderiliyor(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f5f4] p-6">
      <div className="max-w-3xl mx-auto">
        <button
          onClick={() => navigate("/stajyer")}
          className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c] mb-4 inline-flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[18px]">
            arrow_back
          </span>
          Genel Özet'e Dön
        </button>

        {yukleniyor ? (
          <p className="text-sm text-[#5f5e5e]">Rapor yükleniyor...</p>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-br from-[#b26a00] to-[#7a4700] text-white">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">
                    edit_note
                  </span>
                </div>
                <div>
                  <h1
                    className="text-lg font-bold"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    Raporu Düzenle ve Tekrar Gönder
                  </h1>
                  {rapor && (
                    <p className="text-xs text-white/70 mt-0.5">
                      {new Date(rapor.Tarih).toLocaleDateString("tr-TR", {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {rapor?.RevizyonNotu && (
              <div className="mx-6 mt-5 bg-[#fff4e5] border-l-4 border-[#b26a00] rounded-lg px-4 py-3">
                <p className="text-xs font-bold text-[#7a4700] mb-1">
                  Mentörünüzün Revizyon Notu
                </p>
                <p className="text-sm text-[#7a4700]">{rapor.RevizyonNotu}</p>
              </div>
            )}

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
                <label className="block text-sm font-semibold text-[#281717] mb-2">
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
                <label className="block text-sm font-semibold text-[#281717] mb-2">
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
                <label className="block text-sm font-semibold text-[#281717] mb-2">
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
                className="self-start px-6 py-2.5 bg-[#b26a00] hover:bg-[#7a4700] text-white rounded-full text-sm font-semibold transition-all hover:-translate-y-0.5 disabled:opacity-50"
              >
                {gonderiliyor ? "Gönderiliyor..." : "Düzenlenmiş Raporu Gönder"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default RaporDuzenle;
