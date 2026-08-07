require("dotenv").config();
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

// Kullanım: node ilkIkOlustur.js <email> <sifre>
// Bu script SADECE İLK İK hesabını oluşturmak için, kurulum sırasında bir kereliğine çalıştırılır.

async function ilkIkOlustur() {
  const [email, sifre] = process.argv.slice(2);

  if (!email || !sifre) {
    console.log("Kullanım: node ilkIkOlustur.js <email> <sifre>");
    process.exit(1);
  }

  if (sifre.length < 6) {
    console.log("Şifre en az 6 karakter olmalıdır.");
    process.exit(1);
  }

  const db = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const hashSifre = await bcrypt.hash(sifre, 10);

  try {
    const [result] = await db.execute(
      "INSERT INTO HAUS_Kullanicilar (Email, Sifre, Rol) VALUES (?, ?, 'IK')",
      [email, hashSifre],
    );

    console.log(
      `✅ İlk İK hesabı oluşturuldu! KullaniciID: ${result.insertId}`,
    );
    console.log(
      "Not: Bu şifreyi güvenli bir yerde sakla, script çıktısında görünmeyecek.",
    );
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      console.log("Bu e-posta zaten kayıtlı.");
    } else {
      console.error("❌ Hata:", err.message);
    }
  } finally {
    await db.end();
  }
}

ilkIkOlustur();
