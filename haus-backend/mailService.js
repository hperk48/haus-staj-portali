const nodemailer = require("nodemailer");

const GMAIL_USER = process.env.GMAIL_USER;
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD;

let transporter = null;
if (GMAIL_USER && GMAIL_APP_PASSWORD) {
  transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    auth: {
      user: GMAIL_USER,
      pass: GMAIL_APP_PASSWORD,
    },
    family: 4,
  });
}

async function mailGonder(
  aliciEmail,
  konu,
  icerik,
  ekler = [],
  htmlIcerik = null,
) {
  // Gmail bilgileri tanımlı değilse simülasyon modunda çalış
  if (!transporter) {
    console.log("📧 [MAIL SİMÜLASYON] Gmail hesabı henüz bağlı değil.");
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
      from: `"HAUS Staj Portalı" <${GMAIL_USER}>`,
      to: aliciEmail,
      subject: konu,
      text: icerik,
      attachments: ekler,
    };

    if (htmlIcerik) {
      mailAyarlari.html = htmlIcerik;
    }

    const info = await transporter.sendMail(mailAyarlari);
    console.log(`✅ E-posta gönderildi. Message ID: ${info.messageId}`);
    return { simulated: false, success: true, messageId: info.messageId };
  } catch (err) {
    console.error("E-posta gönderim hatası:", err.message);
    return { simulated: false, success: false, error: err.message };
  }
}

module.exports = { mailGonder };
