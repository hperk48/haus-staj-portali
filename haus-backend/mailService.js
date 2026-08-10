const { BrevoClient } = require("@getbrevo/brevo");

const BREVO_API_KEY = process.env.BREVO_API_KEY;

const brevo = BREVO_API_KEY ? new BrevoClient({ apiKey: BREVO_API_KEY }) : null;

// Brevo'da doğruladığın gönderen adresi — kendi gerçek Gmail adresin
const GONDEREN_ADI = "HAUS Staj Portalı";
const GONDEREN_EMAIL = "haticeperk488@gmail.com";

async function mailGonder(
  aliciEmail,
  konu,
  icerik,
  ekler = [],
  htmlIcerik = null,
) {
  // API anahtarı tanımlı değilse simülasyon modunda çalış
  if (!brevo) {
    console.log("📧 [MAIL SİMÜLASYON] Brevo API anahtarı henüz bağlı değil.");
    console.log(`   Alıcı: ${aliciEmail}`);
    console.log(`   Konu: ${konu}`);
    console.log(`   İçerik: ${icerik}`);
    if (ekler.length > 0) {
      console.log(`   Ekler: ${ekler.map((e) => e.filename).join(", ")}`);
    }
    return { simulated: true, success: true };
  }

  try {
    const gonderiVerisi = {
      subject: konu,
      textContent: icerik,
      sender: { name: GONDEREN_ADI, email: GONDEREN_EMAIL },
      to: [{ email: aliciEmail }],
    };

    if (htmlIcerik) {
      gonderiVerisi.htmlContent = htmlIcerik;
    }

    if (ekler.length > 0) {
      gonderiVerisi.attachment = ekler.map((ek) => ({
        name: ek.filename,
        content: Buffer.isBuffer(ek.content)
          ? ek.content.toString("base64")
          : ek.content,
      }));
    }

    const sonuc =
      await brevo.transactionalEmails.sendTransacEmail(gonderiVerisi);
    console.log(`✅ E-posta gönderildi. Message ID: ${sonuc.messageId}`);
    return { simulated: false, success: true, messageId: sonuc.messageId };
  } catch (err) {
    const detay = err.body?.message || err.message;
    console.error("E-posta gönderim hatası:", detay);
    return { simulated: false, success: false, error: detay };
  }
}

module.exports = { mailGonder };
