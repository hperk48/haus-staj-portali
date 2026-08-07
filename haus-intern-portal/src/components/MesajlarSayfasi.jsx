import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config";

function MesajlarSayfasi() {
  const navigate = useNavigate();
  const { token, yetkiHeader } = useAuth();
  const [kisiler, setKisiler] = useState([]);
  const [kisilerYukleniyor, setKisilerYukleniyor] = useState(true);
  const [seciliKisi, setSeciliKisi] = useState(null);
  const [mesajlar, setMesajlar] = useState([]);
  const [mesajlarYukleniyor, setMesajlarYukleniyor] = useState(false);
  const [yeniMesaj, setYeniMesaj] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);

  const socketRef = useRef(null);
  const mesajSonuRef = useRef(null);
  const seciliKisiRef = useRef(null);

  useEffect(() => {
    seciliKisiRef.current = seciliKisi;
  }, [seciliKisi]);

  // Kişileri getir
  const kisileriGetir = async () => {
    setKisilerYukleniyor(true);
    try {
      const response = await fetch(
        "http://localhost:3000/api/stajyer/mesaj-kisiler",
        {
          headers: yetkiHeader(),
        },
      );
      const data = await response.json();
      setKisiler(data);
    } catch (err) {
      console.error(err);
    } finally {
      setKisilerYukleniyor(false);
    }
  };

  // Seçili kişiyle geçmiş mesajları getir
  const mesajlariGetir = async (kullaniciId) => {
    setMesajlarYukleniyor(true);
    try {
      const response = await fetch(
        `http://localhost:3000/api/stajyer/mesajlar/${kullaniciId}`,
        { headers: yetkiHeader() },
      );
      const data = await response.json();
      setMesajlar(data);
    } catch (err) {
      console.error(err);
    } finally {
      setMesajlarYukleniyor(false);
    }
  };

  // Socket.io bağlantısını kur (sayfa açılınca bir kere)
  useEffect(() => {
    if (!token) {
      navigate("/");
      return;
    }

    kisileriGetir();

    const socket = io(API_URL, {
      auth: { token },
    });

    socket.on("yeni-mesaj", (mesaj) => {
      // Şu an açık olan sohbetle ilgiliyse anında listeye ekle
      const acikKisi = seciliKisiRef.current;
      if (
        acikKisi &&
        (mesaj.GondericiKullaniciID === acikKisi.KullaniciID ||
          mesaj.AliciKullaniciID === acikKisi.KullaniciID)
      ) {
        setMesajlar((prev) => [...prev, mesaj]);
      }
    });

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  useEffect(() => {
    mesajSonuRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mesajlar]);

  const handleKisiSec = (kisi) => {
    setSeciliKisi(kisi);
    mesajlariGetir(kisi.KullaniciID);
  };

  const handleMesajGonder = async (e) => {
    e.preventDefault();
    if (!yeniMesaj.trim() || !seciliKisi) return;

    setGonderiliyor(true);
    try {
      const response = await fetch(
        "http://localhost:3000/api/stajyer/mesaj-gonder",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...yetkiHeader(),
          },
          body: JSON.stringify({
            aliciKullaniciId: seciliKisi.KullaniciID,
            mesaj: yeniMesaj,
          }),
        },
      );
      const data = await response.json();
      setMesajlar((prev) => [...prev, data]);
      setYeniMesaj("");
    } catch (err) {
      console.error(err);
    } finally {
      setGonderiliyor(false);
    }
  };

  const baslangicHarfleri = (adSoyad) =>
    adSoyad
      ? adSoyad
          .split(" ")
          .map((k) => k[0])
          .join("")
          .toUpperCase()
      : "ST";

  return (
    <div className="min-h-screen bg-[#f7f5f4] p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h1
            className="text-2xl font-bold text-[#281717]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Mesajlar
          </h1>
          <button
            onClick={() => navigate("/stajyer")}
            className="text-sm font-semibold text-[#5f5e5e] hover:text-[#b1002c]"
          >
            ← Genel Özet'e Dön
          </button>
        </div>

        <div className="bg-white border border-[#e6e2e1] rounded-lg overflow-hidden flex h-[70vh]">
          {/* Sol: Kişi listesi */}
          <div className="w-64 border-r border-[#e6e2e1] flex flex-col shrink-0">
            <div className="px-4 py-3 border-b border-[#e6e2e1]">
              <h3 className="text-sm font-bold text-[#281717]">Stajyerler</h3>
            </div>
            <div className="flex-1 overflow-y-auto">
              {kisilerYukleniyor ? (
                <p className="text-xs text-[#5f5e5e] p-4">Yükleniyor...</p>
              ) : kisiler.length === 0 ? (
                <p className="text-xs text-[#5f5e5e] p-4">
                  Mesajlaşabileceğin başka stajyer yok.
                </p>
              ) : (
                kisiler.map((k) => (
                  <button
                    key={k.StajyerID}
                    onClick={() => handleKisiSec(k)}
                    className={`w-full text-left px-4 py-3 flex items-center gap-3 border-b border-[#f0eeed] transition-colors ${
                      seciliKisi?.KullaniciID === k.KullaniciID
                        ? "bg-[#fdf2f2]"
                        : "hover:bg-[#faf9f8]"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-[#b1002c] text-white flex items-center justify-center text-xs font-bold shrink-0">
                      {baslangicHarfleri(k.AdSoyad)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#281717] truncate">
                        {k.AdSoyad}
                      </p>
                      <p className="text-[10px] text-[#9b9b9b] truncate">
                        {k.Departman}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Sağ: Sohbet paneli */}
          <div className="flex-1 flex flex-col min-w-0">
            {!seciliKisi ? (
              <div className="flex-1 flex items-center justify-center">
                <p className="text-sm text-[#9b9b9b]">
                  Mesajlaşmak için soldan bir kişi seç.
                </p>
              </div>
            ) : (
              <>
                <div className="px-4 py-3 border-b border-[#e6e2e1] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#b1002c] text-white flex items-center justify-center text-xs font-bold">
                    {baslangicHarfleri(seciliKisi.AdSoyad)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#281717]">
                      {seciliKisi.AdSoyad}
                    </p>
                    <p className="text-[10px] text-[#9b9b9b]">
                      {seciliKisi.Departman}
                    </p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
                  {mesajlarYukleniyor ? (
                    <p className="text-xs text-[#5f5e5e]">
                      Mesajlar yükleniyor...
                    </p>
                  ) : mesajlar.length === 0 ? (
                    <p className="text-xs text-[#9b9b9b] text-center mt-8">
                      Henüz mesaj yok, ilk mesajı sen gönder!
                    </p>
                  ) : (
                    mesajlar.map((m) => {
                      const benimMi =
                        String(m.GondericiKullaniciID) !==
                        String(seciliKisi.KullaniciID);
                      return (
                        <div
                          key={m.MesajID}
                          className={`max-w-[70%] px-3 py-2 rounded-2xl text-xs ${
                            benimMi
                              ? "self-end bg-[#b1002c] text-white rounded-br-sm"
                              : "self-start bg-[#f0eeed] text-[#281717] rounded-bl-sm"
                          }`}
                        >
                          <p>{m.Mesaj}</p>
                          <p
                            className={`text-[9px] mt-1 ${
                              benimMi ? "text-white/70" : "text-[#9b9b9b]"
                            }`}
                          >
                            {new Date(m.OlusturmaTarihi).toLocaleTimeString(
                              "tr-TR",
                              { hour: "2-digit", minute: "2-digit" },
                            )}
                          </p>
                        </div>
                      );
                    })
                  )}
                  <div ref={mesajSonuRef} />
                </div>

                <form
                  onSubmit={handleMesajGonder}
                  className="px-4 py-3 border-t border-[#e6e2e1] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={yeniMesaj}
                    onChange={(e) => setYeniMesaj(e.target.value)}
                    placeholder="Mesajını yaz..."
                    className="flex-1 bg-[#f7f5f4] border-0 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#b1002c]"
                  />
                  <button
                    type="submit"
                    disabled={gonderiliyor || !yeniMesaj.trim()}
                    className="px-4 py-2 bg-[#b1002c] hover:bg-[#920022] text-white rounded-full text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    Gönder
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default MesajlarSayfasi;
