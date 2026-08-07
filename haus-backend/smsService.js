const twilio = require("twilio");

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER;

let client = null;
if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN) {
  client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
}

async function smsGonder(telefon, mesaj) {
  // Twilio bilgileri tanımlı değilse simülasyon modunda çalış
  if (!client || !TWILIO_PHONE_NUMBER) {
    console.log("📱 [SMS SİMÜLASYON] Twilio hesabı henüz bağlı değil.");
    console.log(`   Alıcı: ${telefon}`);
    console.log(`   Mesaj: ${mesaj}`);
    return { simulated: true, success: true };
  }

  // Telefon numarasını uluslararası formata çevir (05XX... -> +905XX...)
  let hedefNumara = telefon.trim();
  if (hedefNumara.startsWith("0")) {
    hedefNumara = "+90" + hedefNumara.slice(1);
  } else if (!hedefNumara.startsWith("+")) {
    hedefNumara = "+90" + hedefNumara;
  }

  try {
    const result = await client.messages.create({
      body: mesaj,
      from: TWILIO_PHONE_NUMBER,
      to: hedefNumara,
    });
    console.log(`✅ SMS gönderildi. SID: ${result.sid}`);
    return { simulated: false, success: true, sid: result.sid };
  } catch (err) {
    console.error("SMS gönderim hatası:", err.message);
    return { simulated: false, success: false, error: err.message };
  }
}

module.exports = { smsGonder };
