const { Resend } = require("resend");

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

// Kendi alan adın olmadığı için Resend'in test göndereni kullanılıyor.
// İleride bir alan adı alırsan, bunu "HAUS Staj Portalı <bildirim@senin-alan-adin.com>" ile değiştirebilirsin.
const GONDEREN = "HAUS Staj Portalı <onboarding@resend.dev>";

async function mailGonder(
  aliciEmail,
  konu,
  icerik,
  ekler = [],
  htmlIcerik = null,
) {
  // API anahtarı tanımlı değilse simülasyon modunda çalış
  if (!resend) {
    console.log("📧 [MAIL SİMÜLASYON] Resend API anahtarı henüz bağlı değil.");
    console.log(`   Alıcı: ${aliciEmail}`);
    console.log(`   Konu: ${konu}`);
    console.log(`   İçerik: ${icerik}`);
    if (ekler.length > 0) {
      console.log(`   Ekler: ${ekler.map((e) => e.filename).join(", ")}`);
    }
    return { simulated: true, success: true };
  }

  try {
    const mailAyarlari = {
      from: GONDEREN,
      to: aliciEmail,
      subject: konu,
      text: icerik,
    };

    if (htmlIcerik) {
      mailAyarlari.html = htmlIcerik;
    }

    // Resend, ekleri {filename, content} bekliyor, bizim mevcut ek formatımız
    // zaten bu şekilde olduğu için doğrudan aktarıyoruz.
    if (ekler.length > 0) {
      mailAyarlari.attachments = ekler.map((ek) => ({
        filename: ek.filename,
        content: ek.content,
      }));
    }

    const { data, error } = await resend.emails.send(mailAyarlari);

    if (error) {
      console.error("E-posta gönderim hatası:", error.message || error);
      return {
        simulated: false,
        success: false,
        error: error.message || String(error),
      };
    }

    console.log(`✅ E-posta gönderildi. Message ID: ${data.id}`);
    return { simulated: false, success: true, messageId: data.id };
  } catch (err) {
    console.error("E-posta gönderim hatası:", err.message);
    return { simulated: false, success: false, error: err.message };
  }
}

module.exports = { mailGonder };
