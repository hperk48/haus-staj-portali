const SibApiV3Sdk = require("@getbrevo/brevo");

const BREVO_API_KEY = process.env.BREVO_API_KEY;

let apiInstance = null;
if (BREVO_API_KEY) {
  apiInstance = new SibApiV3Sdk.TransactionalEmailsApi();
  apiInstance.setApiKey(
    SibApiV3Sdk.TransactionalEmailsApiApiKeys.apiKey,
    BREVO_API_KEY,
  );
}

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
  if (!apiInstance) {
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
    const mail = new SibApiV3Sdk.SendSmtpEmail();
    mail.sender = { name: GONDEREN_ADI, email: GONDEREN_EMAIL };
    mail.to = [{ email: aliciEmail }];
    mail.subject = konu;
    mail.textContent = icerik;

    if (htmlIcerik) {
      mail.htmlContent = htmlIcerik;
    }

    if (ekler.length > 0) {
      mail.attachment = ekler.map((ek) => ({
        name: ek.filename,
        content: Buffer.isBuffer(ek.content)
          ? ek.content.toString("base64")
          : ek.content,
      }));
    }

    const sonuc = await apiInstance.sendTransacEmail(mail);
    console.log(`✅ E-posta gönderildi. Message ID: ${sonuc.body.messageId}`);
    return { simulated: false, success: true, messageId: sonuc.body.messageId };
  } catch (err) {
    const detay = err.response?.body?.message || err.message;
    console.error("E-posta gönderim hatası:", detay);
    return { simulated: false, success: false, error: detay };
  }
}

module.exports = { mailGonder };
