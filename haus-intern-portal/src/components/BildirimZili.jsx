import React, { useState, useEffect, useRef } from "react";
import { API_URL } from "../config";

function BildirimZili() {
  const [bildirimler, setBildirimler] = useState([]);
  const [okunmamisSayisi, setOkunmamisSayisi] = useState(0);
  const [acikMi, setAcikMi] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(false);
  const kutuRef = useRef(null);

  const bildirimleriGetir = async () => {
    setYukleniyor(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:3000/api/bildirimler", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return;
      const data = await response.json();
      setBildirimler(data.bildirimler);
      setOkunmamisSayisi(data.okunmamisSayisi);
    } catch (err) {
      console.error(err);
    } finally {
      setYukleniyor(false);
    }
  };

  useEffect(() => {
    bildirimleriGetir();
    const interval = setInterval(bildirimleriGetir, 30000); // 30 saniyede bir güncelle
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const disaTiklama = (e) => {
      if (kutuRef.current && !kutuRef.current.contains(e.target)) {
        setAcikMi(false);
      }
    };
    document.addEventListener("mousedown", disaTiklama);
    return () => document.removeEventListener("mousedown", disaTiklama);
  }, []);

  const handleAc = () => {
    setAcikMi(!acikMi);
  };

  const handleTumunuOkunduYap = async () => {
    try {
      const token = localStorage.getItem("token");
      await fetch("http://localhost:3000/api/bildirimler/tumunu-okundu-yap", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      await bildirimleriGetir();
    } catch (err) {
      console.error(err);
    }
  };

  const handleBildirimeTikla = async (bildirimId) => {
    try {
      const token = localStorage.getItem("token");
      await fetch(
        `http://localhost:3000/api/bildirimler/${bildirimId}/okundu`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      await bildirimleriGetir();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="relative" ref={kutuRef}>
      <button
        onClick={handleAc}
        className="relative p-2 rounded-full hover:bg-[#fdf2f2] transition-colors"
      >
        <span className="material-symbols-outlined text-[#281717] text-[22px]">
          notifications
        </span>
        {okunmamisSayisi > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-[#b1002c] text-white text-[10px] font-bold rounded-full min-w-[16px] h-[16px] flex items-center justify-center px-1">
            {okunmamisSayisi > 9 ? "9+" : okunmamisSayisi}
          </span>
        )}
      </button>

      {acikMi && (
        <div className="absolute right-0 mt-2 w-80 bg-white border border-[#e6bdbc] rounded-xl shadow-lg z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e6bdbc] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#281717]">
              Bildirimler
            </h3>
            {okunmamisSayisi > 0 && (
              <button
                onClick={handleTumunuOkunduYap}
                className="text-xs text-[#b1002c] font-semibold hover:underline"
              >
                Tümünü okundu yap
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {yukleniyor && (
              <p className="text-xs text-[#5f5e5e] p-4">Yükleniyor...</p>
            )}
            {!yukleniyor && bildirimler.length === 0 && (
              <p className="text-xs text-[#5f5e5e] p-4">
                Henüz bildiriminiz yok.
              </p>
            )}
            {!yukleniyor &&
              bildirimler.map((b) => (
                <button
                  key={b.BildirimID}
                  onClick={() => handleBildirimeTikla(b.BildirimID)}
                  className={`w-full text-left px-4 py-3 border-b border-[#f0e0e0] last:border-0 hover:bg-[#fdf2f2] transition-colors ${
                    !b.OkunduMu ? "bg-[#fff8f7]" : ""
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {!b.OkunduMu && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#b1002c] mt-1.5 shrink-0" />
                    )}
                    <div className="flex-1">
                      <p className="text-xs text-[#281717]">{b.Mesaj}</p>
                      <p className="text-[10px] text-[#9b9b9b] mt-1">
                        {new Date(b.OlusturmaTarihi).toLocaleString("tr-TR", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default BildirimZili;
