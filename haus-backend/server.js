require("dotenv").config();

const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cron = require("node-cron");
const crypto = require("crypto");
const XLSX = require("xlsx");
const logger = require("./logger");
const rateLimit = require("express-rate-limit");
const http = require("http");
const { Server } = require("socket.io");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const puppeteer = require("puppeteer-core");
const { execSync } = require("child_process");
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:3000";

// Gerekli upload klasörlerini, yoksa otomatik oluştur
const gerekliKlasorler = [
  "uploads/cv",
  "uploads/gorevler",
  "uploads/topluluk",
  "uploads/profil-fotograflari",
  "uploads/rapor-gorselleri",
  "logs",
];
gerekliKlasorler.forEach((klasor) => {
  fs.mkdirSync(klasor, { recursive: true });
});

const girisLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 dakika
  max: 5,
  message: {
    error:
      "Çok fazla giriş denemesi yaptınız. Lütfen 15 dakika sonra tekrar deneyin.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const sifreSifirlaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: {
    error:
      "Çok fazla şifre sıfırlama talebi gönderdiniz. Lütfen 15 dakika sonra tekrar deneyin.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// docx kütüphanesi modülleri EN ÜSTE TEK SEFERDE TANIMLANIYOR
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ImageRun,
  PageBreak,
  BorderStyle,
} = require("docx");

const { mailGonder } = require("./mailService");

const app = express();
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  const baslangic = Date.now();
  res.on("finish", () => {
    const sure = Date.now() - baslangic;
    logger.info(
      `${req.method} ${req.originalUrl} ${res.statusCode} - ${sure}ms`,
    );
  });
  next();
});
app.set("trust proxy", 1);
app.use("/uploads", express.static("uploads"));

let db;

async function connectDB(deneme = 1) {
  const maksimumDeneme = 10;
  try {
    db = mysql.createPool({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });

    // Havuzun gerçekten çalıştığını doğrulamak için bir test sorgusu
    await db.query("SELECT 1");
    console.log("✅ HAUS MySQL Veritabanına Başarıyla Bağlanıldı!");
  } catch (err) {
    console.error(
      `❌ MySQL Bağlantı Hatası (deneme ${deneme}/${maksimumDeneme}):`,
      err.message,
    );

    if (deneme < maksimumDeneme) {
      console.log("🔄 3 saniye sonra tekrar denenecek...");
      setTimeout(() => connectDB(deneme + 1), 3000);
    } else {
      console.error(
        "❌ Maksimum deneme sayısına ulaşıldı, veritabanına bağlanılamadı.",
      );
    }
  }
}

connectDB();

// ---------- Multer (CV dosya yükleme) ayarları ----------
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/cv/");
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Sadece PDF dosyalarına izin verilmektedir!"), false);
    }
    cb(null, true);
  },
});
// ---------- Multer (Görev tamamlama dosyaları) ayarları ----------
const gorevStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/gorevler/");
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const gorevUpload = multer({
  storage: gorevStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

// ---------- Multer (Profil Fotoğrafları) ayarları ----------
const profilFotoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/profil-fotograflari/");
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const profilFotoUpload = multer({
  storage: profilFotoStorage,
  limits: { fileSize: 3 * 1024 * 1024 }, // 3MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Sadece görsel dosyaları yüklenebilir!"), false);
    }
    cb(null, true);
  },
});

// ---------- Multer (Toplu Kullanıcı Ekleme Excel'i) ayarları ----------
const topluExcelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

app.post(
  "/api/ik/toplu-kullanici-ekle",
  verifyToken,
  topluExcelUpload.single("excel"),
  async (req, res) => {
    if (req.user.rol !== "IK") {
      return res
        .status(403)
        .json({ error: "Bu işlem için İK yetkisi gereklidir." });
    }

    if (!req.file) {
      return res.status(400).json({ error: "Excel dosyası zorunludur." });
    }

    try {
      const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
      const sayfa = workbook.Sheets[workbook.SheetNames[0]];
      const satirlar = XLSX.utils.sheet_to_json(sayfa, { defval: "" });

      const sonuclar = { basarili: 0, basarisiz: 0, hatalar: [] };

      for (const satir of satirlar) {
        const rol = String(satir.Rol || "").trim();

        // Sadece geçerli Rol değeri olan satırları işle (not/açıklama satırlarını otomatik atla)
        if (rol !== "Mentor" && rol !== "Stajyer") {
          continue;
        }

        const adSoyad = String(satir.AdSoyad || "").trim();
        const email = String(satir.Email || "").trim();
        const departman = String(satir.Departman || "").trim();

        if (!adSoyad || !email || !departman) {
          sonuclar.basarisiz++;
          sonuclar.hatalar.push(
            `${email || "(email yok)"}: Ad Soyad, Email ve Departman zorunludur.`,
          );
          continue;
        }

        const connection = await db.getConnection();
        try {
          await connection.beginTransaction();

          const geciciSifre = generateTempPassword();
          const hashSifre = await bcrypt.hash(geciciSifre, 10);

          const [kullaniciResult] = await connection.execute(
            "INSERT INTO HAUS_Kullanicilar (Email, Sifre, Rol) VALUES (?, ?, ?)",
            [email, hashSifre, rol === "IK" ? "IK" : rol],
          );
          const yeniKullaniciId = kullaniciResult.insertId;

          if (rol === "Mentor") {
            await connection.execute(
              "INSERT INTO HAUS_Mentorler (AdSoyad, Email, Departman, KullaniciID) VALUES (?, ?, ?, ?)",
              [adSoyad, email, departman, yeniKullaniciId],
            );
          } else {
            const universite = String(satir.Universite || "").trim();
            const bolum = String(satir.Bolum || "").trim();
            const baslangicTarihi = satir.BaslangicTarihi
              ? new Date(satir.BaslangicTarihi)
              : new Date();
            const stajGunSayisi = parseInt(satir.StajGunSayisi) || 30;

            await connection.execute(
              `INSERT INTO HAUS_Stajyerler
                (AdSoyad, Email, Telefon, Universite, Bolum, Departman, Durum, KullaniciID, BaslangicTarihi, StajGunSayisi)
               VALUES (?, ?, ?, ?, ?, ?, 'Aktif', ?, ?, ?)`,
              [
                adSoyad,
                email,
                "",
                universite,
                bolum,
                departman,
                yeniKullaniciId,
                baslangicTarihi,
                stajGunSayisi,
              ],
            );
          }

          await connection.commit();

          await mailGonder(
            email,
            "HAUS Staj Portalı - Hesabınız Oluşturuldu",
            `Merhaba ${adSoyad},\n\nHAUS Staj Portalı'nda sizin için bir hesap oluşturuldu.\n\nE-posta: ${email}\nGeçici Şifre: ${geciciSifre}\n\nİlk girişinizde bu şifreyi değiştirmenizi öneririz.\n\nHAUS Centrifuge Technologies`,
          );

          sonuclar.basarili++;
        } catch (satirHatasi) {
          await connection.rollback();
          sonuclar.basarisiz++;
          const detay =
            satirHatasi.code === "ER_DUP_ENTRY"
              ? "Bu e-posta zaten kayıtlı."
              : satirHatasi.message;
          sonuclar.hatalar.push(`${email}: ${detay}`);
        } finally {
          connection.release();
        }
      }

      res.status(200).json({
        message: `İşlem tamamlandı: ${sonuclar.basarili} başarılı, ${sonuclar.basarisiz} başarısız.`,
        ...sonuclar,
      });
    } catch (err) {
      console.error("Toplu kullanıcı ekleme hatası:", err);
      res
        .status(500)
        .json({ error: "Excel dosyası işlenirken bir hata oluştu." });
    }
  },
);

app.post(
  "/api/profil-fotografi-yukle",
  verifyToken,
  profilFotoUpload.single("fotograf"),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "Fotoğraf dosyası zorunludur." });
    }

    const fotoYolu = req.file.path.replace(/\\/g, "/");

    try {
      if (req.user.rol === "Stajyer") {
        await db.execute(
          "UPDATE HAUS_Stajyerler SET ProfilFotografi = ? WHERE KullaniciID = ?",
          [fotoYolu, req.user.kullaniciId],
        );
      } else if (req.user.rol === "Mentor") {
        await db.execute(
          "UPDATE HAUS_Mentorler SET ProfilFotografi = ? WHERE KullaniciID = ?",
          [fotoYolu, req.user.kullaniciId],
        );
      } else if (req.user.rol === "IK") {
        await db.execute(
          "UPDATE HAUS_Kullanicilar SET ProfilFotografi = ? WHERE KullaniciID = ?",
          [fotoYolu, req.user.kullaniciId],
        );
      }

      res.status(200).json({
        message: "Profil fotoğrafınız güncellendi.",
        fotoYolu,
      });
    } catch (err) {
      console.error("Profil fotoğrafı yükleme hatası:", err);
      res.status(500).json({ error: "Fotoğraf yüklenirken bir hata oluştu." });
    }
  },
);

app.get("/api/ik/profil", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  try {
    const [rows] = await db.execute(
      "SELECT KullaniciID, Email, ProfilFotografi FROM HAUS_Kullanicilar WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Kullanıcı bulunamadı." });
    }

    res.status(200).json(rows[0]);
  } catch (err) {
    console.error("İK profil getirme hatası:", err);
    res
      .status(500)
      .json({ error: "Profil bilgileri getirilirken bir hata oluştu." });
  }
});

// ---------- Multer (Topluluk gönderi görselleri) ayarları ----------
const topluluGorselStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/topluluk/");
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const topluluGorselUpload = multer({
  storage: topluluGorselStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Sadece görsel dosyaları yüklenebilir!"), false);
    }
    cb(null, true);
  },
});

// ---------- Multer (Günlük Rapor Görselleri) ayarları ----------
const raporGorselStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/rapor-gorselleri/");
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const raporGorselUpload = multer({
  storage: raporGorselStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Sadece görsel dosyaları yüklenebilir!"), false);
    }
    cb(null, true);
  },
});

app.post(
  "/api/gunluk-rapor/gorsel-yukle",
  verifyToken,
  raporGorselUpload.single("file"),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "Görsel dosyası zorunludur." });
    }

    const gorselYolu = req.file.path.replace(/\\/g, "/");
    res.status(200).json({
      location: `${BACKEND_URL}/${gorselYolu}`,
    });
  },
);

// ---------- Yardımcı fonksiyonlar ----------

function generateTempPassword(uzunluk = 10) {
  const karakterler = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let sifre = "";
  for (let i = 0; i < uzunluk; i++) {
    sifre += karakterler.charAt(Math.floor(Math.random() * karakterler.length));
  }
  return sifre;
}

function htmlKodlariniCoz(metin) {
  if (!metin) return metin;
  return metin
    .replace(/&nbsp;/g, " ")
    .replace(/&uuml;/g, "ü")
    .replace(/&Uuml;/g, "Ü")
    .replace(/&ouml;/g, "ö")
    .replace(/&Ouml;/g, "Ö")
    .replace(/&ccedil;/g, "ç")
    .replace(/&Ccedil;/g, "Ç")
    .replace(/&scedil;|&#351;/g, "ş")
    .replace(/&#350;/g, "Ş")
    .replace(/&#287;/g, "ğ")
    .replace(/&#286;/g, "Ğ")
    .replace(/&#305;/g, "ı")
    .replace(/&#304;/g, "İ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

async function bildirimOlustur(kullaniciId, mesaj) {
  if (!kullaniciId) return;
  try {
    await db.execute(
      "INSERT INTO HAUS_Bildirimler (KullaniciID, Mesaj) VALUES (?, ?)",
      [kullaniciId, mesaj],
    );
  } catch (err) {
    console.error("Bildirim oluşturma hatası:", err);
  }
}
function raporOnayTokenOlustur(raporId, mentorId) {
  return jwt.sign(
    { raporId, mentorId, amac: "rapor-onayla" },
    process.env.JWT_SECRET,
    { expiresIn: "30d" },
  );
}

app.get("/api/rapor-onayla-link/:token", async (req, res) => {
  const { token } = req.params;

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.amac !== "rapor-onayla") {
      throw new Error("Geçersiz token amacı.");
    }
  } catch (err) {
    return res.status(400).send(
      `<html><body style="font-family:sans-serif;text-align:center;padding:60px;">
        <h2 style="color:#c0392b;">Bağlantının süresi dolmuş veya geçersiz.</h2>
        <p>Lütfen sisteme giriş yaparak işlemi tamamlayın.</p>
      </body></html>`,
    );
  }

  const { raporId, mentorId } = payload;

  try {
    const [result] = await db.execute(
      `UPDATE HAUS_DailyRaporlar
       SET OnayDurumu = 'Onaylandı', OnayTarihi = NOW(), OnaylayanMentorID = ?
       WHERE RaporID = ? AND OnayDurumu = 'Onay Bekliyor'`,
      [mentorId, raporId],
    );

    if (result.affectedRows === 0) {
      return res.send(
        `<html><body style="font-family:sans-serif;text-align:center;padding:60px;">
          <h2 style="color:#b26a00;">Bu rapor zaten değerlendirilmiş.</h2>
        </body></html>`,
      );
    }

    const [raporRows] = await db.execute(
      `SELECT s.AdSoyad AS StajyerAdi, s.Email AS StajyerEmail, s.KullaniciID AS StajyerKullaniciID, r.Tarih
       FROM HAUS_DailyRaporlar r
       JOIN HAUS_Stajyerler s ON r.StajyerID = s.StajyerID
       WHERE r.RaporID = ?`,
      [raporId],
    );

    if (raporRows.length > 0) {
      const { StajyerAdi, StajyerEmail, StajyerKullaniciID, Tarih } =
        raporRows[0];
      const raporTarihi = new Date(Tarih).toLocaleDateString("tr-TR");

      await mailGonder(
        StajyerEmail,
        `${raporTarihi} Tarihli Günlük Raporunuz Onaylandı`,
        `Merhaba ${StajyerAdi},\n\n${raporTarihi} tarihli günlük raporunuz mentorunuz tarafından onaylandı.\n\nHAUS Centrifuge Technologies`,
      );

      await bildirimOlustur(
        StajyerKullaniciID,
        `${raporTarihi} tarihli günlük raporunuz onaylandı.`,
      );
    }

    res.send(
      `<html><body style="font-family:sans-serif;text-align:center;padding:60px;">
        <h2 style="color:#1e7e42;">✅ Rapor başarıyla onaylandı.</h2>
        <p>Bu sekmeyi kapatabilirsiniz.</p>
      </body></html>`,
    );
  } catch (err) {
    console.error("E-posta üzerinden onaylama hatası:", err);
    res.status(500).send(
      `<html><body style="font-family:sans-serif;text-align:center;padding:60px;">
        <h2 style="color:#c0392b;">Bir hata oluştu.</h2>
      </body></html>`,
    );
  }
});

// ---------- JWT Doğrulama Middleware ----------

function verifyToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // "Bearer <token>"

  if (!token) {
    return res.status(401).json({ error: "Yetkilendirme token'ı bulunamadı." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { kullaniciId, email, rol }
    next();
  } catch (err) {
    return res
      .status(401)
      .json({ error: "Token geçersiz veya süresi dolmuş." });
  }
}

// ---------- Staj Tamamlama Sertifikası (PDF) ----------

// ---------- Staj Tamamlama Sertifikası (PDF) ----------

function sertifikaOlustur(stajyer) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 0 });
    const parcalar = [];

    doc.on("data", (parca) => parcalar.push(parca));
    doc.on("end", () => resolve(Buffer.concat(parcalar)));
    doc.on("error", reject);

    doc.registerFont(
      "Govde",
      path.join(__dirname, "fonts", "Roboto-Regular.ttf"),
    );
    doc.registerFont(
      "Govde-Kalin",
      path.join(__dirname, "fonts", "Roboto-Bold.ttf"),
    );
    doc.registerFont(
      "Govde-Italik",
      path.join(__dirname, "fonts", "Roboto-Italic.ttf"),
    );

    const genislik = doc.page.width;
    const yukseklik = doc.page.height;
    const kirmizi = "#b1002c";
    const koyu = "#281717";
    const gri = "#5f5e5e";

    // ---- Dış zemin ----
    doc.rect(0, 0, genislik, yukseklik).fill("#fffdfb");

    // ---- Üst/alt renkli şeritler ----
    doc.rect(0, 0, genislik, 18).fill(kirmizi);
    doc.rect(0, yukseklik - 18, genislik, 18).fill(kirmizi);

    // ---- Çift çerçeve ----
    doc
      .rect(40, 40, genislik - 80, yukseklik - 80)
      .lineWidth(1.5)
      .strokeColor(kirmizi)
      .stroke();
    doc
      .rect(48, 48, genislik - 96, yukseklik - 96)
      .lineWidth(0.5)
      .strokeColor("#e6bdbc")
      .stroke();

    // ---- Köşe süsleri ----
    [
      [48, 48],
      [genislik - 58, 48],
      [48, yukseklik - 58],
      [genislik - 58, yukseklik - 58],
    ].forEach(([x, y]) => {
      doc.rect(x, y, 10, 10).fill(kirmizi);
    });

    // ---- Logo ----
    const logoYolu = path.join(__dirname, "assets", "haus-logo.png");
    if (fs.existsSync(logoYolu)) {
      doc.image(logoYolu, genislik / 2 - 45, 65, { width: 90 });
    } else {
      console.error("⚠ Sertifika logosu bulunamadı, yol:", logoYolu);
    }

    // ---- Kurum adı ----
    doc
      .font("Govde-Kalin")
      .fontSize(12)
      .fillColor(koyu)
      .text("HAUS CENTRIFUGE TECHNOLOGIES", 0, 145, {
        align: "center",
        characterSpacing: 2,
      });

    doc
      .font("Govde")
      .fontSize(9)
      .fillColor(gri)
      .text(
        "Ata OSB Mahallesi, Denizli Bulvarı, No: 110, Efeler / Aydın",
        0,
        162,
        {
          align: "center",
        },
      );

    // ---- Ayraç ----
    doc
      .moveTo(genislik / 2 - 60, 185)
      .lineTo(genislik / 2 + 60, 185)
      .lineWidth(0.75)
      .strokeColor(kirmizi)
      .stroke();

    // ---- Başlık ----
    doc
      .font("Govde-Kalin")
      .fontSize(28)
      .fillColor(kirmizi)
      .text("STAJ TAMAMLAMA SERTİFİKASI", 0, 210, {
        align: "center",
        characterSpacing: 1,
      });

    doc
      .font("Govde-Italik")
      .fontSize(11)
      .fillColor(gri)
      .text("Certificate of Internship Completion", 0, 248, {
        align: "center",
      });

    // ---- Gövde metni ----
    doc
      .font("Govde")
      .fontSize(13)
      .fillColor(koyu)
      .text(
        `Bu belge, ${stajyer.AdSoyad} adlı öğrencinin, ${stajyer.Universite} — ${stajyer.Bolum} bölümü öğrencisi olarak, HAUS Centrifuge Technologies bünyesinde ${stajyer.Departman} departmanında stajını başarıyla tamamladığını belgeler.`,
        90,
        295,
        { align: "center", width: genislik - 180, lineGap: 8 },
      );

    // ---- Tarih kutusu ----
    const baslangic = new Date(stajyer.BaslangicTarihi);
    const bitis = new Date(baslangic);
    bitis.setDate(bitis.getDate() + (stajyer.StajGunSayisi || 0));

    const kutuY = 400;
    doc
      .roundedRect(genislik / 2 - 140, kutuY, 280, 55, 6)
      .fillColor("#fdf2f2")
      .fill();

    doc
      .font("Govde-Kalin")
      .fontSize(13)
      .fillColor(koyu)
      .text(
        `${baslangic.toLocaleDateString("tr-TR")}  —  ${bitis.toLocaleDateString("tr-TR")}`,
        genislik / 2 - 140,
        kutuY + 12,
        {
          align: "center",
          width: 280,
        },
      );
    doc
      .font("Govde")
      .fontSize(10)
      .fillColor(gri)
      .text(
        `Toplam ${stajyer.StajGunSayisi || 0} iş günü`,
        genislik / 2 - 140,
        kutuY + 32,
        {
          align: "center",
          width: 280,
        },
      );

    // ---- Mühür ----
    const muhurX = genislik - 130;
    const muhurY = yukseklik - 190;
    doc.circle(muhurX, muhurY, 42).lineWidth(2).strokeColor(kirmizi).stroke();
    doc
      .circle(muhurX, muhurY, 36)
      .lineWidth(0.75)
      .strokeColor(kirmizi)
      .stroke();
    doc
      .font("Govde-Kalin")
      .fontSize(9)
      .fillColor(kirmizi)
      .text("HAUS", muhurX - 30, muhurY - 12, { width: 60, align: "center" });
    doc
      .font("Govde")
      .fontSize(7)
      .fillColor(kirmizi)
      .text("ONAYLI", muhurX - 30, muhurY, { width: 60, align: "center" });
    doc
      .font("Govde")
      .fontSize(7)
      .fillColor(kirmizi)
      .text(new Date().getFullYear().toString(), muhurX - 30, muhurY + 12, {
        width: 60,
        align: "center",
      });

    // ---- İmza alanları ----
    const imzaY = yukseklik - 150;
    doc
      .moveTo(90, imzaY)
      .lineTo(260, imzaY)
      .strokeColor(koyu)
      .lineWidth(0.5)
      .stroke();
    doc
      .font("Govde")
      .fontSize(10)
      .fillColor(koyu)
      .text("Öğrencinin İmzası", 90, imzaY + 6, {
        width: 170,
        align: "center",
      });

    doc.moveTo(320, imzaY).lineTo(490, imzaY).stroke();
    doc.text("Kurum Yetkilisinin İmzası", 320, imzaY + 6, {
      width: 170,
      align: "center",
    });

    doc.end();
  });
}

// ---------- Staj Defteri PDF Export ----------

function stajDefteriPdfOlustur(stajyer, raporlar) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const parcalar = [];

    doc.on("data", (parca) => parcalar.push(parca));
    doc.on("end", () => resolve(Buffer.concat(parcalar)));
    doc.on("error", reject);

    doc.registerFont(
      "Govde",
      path.join(__dirname, "fonts", "Roboto-Regular.ttf"),
    );
    doc.registerFont(
      "Govde-Kalin",
      path.join(__dirname, "fonts", "Roboto-Bold.ttf"),
    );

    const genislik = doc.page.width;
    const koyu = "#281717";
    const gri = "#5f5e5e";
    const kirmizi = "#b1002c";

    raporlar.forEach((rapor, index) => {
      if (index > 0) doc.addPage();

      const sayfaNo = index + 1;
      const tarihFormatli = new Date(rapor.Tarih).toLocaleDateString("tr-TR");

      // Ham HTML'den etiketleri temizle (düz metin için)
      const rawHtml = rapor.DunNeYapildi || "";

      // Kod bloklarını ayır
      const codeMatches = [
        ...rawHtml.matchAll(/<(pre|code)[^>]*>([\s\S]*?)<\/\1>/gi),
      ];
      const kodBloklari = codeMatches.map((m) =>
        htmlKodlariniCoz(m[2].replace(/<[^>]*>?/gm, "")).trim(),
      );

      // Kod bloklarını çıkarıp geri kalan düz metni al
      const kodsuzHtml = rawHtml.replace(
        /<(pre|code)[^>]*>[\s\S]*?<\/\1>/gi,
        "",
      );
      const duzMetin = htmlKodlariniCoz(kodsuzHtml.replace(/<[^>]*>?/gm, " "))
        .replace(/\s+/g, " ")
        .trim();

      const yapilanIsBasligi = htmlKodlariniCoz(
        (rapor.BugunNeYapiyor || "Günlük Staj Çalışmaları").replace(
          /<[^>]*>?/gm,
          " ",
        ),
      )
        .replace(/\s+/g, " ")
        .trim();

      // ---- Üst Header tablosu (çerçeve) ----
      const headerY = 50;
      const headerYukseklik = 55;
      doc
        .rect(50, headerY, genislik - 100, headerYukseklik)
        .lineWidth(0.75)
        .strokeColor(koyu)
        .stroke();
      doc
        .moveTo(genislik - 180, headerY)
        .lineTo(genislik - 180, headerY + headerYukseklik)
        .stroke();

      doc
        .font("Govde-Kalin")
        .fontSize(9)
        .fillColor(koyu)
        .text("Yapılan İş:", 60, headerY + 8, { continued: true })
        .font("Govde")
        .text(` ${yapilanIsBasligi}`, { width: genislik - 260 });

      doc
        .font("Govde-Kalin")
        .fontSize(9)
        .text("Sayfa No:", genislik - 170, headerY + 8, { continued: true })
        .font("Govde")
        .text(` ${sayfaNo}`);
      doc
        .font("Govde-Kalin")
        .fontSize(9)
        .text("Tarih:", genislik - 170, headerY + 32, { continued: true })
        .font("Govde")
        .text(` ${tarihFormatli}`);

      // ---- Orta İçerik ----
      doc
        .font("Govde")
        .fontSize(11)
        .fillColor(koyu)
        .text(
          duzMetin || "Açıklama girilmemiştir.",
          55,
          headerY + headerYukseklik + 20,
          {
            width: genislik - 110,
            lineGap: 4,
          },
        );

      // Kod bloklarını gri kutu içinde, monospace fontla ekle
      // Kod bloklarını gri kutu içinde, temiz metinle ekle
      kodBloklari.forEach((kod) => {
        // TAB ve diğer görünmez kontrol karakterlerini temizle (PDFKit'in Courier fontunda çöp karaktere yol açıyordu)
        const temizKod = kod
          .replace(/\t/g, "  ")
          .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");

        const kutuBaslangicY = doc.y + 10;
        const satirlar = temizKod.split("\n");
        const kutuYuksekligi = satirlar.length * 12 + 16;

        doc
          .rect(55, kutuBaslangicY, genislik - 110, kutuYuksekligi)
          .fillColor("#f4f4f4")
          .fill();
        doc
          .rect(55, kutuBaslangicY, 3, kutuYuksekligi)
          .fillColor("#9b1b22")
          .fill();

        doc
          .font("Govde")
          .fontSize(9)
          .fillColor("#222222")
          .text(temizKod, 65, kutuBaslangicY + 8, { width: genislik - 130 });

        doc.moveDown(1);
      });
      // ---- Alt İmza Tablosu ----
      const imzaY = doc.page.height - 100;
      doc
        .rect(50, imzaY, genislik - 100, 50)
        .lineWidth(0.75)
        .strokeColor(koyu)
        .stroke();
      doc
        .moveTo(genislik / 2, imzaY)
        .lineTo(genislik / 2, imzaY + 50)
        .stroke();

      doc
        .font("Govde-Kalin")
        .fontSize(9)
        .fillColor(koyu)
        .text("Öğrencinin İmzası:", 60, imzaY + 8);
      doc.text("Kurum Yetkilisinin İmzası:", genislik / 2 + 10, imzaY + 8);
    });

    doc.end();
  });
}

// ---------- Serbest Tasarımlı Şablon → PDF (Puppeteer ile) ----------

async function ozelTasarimPdfOlustur(tasarimHtmlHam, stajyer, raporlar) {
  // TinyMCE'nin Türkçe karakterleri HTML koduna çevirmesini (Ü → &Uuml; gibi) düzeltiyoruz
  let tasarimHtml = htmlKodlariniCoz(tasarimHtmlHam);
  const donguEslesme = tasarimHtml.match(
    /\[GÜN_BAŞLA\]([\s\S]*?)\[GÜN_BİTİR\]/,
  );

  let sayfalarHtml = "";

  if (donguEslesme) {
    const donguSablonu = donguEslesme[1];
    const oncesi = tasarimHtml.slice(0, donguEslesme.index);
    const sonrasi = tasarimHtml.slice(
      donguEslesme.index + donguEslesme[0].length,
    );

    raporlar.forEach((rapor, index) => {
      let gunHtml = donguSablonu
        .replaceAll("{sayfaNo}", index + 1)
        .replaceAll(
          "{tarih}",
          new Date(rapor.Tarih).toLocaleDateString("tr-TR"),
        )
        .replaceAll(
          "{yapilanIs}",
          htmlKodlariniCoz(rapor.BugunNeYapiyor || "").trim(),
        )
        .replaceAll(
          "{icerik}",
          htmlKodlariniCoz(rapor.DunNeYapildi || "").trim(),
        );
      sayfalarHtml += `<div style="page-break-after: always;">${gunHtml}</div>`;
    });

    tasarimHtml = oncesi + sayfalarHtml + sonrasi;
  } else {
    // Etiketler kullanılmamış — tüm tasarımın kendisini, her onaylı rapor için
    // ayrı bir sayfa olarak tekrarlıyoruz (kullanıcı dostu varsayılan davranış)
    raporlar.forEach((rapor, index) => {
      let gunHtml = tasarimHtml
        .replaceAll("{sayfaNo}", index + 1)
        .replaceAll(
          "{tarih}",
          new Date(rapor.Tarih).toLocaleDateString("tr-TR"),
        )
        .replaceAll(
          "{yapilanIs}",
          htmlKodlariniCoz(rapor.BugunNeYapiyor || "").trim(),
        )
        .replaceAll(
          "{icerik}",
          htmlKodlariniCoz(rapor.DunNeYapildi || "").trim(),
        );
      sayfalarHtml += `<div style="page-break-after: always;">${gunHtml}</div>`;
    });

    tasarimHtml = sayfalarHtml;
  }

  // Öğrenci bilgisi etiketlerini doldur (döngü dışında, üstte/altta kullanılabilir)
  tasarimHtml = tasarimHtml
    .replaceAll("{ogrenciAdi}", stajyer.AdSoyad || "")
    .replaceAll("{universite}", stajyer.Universite || "")
    .replaceAll("{bolum}", stajyer.Bolum || "")
    .replaceAll("{departman}", stajyer.Departman || "");

  const tamHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; font-size: 12px; color: #281717; }
        table { border-collapse: collapse; width: 100%; }
        td, th { border: 1px solid #281717; padding: 6px; }
        pre { background: #f4f4f4; border-left: 3px solid #b1002c; padding: 10px 14px; border-radius: 4px; overflow-x: auto; font-size: 11px; }
        code { font-family: 'Courier New', monospace; }
      </style>
    </head>
    <body>${tasarimHtml}</body>
    </html>
  `;

  const browser = await puppeteer.launch({
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(tamHtml, { waitUntil: "networkidle0" });
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "40px", bottom: "40px", left: "40px", right: "40px" },
    });
    return pdfBuffer;
  } finally {
    await browser.close();
  }
}

app.get(
  "/api/staj-defteri/:stajyerId/export-ozel-tasarim",
  verifyToken,
  async (req, res) => {
    const { stajyerId } = req.params;

    try {
      const [stajyerRows] = await db.execute(
        `SELECT AdSoyad, Universite, Bolum, Departman FROM HAUS_Stajyerler WHERE StajyerID = ?`,
        [stajyerId],
      );

      if (stajyerRows.length === 0) {
        return res.status(404).json({ error: "Stajyer bulunamadı." });
      }

      const [tasarimRows] = await db.execute(
        "SELECT TasarimHtml FROM HAUS_SablonTasarimlari WHERE StajyerID = ?",
        [stajyerId],
      );

      if (tasarimRows.length === 0 || !tasarimRows[0].TasarimHtml) {
        return res.status(400).json({
          error: "Henüz bir şablon tasarımı kaydetmediniz.",
        });
      }

      const [raporRows] = await db.execute(
        `SELECT Tarih, DunNeYapildi, BugunNeYapiyor
       FROM HAUS_DailyRaporlar
       WHERE StajyerID = ? AND OnayDurumu = 'Onaylandı'
       ORDER BY Tarih ASC`,
        [stajyerId],
      );

      if (raporRows.length === 0) {
        return res
          .status(400)
          .json({ error: "Bu stajyere ait onaylı bir rapor bulunamadı." });
      }

      const pdfBuffer = await ozelTasarimPdfOlustur(
        tasarimRows[0].TasarimHtml,
        stajyerRows[0],
        raporRows,
      );

      const adSoyad = stajyerRows[0].AdSoyad.replace(/\s+/g, "_");
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${adSoyad}_Staj_Defteri_Ozel.pdf"`,
      );
      res.send(pdfBuffer);
    } catch (err) {
      console.error("Özel tasarım PDF oluşturma hatası:", err);
      res.status(500).json({ error: "PDF oluşturulurken bir hata oluştu." });
    }
  },
);

app.get(
  "/api/staj-defteri/:stajyerId/export-pdf",
  verifyToken,
  async (req, res) => {
    const { stajyerId } = req.params;

    try {
      const [stajyerRows] = await db.execute(
        `SELECT AdSoyad, Universite, Bolum, Departman FROM HAUS_Stajyerler WHERE StajyerID = ?`,
        [stajyerId],
      );

      if (stajyerRows.length === 0) {
        return res.status(404).json({ error: "Stajyer bulunamadı." });
      }

      const [raporRows] = await db.execute(
        `SELECT Tarih, DunNeYapildi, BugunNeYapiyor
       FROM HAUS_DailyRaporlar
       WHERE StajyerID = ? AND OnayDurumu = 'Onaylandı'
       ORDER BY Tarih ASC`,
        [stajyerId],
      );

      if (raporRows.length === 0) {
        return res
          .status(400)
          .json({ error: "Bu stajyere ait onaylı bir rapor bulunamadı." });
      }

      const pdfBuffer = await stajDefteriPdfOlustur(stajyerRows[0], raporRows);
      const adSoyad = stajyerRows[0].AdSoyad || "Stajyer";

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${adSoyad.replace(/\s+/g, "_")}_Staj_Defteri.pdf"`,
      );
      res.send(pdfBuffer);
    } catch (err) {
      console.error("Staj defteri PDF oluşturma hatası:", err);
      res.status(500).json({ error: "PDF oluşturulurken bir hata oluştu." });
    }
  },
);
// ---------- Genel ----------

app.get("/", (req, res) => {
  res.send("HAUS Portal Backend Sunucusu Çalışıyor!");
});

// ---------- Aday Başvurusu ----------

app.post("/api/staj-basvuru", upload.single("cv"), async (req, res) => {
  try {
    const {
      ad_soyad,
      telefon,
      eposta,
      okul,
      bolum,
      bolum_kategorisi,
      sinif,
      departman,
    } = req.body;

    if (
      !ad_soyad ||
      !telefon ||
      !eposta ||
      !okul ||
      !bolum ||
      !bolum_kategorisi ||
      !sinif ||
      !departman
    ) {
      return res
        .status(400)
        .json({ error: "Lütfen tüm zorunlu alanları doldurun!" });
    }
    if (!req.file) {
      return res
        .status(400)
        .json({ error: "Özgeçmiş(CV) dosyası zorunludur!" });
    }
    const cv_path = req.file.path;

    const [result] = await db.execute(
      `INSERT INTO HAUS_Stajyerler
        (AdSoyad, Email, Telefon, Universite, Bolum, BolumKategorisi, Sinif, Departman, CVPath)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ad_soyad,
        eposta,
        telefon,
        okul,
        bolum,
        bolum_kategorisi,
        sinif,
        departman,
        cv_path,
      ],
    );
    res.status(201).json({
      message: "Staj başvurunuz başarıyla alındı!",
      stajyerId: result.insertId,
    });
  } catch (err) {
    console.error("Başvuru Kaydı Hatası:", err);

    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(400)
        .json({ error: "Bu e-posta adresi ile daha önce başvuru yapılmış!" });
    }

    res
      .status(500)
      .json({ error: "Başvuru kaydedilirken bir sunucu hatası oluştu." });
  }
});

// ---------- İK Onay Paneli ----------

app.get("/api/basvurular/bekleyen", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }
  try {
    const [rows] = await db.execute(
      `SELECT StajyerID, AdSoyad, Email, Telefon, Universite, Bolum,
              BolumKategorisi, Sinif, Departman, CVPath, KayitTarihi
       FROM HAUS_Stajyerler
       WHERE Durum = 'Onay Bekliyor'
       ORDER BY KayitTarihi DESC`,
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("Bekleyen başvurular getirme hatası:", err);
    res.status(500).json({ error: "Başvurular getirilirken bir hata oluştu." });
  }
});

app.post("/api/basvuru-onayla", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }
  const { stajyerId } = req.body;

  if (!stajyerId) {
    return res.status(400).json({ error: "stajyerId zorunludur." });
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [stajyerRows] = await connection.execute(
      "SELECT * FROM HAUS_Stajyerler WHERE StajyerID = ? AND Durum = 'Onay Bekliyor'",
      [stajyerId],
    );

    if (stajyerRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        error: "Başvuru bulunamadı veya zaten değerlendirilmiş.",
      });
    }

    const stajyer = stajyerRows[0];

    const geciciSifre = generateTempPassword();
    const hashSifre = await bcrypt.hash(geciciSifre, 10);

    const [kullaniciResult] = await connection.execute(
      "INSERT INTO HAUS_Kullanicilar (Email, Sifre, Rol) VALUES (?, ?, 'Stajyer')",
      [stajyer.Email, hashSifre],
    );
    const yeniKullaniciId = kullaniciResult.insertId;

    await connection.execute(
      `UPDATE HAUS_Stajyerler
       SET Durum = 'Aktif', KullaniciID = ?, BaslangicTarihi = CURDATE()
       WHERE StajyerID = ?`,
      [yeniKullaniciId, stajyerId],
    );

    await connection.commit();

    const mailKonu = "HAUS Staj Portalı - Başvurunuz Onaylandı";
    const mailIcerik = `Merhaba ${stajyer.AdSoyad},\n\nStaj başvurunuz onaylandı. Sisteme giriş yapabilmeniz için bilgileriniz aşağıdadır.\n\nE-posta: ${stajyer.Email}\nGiriş Kodu: ${geciciSifre}\n\nİlk girişinizde bu kodu değiştirmenizi öneririz.\n\nİyi çalışmalar,\nHAUS Centrifuge Technologies`;
    const mailSonucu = await mailGonder(stajyer.Email, mailKonu, mailIcerik);

    res.status(200).json({
      message: "Başvuru onaylandı, stajyer hesabı oluşturuldu.",
      email: stajyer.Email,
      geciciSifre: geciciSifre,
      mail: mailSonucu,
    });
  } catch (err) {
    await connection.rollback();
    console.error("Başvuru onaylama hatası:", err);

    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        error: "Bu e-posta adresine sahip bir kullanıcı zaten mevcut.",
      });
    }
    res.status(500).json({ error: "Başvuru onaylanırken bir hata oluştu." });
  } finally {
    connection.release();
  }
});

app.post("/api/basvuru-reddet", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }
  const { stajyerId } = req.body;

  if (!stajyerId) {
    return res.status(400).json({ error: "stajyerId zorunludur." });
  }

  try {
    const [stajyerRows] = await db.execute(
      "SELECT * FROM HAUS_Stajyerler WHERE StajyerID = ? AND Durum = 'Onay Bekliyor'",
      [stajyerId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({
        error: "Başvuru bulunamadı veya zaten değerlendirilmiş.",
      });
    }

    const stajyer = stajyerRows[0];

    await db.execute(
      "UPDATE HAUS_Stajyerler SET Durum = 'Reddedildi' WHERE StajyerID = ?",
      [stajyerId],
    );

    const mailKonu = "HAUS Staj Portalı - Başvuru Sonucu";
    const mailIcerik = `Merhaba ${stajyer.AdSoyad},\n\nBaşvurunuzu değerlendirdik. Ne yazık ki bu dönem için başvurunuzu olumlu sonuçlandıramadık.\n\nGösterdiğiniz ilgi için teşekkür eder, ileriki başvurularınızda başarılar dileriz.\n\nHAUS Centrifuge Technologies`;
    const mailSonucu = await mailGonder(stajyer.Email, mailKonu, mailIcerik);

    res.status(200).json({
      message: "Başvuru reddedildi.",
      mail: mailSonucu,
    });
  } catch (err) {
    console.error("Başvuru reddetme hatası:", err);
    res.status(500).json({ error: "Başvuru reddedilirken bir hata oluştu." });
  }
});

// ---------- Kimlik Doğrulama ----------

app.post("/api/login", girisLimiter, async (req, res) => {
  const { email, sifre } = req.body;

  if (!email || !sifre) {
    return res.status(400).json({ error: "E-posta ve şifre zorunludur." });
  }

  try {
    const [rows] = await db.execute(
      "SELECT * FROM HAUS_Kullanicilar WHERE Email = ? AND AktifMi = 1",
      [email],
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "E-posta veya şifre hatalı." });
    }

    const kullanici = rows[0];
    const sifreDogruMu = await bcrypt.compare(sifre, kullanici.Sifre);

    if (!sifreDogruMu) {
      return res.status(401).json({ error: "E-posta veya şifre hatalı." });
    }

    const token = jwt.sign(
      {
        kullaniciId: kullanici.KullaniciID,
        email: kullanici.Email,
        rol: kullanici.Rol,
      },
      process.env.JWT_SECRET,
      { expiresIn: "8h" },
    );

    await db.execute(
      "UPDATE HAUS_Kullanicilar SET SonGirisTarihi = NOW() WHERE KullaniciID = ?",
      [kullanici.KullaniciID],
    );

    let stajyerId = null;
    if (kullanici.Rol === "Stajyer") {
      const [stajyerRows] = await db.execute(
        "SELECT StajyerID FROM HAUS_Stajyerler WHERE KullaniciID = ?",
        [kullanici.KullaniciID],
      );
      if (stajyerRows.length > 0) {
        stajyerId = stajyerRows[0].StajyerID;
      }
    }

    let mentorId = null;
    if (kullanici.Rol === "Mentor") {
      const [mentorRows] = await db.execute(
        "SELECT MentorID FROM HAUS_Mentorler WHERE KullaniciID = ?",
        [kullanici.KullaniciID],
      );
      if (mentorRows.length > 0) {
        mentorId = mentorRows[0].MentorID;
      }
    }

    res.status(200).json({
      message: "Giriş başarılı.",
      token,
      rol: kullanici.Rol,
      email: kullanici.Email,
      stajyerId,
      mentorId,
    });
  } catch (err) {
    console.error("Giriş hatası:", err);
    res.status(500).json({ error: "Giriş sırasında bir hata oluştu." });
  }
});

app.post("/api/sifremi-unuttum", sifreSifirlaLimiter, async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: "E-posta zorunludur." });
  }

  try {
    const [rows] = await db.execute(
      "SELECT * FROM HAUS_Kullanicilar WHERE Email = ? AND AktifMi = 1",
      [email],
    );

    // Güvenlik notu: kullanıcı bulunamasa bile aynı genel mesajı döndürüyoruz,
    // böylece bir e-postanın sistemde kayıtlı olup olmadığı dışarıdan anlaşılamaz.
    if (rows.length === 0) {
      return res.status(200).json({
        message:
          "Eğer bu e-posta sistemde kayıtlıysa, sıfırlama bağlantısı gönderildi.",
      });
    }

    const kullanici = rows[0];
    const resetToken = crypto.randomBytes(32).toString("hex");
    const suresiDolacagiZaman = new Date(Date.now() + 15 * 60 * 1000); // 15 dakika

    await db.execute(
      "UPDATE HAUS_Kullanicilar SET ResetToken = ?, ResetTokenSuresi = ? WHERE KullaniciID = ?",
      [resetToken, suresiDolacagiZaman, kullanici.KullaniciID],
    );

    const sifirlamaLinki = `https://prolific-blessing-production-29ff.up.railway.app/sifre-sifirla?token=${resetToken}`;
    const mailKonu = "HAUS Staj Portalı - Şifre Sıfırlama";
    const mailIcerik = `Merhaba,\n\nŞifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın. Bu bağlantı 15 dakika geçerlidir.\n\n${sifirlamaLinki}\n\nBu talebi siz yapmadıysanız bu e-postayı görmezden gelebilirsiniz.\n\nHAUS Centrifuge Technologies`;

    await mailGonder(kullanici.Email, mailKonu, mailIcerik);

    res.status(200).json({
      message:
        "Eğer bu e-posta sistemde kayıtlıysa, sıfırlama bağlantısı gönderildi.",
    });
  } catch (err) {
    console.error("Şifremi unuttum hatası:", err);
    res.status(500).json({ error: "İşlem sırasında bir hata oluştu." });
  }
});

app.post("/api/sifre-sifirla", async (req, res) => {
  const { token, yeniSifre } = req.body;

  if (!token || !yeniSifre) {
    return res.status(400).json({ error: "token ve yeniSifre zorunludur." });
  }

  if (yeniSifre.length < 6) {
    return res.status(400).json({ error: "Şifre en az 6 karakter olmalıdır." });
  }

  try {
    const [rows] = await db.execute(
      "SELECT * FROM HAUS_Kullanicilar WHERE ResetToken = ? AND ResetTokenSuresi > NOW()",
      [token],
    );

    if (rows.length === 0) {
      return res
        .status(400)
        .json({ error: "Token geçersiz veya süresi dolmuş." });
    }

    const kullanici = rows[0];
    const hashSifre = await bcrypt.hash(yeniSifre, 10);

    await db.execute(
      "UPDATE HAUS_Kullanicilar SET Sifre = ?, ResetToken = NULL, ResetTokenSuresi = NULL WHERE KullaniciID = ?",
      [hashSifre, kullanici.KullaniciID],
    );

    res.status(200).json({ message: "Şifreniz başarıyla güncellendi." });
  } catch (err) {
    console.error("Şifre sıfırlama hatası:", err);
    res.status(500).json({ error: "Şifre sıfırlanırken bir hata oluştu." });
  }
});

app.post("/api/sifre-degistir", verifyToken, async (req, res) => {
  const { mevcutSifre, yeniSifre } = req.body;

  if (!mevcutSifre || !yeniSifre) {
    return res
      .status(400)
      .json({ error: "mevcutSifre ve yeniSifre zorunludur." });
  }

  if (yeniSifre.length < 6) {
    return res
      .status(400)
      .json({ error: "Yeni şifre en az 6 karakter olmalıdır." });
  }

  try {
    const [rows] = await db.execute(
      "SELECT * FROM HAUS_Kullanicilar WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Kullanıcı bulunamadı." });
    }

    const kullanici = rows[0];
    const mevcutSifreDogruMu = await bcrypt.compare(
      mevcutSifre,
      kullanici.Sifre,
    );

    if (!mevcutSifreDogruMu) {
      return res.status(401).json({ error: "Mevcut şifreniz hatalı." });
    }

    const hashSifre = await bcrypt.hash(yeniSifre, 10);

    await db.execute(
      "UPDATE HAUS_Kullanicilar SET Sifre = ? WHERE KullaniciID = ?",
      [hashSifre, req.user.kullaniciId],
    );

    res.status(200).json({ message: "Şifreniz başarıyla güncellendi." });
  } catch (err) {
    console.error("Şifre değiştirme hatası:", err);
    res.status(500).json({ error: "Şifre değiştirilirken bir hata oluştu." });
  }
});

// ---------- Günlük Rapor ----------

app.post("/api/gunluk-rapor", async (req, res) => {
  const { stajyerId, dunNeYapildi, bugunNeYapiyor, engelVarMi } = req.body;

  if (!stajyerId || !dunNeYapildi || !bugunNeYapiyor) {
    return res.status(400).json({
      error: "stajyerId, dunNeYapildi ve bugunNeYapiyor zorunludur.",
    });
  }

  try {
    await db.execute(
      `INSERT INTO HAUS_DailyRaporlar
        (StajyerID, Tarih, DunNeYapildi, BugunNeYapiyor, EngelVarMi)
       VALUES (?, CURDATE(), ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        DunNeYapildi = VALUES(DunNeYapildi),
        BugunNeYapiyor = VALUES(BugunNeYapiyor),
        EngelVarMi = VALUES(EngelVarMi),
        OnayDurumu = 'Onay Bekliyor',
        GonderimTarihi = CURRENT_TIMESTAMP`,
      [stajyerId, dunNeYapildi, bugunNeYapiyor, engelVarMi || null],
    );

    const [stajyerRows] = await db.execute(
      `SELECT s.AdSoyad AS StajyerAdi, s.Universite, s.Bolum, s.Departman,
              m.MentorID, m.AdSoyad AS MentorAdi, m.Email AS MentorEmail, m.KullaniciID AS MentorKullaniciID
       FROM HAUS_Stajyerler s
       LEFT JOIN HAUS_Mentorler m ON s.MentorID = m.MentorID
       WHERE s.StajyerID = ?`,
      [stajyerId],
    );

    let mailSonucu = {
      simulated: true,
      success: false,
      reason: "Mentor atanmamış",
    };

    if (stajyerRows.length > 0 && stajyerRows[0].MentorEmail) {
      const {
        StajyerAdi,
        MentorAdi,
        MentorEmail,
        MentorKullaniciID,
        MentorID,
      } = stajyerRows[0];
      const bugununTarihi = new Date().toLocaleDateString("tr-TR");

      const [sonRaporRows] = await db.execute(
        `SELECT RaporID FROM HAUS_DailyRaporlar WHERE StajyerID = ? AND Tarih = CURDATE()`,
        [stajyerId],
      );
      const raporId = sonRaporRows[0]?.RaporID;

      const onayToken = raporOnayTokenOlustur(raporId, MentorID);
      const onayLinki = `https://haus-staj-portali-production.up.railway.app/api/rapor-onayla-link/${onayToken}`;
      const revizeLinki = `https://prolific-blessing-production-29ff.up.railway.app/`;

      // Önizleme için HTML etiketlerini temizleyip kısaltıyoruz
      const onizlemeKisalt = (metin, uzunluk = 220) => {
        const duz = htmlKodlariniCoz((metin || "").replace(/<[^>]*>?/gm, " "))
          .replace(/\s+/g, " ")
          .trim();
        return duz.length > uzunluk ? duz.slice(0, uzunluk) + "…" : duz;
      };
      const dunOnizleme = onizlemeKisalt(dunNeYapildi);
      const bugunOnizleme = onizlemeKisalt(bugunNeYapiyor);

      const mailKonu = `${StajyerAdi} - Yeni Günlük Rapor (${bugununTarihi})`;
      const mailIcerik = `Merhaba ${MentorAdi},\n\n${StajyerAdi} adlı stajyeriniz ${bugununTarihi} tarihli günlük raporunu gönderdi.\n\nDün Ne Yaptı: ${dunOnizleme}\nBugün Ne Yapacak: ${bugunOnizleme}\n\nOnaylamak için: ${onayLinki}\nRevizyon istemek için: ${revizeLinki}\n\nHAUS Centrifuge Technologies`;

      const mailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #281717;">Yeni Günlük Rapor</h2>
          <p><b>${StajyerAdi}</b> adlı stajyeriniz <b>${bugununTarihi}</b> tarihli günlük raporunu gönderdi.</p>
          <div style="background:#f7f5f4; border-radius:8px; padding:14px; margin:16px 0;">
            <p style="margin:0 0 8px 0; font-size:13px;"><b>Dün Ne Yaptı:</b><br/>${dunOnizleme}</p>
            <p style="margin:0; font-size:13px;"><b>Bugün Ne Yapacak:</b><br/>${bugunOnizleme}</p>
          </div>
          <div style="margin: 24px 0; text-align: center;">
            <a href="${onayLinki}" style="background:#1e7e42; color:#fff; padding:12px 24px; border-radius:6px; text-decoration:none; font-weight:bold; margin-right:10px;">Onayla</a>
            <a href="${revizeLinki}" style="background:#b1002c; color:#fff; padding:12px 24px; border-radius:6px; text-decoration:none; font-weight:bold;">Revize Et</a>
          </div>
          <p style="color:#5f5e5e; font-size:12px;">"Revize Et" butonu sizi sisteme yönlendirir; revizyon notu girmek için giriş yapmanız gerekir.</p>
          <p style="color:#5f5e5e; font-size:12px;">HAUS Centrifuge Technologies</p>
        </div>
      `;

      // Onaylanmış raporların güncel defterini PDF olarak hazırlayıp mentöre eklentide gönderelim
      // Stajyerin kendi tasarımı varsa onu, yoksa varsayılan tasarımı kullanıyoruz
      let defterEkleri = [];
      try {
        const [onayliRaporlar] = await db.execute(
          `SELECT Tarih, DunNeYapildi, BugunNeYapiyor
           FROM HAUS_DailyRaporlar
           WHERE StajyerID = ? AND OnayDurumu = 'Onaylandı'
           ORDER BY Tarih ASC`,
          [stajyerId],
        );

        if (onayliRaporlar.length > 0) {
          const [ozelTasarimRows] = await db.execute(
            "SELECT TasarimHtml FROM HAUS_SablonTasarimlari WHERE StajyerID = ?",
            [stajyerId],
          );

          let pdfBuffer;

          if (ozelTasarimRows.length > 0 && ozelTasarimRows[0].TasarimHtml) {
            // Kendi tasarımı var, onu kullan
            pdfBuffer = await ozelTasarimPdfOlustur(
              ozelTasarimRows[0].TasarimHtml,
              {
                AdSoyad: StajyerAdi,
                Universite: stajyerRows[0].Universite,
                Bolum: stajyerRows[0].Bolum,
                Departman: stajyerRows[0].Departman,
              },
              onayliRaporlar,
            );
          } else {
            // Kendi tasarımı yok, varsayılanı kullan
            pdfBuffer = await stajDefteriPdfOlustur(
              { AdSoyad: StajyerAdi },
              onayliRaporlar,
            );
          }

          defterEkleri = [
            {
              filename: `${StajyerAdi.replace(/\s+/g, "_")}_Staj_Defteri.pdf`,
              content: pdfBuffer,
            },
          ];
        }
      } catch (pdfHatasi) {
        console.error(
          "Rapor maili için defter PDF'i oluşturma hatası:",
          pdfHatasi.message,
        );
      }

      mailSonucu = await mailGonder(
        MentorEmail,
        mailKonu,
        mailIcerik,
        defterEkleri,
        mailHtml,
      );

      await bildirimOlustur(
        MentorKullaniciID,
        `${StajyerAdi} adlı stajyeriniz yeni bir günlük rapor gönderdi.`,
      );
    }
    res.status(200).json({
      message: "Günlük rapor kaydedildi.",
      mentorBildirimi: mailSonucu,
    });
  } catch (err) {
    console.error("Günlük rapor kayıt hatası:", err);

    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({ error: "Geçersiz stajyerId." });
    }

    res.status(500).json({ error: "Rapor kaydedilirken bir hata oluştu." });
  }
});

// Belirli bir raporun tam içeriğini getir (düzenleme formunu doldurmak için)
app.get("/api/stajyer/rapor/:raporId", verifyToken, async (req, res) => {
  if (req.user.rol !== "Stajyer") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Stajyer yetkisi gereklidir." });
  }

  const { raporId } = req.params;

  try {
    const [stajyerRows] = await db.execute(
      "SELECT StajyerID FROM HAUS_Stajyerler WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
    }

    const [raporRows] = await db.execute(
      `SELECT RaporID, Tarih, DunNeYapildi, BugunNeYapiyor, EngelVarMi, OnayDurumu, RevizyonNotu
       FROM HAUS_DailyRaporlar
       WHERE RaporID = ? AND StajyerID = ?`,
      [raporId, stajyerRows[0].StajyerID],
    );

    if (raporRows.length === 0) {
      return res
        .status(404)
        .json({ error: "Rapor bulunamadı veya size ait değil." });
    }

    res.status(200).json(raporRows[0]);
  } catch (err) {
    console.error("Rapor detayı getirme hatası:", err);
    res.status(500).json({ error: "Rapor getirilirken bir hata oluştu." });
  }
});

// Revizyonu istenen belirli bir raporu düzenleyip tekrar gönder
app.put("/api/stajyer/rapor/:raporId", verifyToken, async (req, res) => {
  if (req.user.rol !== "Stajyer") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Stajyer yetkisi gereklidir." });
  }

  const { raporId } = req.params;
  const { dunNeYapildi, bugunNeYapiyor, engelVarMi } = req.body;

  if (!dunNeYapildi || !bugunNeYapiyor) {
    return res
      .status(400)
      .json({ error: "dunNeYapildi ve bugunNeYapiyor zorunludur." });
  }

  try {
    const [stajyerRows] = await db.execute(
      `SELECT s.StajyerID, s.AdSoyad, m.MentorID, m.AdSoyad AS MentorAdi, m.Email AS MentorEmail, m.KullaniciID AS MentorKullaniciID
       FROM HAUS_Stajyerler s
       LEFT JOIN HAUS_Mentorler m ON s.MentorID = m.MentorID
       WHERE s.KullaniciID = ?`,
      [req.user.kullaniciId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
    }

    const { StajyerID, AdSoyad, MentorAdi, MentorEmail, MentorKullaniciID } =
      stajyerRows[0];

    const [result] = await db.execute(
      `UPDATE HAUS_DailyRaporlar
       SET DunNeYapildi = ?, BugunNeYapiyor = ?, EngelVarMi = ?,
           OnayDurumu = 'Onay Bekliyor', RevizyonNotu = NULL
       WHERE RaporID = ? AND StajyerID = ? AND OnayDurumu = 'Revizyon İstendi'`,
      [dunNeYapildi, bugunNeYapiyor, engelVarMi || null, raporId, StajyerID],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        error:
          "Rapor bulunamadı, size ait değil ya da zaten yeniden gönderilmiş.",
      });
    }

    // Mentöre, güncellenen raporun tekrar gönderildiğini bildir
    // Mentöre, güncellenen raporun tekrar gönderildiğini bildir — orijinal rapor mailiyle aynı zenginlikte
    if (MentorEmail) {
      const bugununTarihi = new Date().toLocaleDateString("tr-TR");

      const onayToken = raporOnayTokenOlustur(raporId, MentorID);
      const onayLinki = `https://haus-staj-portali-production.up.railway.app/api/rapor-onayla-link/${onayToken}`;
      const revizeLinki = `https://prolific-blessing-production-29ff.up.railway.app/`;

      const onizlemeKisalt = (metin, uzunluk = 220) => {
        const duz = htmlKodlariniCoz((metin || "").replace(/<[^>]*>?/gm, " "))
          .replace(/\s+/g, " ")
          .trim();
        return duz.length > uzunluk ? duz.slice(0, uzunluk) + "…" : duz;
      };
      const dunOnizleme = onizlemeKisalt(dunNeYapildi);
      const bugunOnizleme = onizlemeKisalt(bugunNeYapiyor);

      // Onaylanmış raporların güncel defterini PDF olarak hazırla
      let defterEkleri = [];
      try {
        const [onayliRaporlar] = await db.execute(
          `SELECT Tarih, DunNeYapildi, BugunNeYapiyor
           FROM HAUS_DailyRaporlar
           WHERE StajyerID = ? AND OnayDurumu = 'Onaylandı'
           ORDER BY Tarih ASC`,
          [StajyerID],
        );

        if (onayliRaporlar.length > 0) {
          const [ozelTasarimRows] = await db.execute(
            "SELECT TasarimHtml FROM HAUS_SablonTasarimlari WHERE StajyerID = ?",
            [StajyerID],
          );

          const ozelTasarimGecerli =
            ozelTasarimRows.length > 0 &&
            ozelTasarimRows[0].TasarimHtml &&
            ozelTasarimRows[0].TasarimHtml.includes("[GÜN_BAŞLA]") &&
            ozelTasarimRows[0].TasarimHtml.includes("[GÜN_BİTİR]");

          let pdfBuffer;
          if (ozelTasarimGecerli) {
            const [stajyerDetayRows] = await db.execute(
              "SELECT Universite, Bolum, Departman FROM HAUS_Stajyerler WHERE StajyerID = ?",
              [StajyerID],
            );
            pdfBuffer = await ozelTasarimPdfOlustur(
              ozelTasarimRows[0].TasarimHtml,
              { AdSoyad, ...stajyerDetayRows[0] },
              onayliRaporlar,
            );
          } else {
            pdfBuffer = await stajDefteriPdfOlustur(
              { AdSoyad },
              onayliRaporlar,
            );
          }

          defterEkleri = [
            {
              filename: `${AdSoyad.replace(/\s+/g, "_")}_Staj_Defteri.pdf`,
              content: pdfBuffer,
            },
          ];
        }
      } catch (pdfHatasi) {
        console.error(
          "Revizyon maili için defter PDF'i oluşturma hatası:",
          pdfHatasi.message,
        );
      }

      const mailKonu = `${AdSoyad} - Düzenlenen Rapor Tekrar Gönderildi (${bugununTarihi})`;
      const mailIcerik = `Merhaba ${MentorAdi},\n\n${AdSoyad} adlı stajyeriniz, revizyon istediğiniz raporunu düzenleyip tekrar gönderdi.\n\nDün Ne Yaptı: ${dunOnizleme}\nBugün Ne Yapacak: ${bugunOnizleme}\n\nOnaylamak için: ${onayLinki}\nTekrar revizyon istemek için: ${revizeLinki}\n\nHAUS Centrifuge Technologies`;

      const mailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #281717;">Düzenlenen Rapor Tekrar Gönderildi</h2>
          <p><b>${AdSoyad}</b> adlı stajyeriniz, revizyon istediğiniz raporunu düzenleyip tekrar gönderdi.</p>
          <div style="background:#f7f5f4; border-radius:8px; padding:14px; margin:16px 0;">
            <p style="margin:0 0 8px 0; font-size:13px;"><b>Dün Ne Yaptı:</b><br/>${dunOnizleme}</p>
            <p style="margin:0; font-size:13px;"><b>Bugün Ne Yapacak:</b><br/>${bugunOnizleme}</p>
          </div>
          <div style="margin: 24px 0; text-align: center;">
            <a href="${onayLinki}" style="background:#1e7e42; color:#fff; padding:12px 24px; border-radius:6px; text-decoration:none; font-weight:bold; margin-right:10px;">Onayla</a>
            <a href="${revizeLinki}" style="background:#b1002c; color:#fff; padding:12px 24px; border-radius:6px; text-decoration:none; font-weight:bold;">Revize Et</a>
          </div>
          <p style="color:#5f5e5e; font-size:12px;">"Revize Et" butonu sizi sisteme yönlendirir; revizyon notu girmek için giriş yapmanız gerekir.</p>
          <p style="color:#5f5e5e; font-size:12px;">HAUS Centrifuge Technologies</p>
        </div>
      `;

      mailGonder(
        MentorEmail,
        mailKonu,
        mailIcerik,
        defterEkleri,
        mailHtml,
      ).catch((err) =>
        console.error("Revizyon sonrası mail hatası:", err.message),
      );

      await bildirimOlustur(
        MentorKullaniciID,
        `${AdSoyad} adlı stajyeriniz, revizyon istediğiniz raporu düzenleyip tekrar gönderdi.`,
      );
    }

    res.status(200).json({ message: "Rapor güncellenip tekrar gönderildi." });
  } catch (err) {
    console.error("Rapor güncelleme hatası:", err);
    res.status(500).json({ error: "Rapor güncellenirken bir hata oluştu." });
  }
});

// ---------- Stajyerler Arası Mesajlaşma ----------

app.get("/api/mesaj-kisiler", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT s.KullaniciID, s.AdSoyad, CONCAT(s.Departman, ' · Stajyer') AS Etiket
       FROM HAUS_Stajyerler s
       WHERE s.KullaniciID IS NOT NULL AND s.KullaniciID != ?

       UNION

       SELECT m.KullaniciID, m.AdSoyad, CONCAT(m.Departman, ' · Mentör') AS Etiket
       FROM HAUS_Mentorler m
       WHERE m.KullaniciID IS NOT NULL AND m.KullaniciID != ?

       UNION

       SELECT k.KullaniciID, 'İnsan Kaynakları' AS AdSoyad, 'İK' AS Etiket
       FROM HAUS_Kullanicilar k
       WHERE k.Rol = 'IK' AND k.KullaniciID != ?

       ORDER BY AdSoyad ASC`,
      [req.user.kullaniciId, req.user.kullaniciId, req.user.kullaniciId],
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("Mesajlaşma kişileri getirme hatası:", err);
    res.status(500).json({ error: "Kişiler getirilirken bir hata oluştu." });
  }
});

app.get("/api/mesajlar/:digerKullaniciId", verifyToken, async (req, res) => {
  const { digerKullaniciId } = req.params;

  try {
    const [rows] = await db.execute(
      `SELECT MesajID, GondericiKullaniciID, AliciKullaniciID, Mesaj, OlusturmaTarihi
       FROM HAUS_Mesajlar
       WHERE (GondericiKullaniciID = ? AND AliciKullaniciID = ?)
          OR (GondericiKullaniciID = ? AND AliciKullaniciID = ?)
       ORDER BY OlusturmaTarihi ASC`,
      [
        req.user.kullaniciId,
        digerKullaniciId,
        digerKullaniciId,
        req.user.kullaniciId,
      ],
    );

    await db.execute(
      `UPDATE HAUS_Mesajlar SET OkunduMu = 1 WHERE GondericiKullaniciID = ? AND AliciKullaniciID = ?`,
      [digerKullaniciId, req.user.kullaniciId],
    );

    res.status(200).json(rows);
  } catch (err) {
    console.error("Mesaj getirme hatası:", err);
    res.status(500).json({ error: "Mesajlar getirilirken bir hata oluştu." });
  }
});

app.post("/api/mesaj-gonder", verifyToken, async (req, res) => {
  const { aliciKullaniciId, mesaj } = req.body;

  if (!aliciKullaniciId || !mesaj || !mesaj.trim()) {
    return res
      .status(400)
      .json({ error: "aliciKullaniciId ve mesaj zorunludur." });
  }

  try {
    const [result] = await db.execute(
      `INSERT INTO HAUS_Mesajlar (GondericiKullaniciID, AliciKullaniciID, Mesaj) VALUES (?, ?, ?)`,
      [req.user.kullaniciId, aliciKullaniciId, mesaj.trim()],
    );

    const yeniMesaj = {
      MesajID: result.insertId,
      GondericiKullaniciID: req.user.kullaniciId,
      AliciKullaniciID: Number(aliciKullaniciId),
      Mesaj: mesaj.trim(),
      OlusturmaTarihi: new Date(),
    };

    io.to(`kullanici-${aliciKullaniciId}`).emit("yeni-mesaj", yeniMesaj);

    res.status(201).json(yeniMesaj);
  } catch (err) {
    console.error("Mesaj gönderme hatası:", err);
    res.status(500).json({ error: "Mesaj gönderilirken bir hata oluştu." });
  }
});

app.get("/api/mesaj-okunmamis-sayisi", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT COUNT(*) AS okunmamis FROM HAUS_Mesajlar WHERE AliciKullaniciID = ? AND OkunduMu = 0`,
      [req.user.kullaniciId],
    );
    res.status(200).json({ okunmamis: rows[0].okunmamis });
  } catch (err) {
    console.error("Okunmamış mesaj sayısı getirme hatası:", err);
    res.status(500).json({ error: "Sayı getirilirken bir hata oluştu." });
  }
});

// ---------- Görev Takibi ----------

app.post("/api/mentor/gorev-olustur", verifyToken, async (req, res) => {
  if (req.user.rol !== "Mentor") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Mentor yetkisi gereklidir." });
  }

  const { stajyerId, baslik, aciklama } = req.body;

  if (!stajyerId || !baslik || !baslik.trim()) {
    return res.status(400).json({ error: "stajyerId ve baslik zorunludur." });
  }

  try {
    const [mentorRows] = await db.execute(
      "SELECT MentorID FROM HAUS_Mentorler WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (mentorRows.length === 0) {
      return res.status(404).json({ error: "Mentör kaydı bulunamadı." });
    }

    const mentorId = mentorRows[0].MentorID;

    // Bu stajyer gerçekten bu mentöre mi bağlı, kontrol edelim (başka mentörün stajyerine görev atanamasın)
    const [stajyerKontrol] = await db.execute(
      "SELECT StajyerID FROM HAUS_Stajyerler WHERE StajyerID = ? AND MentorID = ?",
      [stajyerId, mentorId],
    );

    if (stajyerKontrol.length === 0) {
      return res.status(403).json({ error: "Bu stajyer size atanmamış." });
    }

    const [result] = await db.execute(
      "INSERT INTO HAUS_Gorevler (StajyerID, MentorID, Baslik, Aciklama) VALUES (?, ?, ?, ?)",
      [stajyerId, mentorId, baslik.trim(), aciklama || null],
    );

    await bildirimOlustur(
      (
        await db.execute(
          "SELECT KullaniciID FROM HAUS_Stajyerler WHERE StajyerID = ?",
          [stajyerId],
        )
      )[0][0]?.KullaniciID,
      `Yeni bir görev atandı: "${baslik.trim()}"`,
    );

    res
      .status(201)
      .json({ message: "Görev oluşturuldu.", gorevId: result.insertId });
  } catch (err) {
    console.error("Görev oluşturma hatası:", err);
    res.status(500).json({ error: "Görev oluşturulurken bir hata oluştu." });
  }
});

app.get("/api/mentor/gorevler/:stajyerId", verifyToken, async (req, res) => {
  if (req.user.rol !== "Mentor") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Mentor yetkisi gereklidir." });
  }

  const { stajyerId } = req.params;

  try {
    const [rows] = await db.execute(
      `SELECT GorevID, Baslik, Aciklama, Durum, TamamlandiMi, OlusturmaTarihi, TamamlanmaTarihi,
              TamamlamaNotu, TamamlamaDosyaYolu
       FROM HAUS_Gorevler
       WHERE StajyerID = ?
       ORDER BY OlusturmaTarihi DESC`,
      [stajyerId],
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("Görev listeleme hatası:", err);
    res.status(500).json({ error: "Görevler getirilirken bir hata oluştu." });
  }
});

app.get("/api/stajyer/gorevler", verifyToken, async (req, res) => {
  if (req.user.rol !== "Stajyer") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Stajyer yetkisi gereklidir." });
  }

  try {
    const [stajyerRows] = await db.execute(
      "SELECT StajyerID FROM HAUS_Stajyerler WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
    }

    const [rows] = await db.execute(
      `SELECT GorevID, Baslik, Aciklama, Durum, TamamlandiMi, OlusturmaTarihi, TamamlanmaTarihi
       FROM HAUS_Gorevler
       WHERE StajyerID = ?
       ORDER BY FIELD(Durum, 'Onay Bekliyor', 'Devam Ediyor', 'Tamamlandı'), OlusturmaTarihi DESC`,
      [stajyerRows[0].StajyerID],
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("Görev listeleme hatası:", err);
    res.status(500).json({ error: "Görevler getirilirken bir hata oluştu." });
  }
});

app.post(
  "/api/stajyer/gorev-tamamla",
  verifyToken,
  gorevUpload.single("dosya"),
  async (req, res) => {
    if (req.user.rol !== "Stajyer") {
      return res
        .status(403)
        .json({ error: "Bu işlem için Stajyer yetkisi gereklidir." });
    }

    const { gorevId, not } = req.body;

    if (!gorevId) {
      return res.status(400).json({ error: "gorevId zorunludur." });
    }

    try {
      const [stajyerRows] = await db.execute(
        "SELECT StajyerID FROM HAUS_Stajyerler WHERE KullaniciID = ?",
        [req.user.kullaniciId],
      );

      if (stajyerRows.length === 0) {
        return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
      }

      const dosyaYolu = req.file ? req.file.path : null;

      const [result] = await db.execute(
        `UPDATE HAUS_Gorevler
         SET Durum = 'Onay Bekliyor', TamamlamaNotu = ?, TamamlamaDosyaYolu = ?
         WHERE GorevID = ? AND StajyerID = ? AND Durum = 'Devam Ediyor'`,
        [not || null, dosyaYolu, gorevId, stajyerRows[0].StajyerID],
      );

      if (result.affectedRows === 0) {
        return res
          .status(404)
          .json({ error: "Görev bulunamadı veya zaten işlenmiş." });
      }

      res.status(200).json({
        message:
          "Görev tamamlandı olarak bildirildi, mentörünüzün onayını bekliyor.",
      });
    } catch (err) {
      console.error("Görev bildirme hatası:", err);
      res.status(500).json({ error: "Görev güncellenirken bir hata oluştu." });
    }
  },
);

app.post("/api/mentor/gorev-onayla", verifyToken, async (req, res) => {
  if (req.user.rol !== "Mentor") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Mentor yetkisi gereklidir." });
  }

  const { gorevId } = req.body;

  if (!gorevId) {
    return res.status(400).json({ error: "gorevId zorunludur." });
  }

  try {
    const [mentorRows] = await db.execute(
      "SELECT MentorID FROM HAUS_Mentorler WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (mentorRows.length === 0) {
      return res.status(404).json({ error: "Mentör kaydı bulunamadı." });
    }

    const [result] = await db.execute(
      `UPDATE HAUS_Gorevler
       SET Durum = 'Tamamlandı', TamamlandiMi = 1, TamamlanmaTarihi = NOW()
       WHERE GorevID = ? AND MentorID = ? AND Durum = 'Onay Bekliyor'`,
      [gorevId, mentorRows[0].MentorID],
    );

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ error: "Görev bulunamadı veya size ait değil." });
    }

    res.status(200).json({ message: "Görev onaylandı." });
  } catch (err) {
    console.error("Görev onaylama hatası:", err);
    res.status(500).json({ error: "Görev onaylanırken bir hata oluştu." });
  }
});

// ---------- Mentor Paneli ----------

app.get("/api/raporlar/bekleyen/:mentorId", verifyToken, async (req, res) => {
  if (req.user.rol !== "Mentor") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Mentor yetkisi gereklidir." });
  }

  const { mentorId } = req.params;

  const [mentorKontrol] = await db.execute(
    "SELECT MentorID FROM HAUS_Mentorler WHERE KullaniciID = ?",
    [req.user.kullaniciId],
  );

  if (
    mentorKontrol.length === 0 ||
    String(mentorKontrol[0].MentorID) !== String(mentorId)
  ) {
    return res
      .status(403)
      .json({ error: "Sadece kendi raporlarınızı görüntüleyebilirsiniz." });
  }

  try {
    const [rows] = await db.execute(
      `SELECT r.RaporID, r.StajyerID, r.Tarih, r.DunNeYapildi, r.BugunNeYapiyor,
              r.EngelVarMi, r.OnayDurumu, r.GonderimTarihi,
              s.AdSoyad, s.Bolum, s.Departman
       FROM HAUS_DailyRaporlar r
       JOIN HAUS_Stajyerler s ON r.StajyerID = s.StajyerID
       WHERE s.MentorID = ? AND r.OnayDurumu = 'Onay Bekliyor'
       ORDER BY r.GonderimTarihi DESC`,
      [mentorId],
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("Bekleyen raporlar getirme hatası:", err);
    res.status(500).json({ error: "Raporlar getirilirken bir hata oluştu." });
  }
});

// ---------- Mentor Profil ----------

app.get("/api/mentor/profil", verifyToken, async (req, res) => {
  if (req.user.rol !== "Mentor") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Mentor yetkisi gereklidir." });
  }

  try {
    const [mentorRows] = await db.execute(
      `SELECT MentorID, AdSoyad, Email, Telefon, Departman, ProfilFotografi
       FROM HAUS_Mentorler WHERE KullaniciID = ?`,
      [req.user.kullaniciId],
    );

    if (mentorRows.length === 0) {
      return res.status(404).json({ error: "Mentör kaydı bulunamadı." });
    }

    res.status(200).json(mentorRows[0]);
  } catch (err) {
    console.error("Mentor profil getirme hatası:", err);
    res
      .status(500)
      .json({ error: "Profil bilgileri getirilirken bir hata oluştu." });
  }
});

app.put("/api/mentor/profil", verifyToken, async (req, res) => {
  if (req.user.rol !== "Mentor") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Mentor yetkisi gereklidir." });
  }

  const { telefon } = req.body;

  if (!telefon) {
    return res.status(400).json({ error: "telefon zorunludur." });
  }

  try {
    const [result] = await db.execute(
      "UPDATE HAUS_Mentorler SET Telefon = ? WHERE KullaniciID = ?",
      [telefon, req.user.kullaniciId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Mentör kaydı bulunamadı." });
    }

    res.status(200).json({ message: "Profil bilgileriniz güncellendi." });
  } catch (err) {
    console.error("Mentor profil güncelleme hatası:", err);
    res.status(500).json({ error: "Profil güncellenirken bir hata oluştu." });
  }
});

app.post("/api/rapor-onayla", verifyToken, async (req, res) => {
  if (req.user.rol !== "Mentor") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Mentor yetkisi gereklidir." });
  }
  const { raporId, mentorId } = req.body;

  if (!raporId || !mentorId) {
    return res.status(400).json({ error: "raporId ve mentorId zorunludur." });
  }

  try {
    const [result] = await db.execute(
      `UPDATE HAUS_DailyRaporlar
       SET OnayDurumu = 'Onaylandı', OnayTarihi = NOW(), OnaylayanMentorID = ?
       WHERE RaporID = ? AND OnayDurumu = 'Onay Bekliyor'`,
      [mentorId, raporId],
    );

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ error: "Rapor bulunamadı veya zaten değerlendirilmiş." });
    }

    const [raporRows] = await db.execute(
      `SELECT s.AdSoyad AS StajyerAdi, s.Email AS StajyerEmail, s.KullaniciID AS StajyerKullaniciID, r.Tarih
       FROM HAUS_DailyRaporlar r
       JOIN HAUS_Stajyerler s ON r.StajyerID = s.StajyerID
       WHERE r.RaporID = ?`,
      [raporId],
    );

    let mailSonucu = {
      simulated: true,
      success: false,
      reason: "Stajyer bulunamadı",
    };

    if (raporRows.length > 0) {
      const { StajyerAdi, StajyerEmail, StajyerKullaniciID, Tarih } =
        raporRows[0];
      const raporTarihi = new Date(Tarih).toLocaleDateString("tr-TR");

      const mailKonu = `${raporTarihi} Tarihli Günlük Raporunuz Onaylandı`;
      const mailIcerik = `Merhaba ${StajyerAdi},\n\n${raporTarihi} tarihli günlük raporunuz mentorunuz tarafından onaylandı.\n\nStaj defterinize otomatik olarak işlenecektir.\n\nHAUS Centrifuge Technologies`;

      mailSonucu = await mailGonder(StajyerEmail, mailKonu, mailIcerik);

      await bildirimOlustur(
        StajyerKullaniciID,
        `${raporTarihi} tarihli günlük raporunuz onaylandı.`,
      );
    }

    res
      .status(200)
      .json({ message: "Rapor onaylandı.", stajyerBildirimi: mailSonucu });
  } catch (err) {
    console.error("Rapor onaylama hatası:", err);
    res.status(500).json({ error: "Rapor onaylanırken bir hata oluştu." });
  }
});

app.post("/api/rapor-revize-iste", verifyToken, async (req, res) => {
  if (req.user.rol !== "Mentor") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Mentor yetkisi gereklidir." });
  }
  const { raporId, mentorId, revizyonNotu } = req.body;

  if (!raporId || !mentorId || !revizyonNotu) {
    return res.status(400).json({
      error: "raporId, mentorId ve revizyonNotu zorunludur.",
    });
  }

  try {
    const [result] = await db.execute(
      `UPDATE HAUS_DailyRaporlar
       SET OnayDurumu = 'Revizyon İstendi', RevizyonNotu = ?, OnaylayanMentorID = ?
       WHERE RaporID = ? AND OnayDurumu = 'Onay Bekliyor'`,
      [revizyonNotu, mentorId, raporId],
    );

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ error: "Rapor bulunamadı veya zaten değerlendirilmiş." });
    }

    const [raporRows] = await db.execute(
      `SELECT s.AdSoyad AS StajyerAdi, s.Email AS StajyerEmail, s.KullaniciID AS StajyerKullaniciID, r.Tarih
       FROM HAUS_DailyRaporlar r
       JOIN HAUS_Stajyerler s ON r.StajyerID = s.StajyerID
       WHERE r.RaporID = ?`,
      [raporId],
    );

    let mailSonucu = {
      simulated: true,
      success: false,
      reason: "Stajyer bulunamadı",
    };

    if (raporRows.length > 0) {
      const { StajyerAdi, StajyerEmail, StajyerKullaniciID, Tarih } =
        raporRows[0];
      const raporTarihi = new Date(Tarih).toLocaleDateString("tr-TR");

      const mailKonu = `${raporTarihi} Tarihli Raporunuz İçin Revizyon Talebi`;
      const mailIcerik = `Merhaba ${StajyerAdi},\n\n${raporTarihi} tarihli günlük raporunuz için mentorunuz revizyon talep etti.\n\nMentor Notu:\n${revizyonNotu}\n\nLütfen raporunuzu güncelleyerek tekrar gönderin.\n\nHAUS Centrifuge Technologies`;

      mailSonucu = await mailGonder(StajyerEmail, mailKonu, mailIcerik);

      await bildirimOlustur(
        StajyerKullaniciID,
        `${raporTarihi} tarihli raporunuz için mentörünüz revizyon talep etti.`,
      );
    }

    res.status(200).json({
      message: "Revizyon talebi gönderildi.",
      stajyerBildirimi: mailSonucu,
    });
  } catch (err) {
    console.error("Revize isteme hatası:", err);
    res
      .status(500)
      .json({ error: "Revizyon isteği gönderilirken bir hata oluştu." });
  }
});

// ---------- Staj Defteri Birleşik Liste ----------

app.get("/api/staj-defteri/:stajyerId/birlesik", async (req, res) => {
  const { stajyerId } = req.params;

  try {
    const [stajyerRows] = await db.execute(
      `SELECT AdSoyad, Universite, Bolum, Departman, BaslangicTarihi
       FROM HAUS_Stajyerler WHERE StajyerID = ?`,
      [stajyerId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer bulunamadı." });
    }

    const [raporRows] = await db.execute(
      `SELECT RaporID, Tarih, DunNeYapildi, BugunNeYapiyor, EngelVarMi, OnayTarihi
   FROM HAUS_DailyRaporlar
   WHERE StajyerID = ? AND OnayDurumu = 'Onaylandı'
   ORDER BY Tarih ASC`,
      [stajyerId],
    );

    res.status(200).json({
      stajyer: stajyerRows[0],
      toplamRaporSayisi: raporRows.length,
      raporlar: raporRows,
    });
  } catch (err) {
    console.error("Staj defteri birleştirme hatası:", err);
    res
      .status(500)
      .json({ error: "Staj defteri hazırlanırken bir hata oluştu." });
  }
});

// ---------- RESMİ STAJ DEFTERİ EXPORT ENDPOINT'İ (DOCX ENGINE) ----------
app.get("/api/staj-defteri/:stajyerId/export", async (req, res) => {
  const { stajyerId } = req.params;

  try {
    const [stajyerRows] = await db.execute(
      `SELECT AdSoyad, Universite, Bolum, Departman, BaslangicTarihi
       FROM HAUS_Stajyerler WHERE StajyerID = ?`,
      [stajyerId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer bulunamadı." });
    }

    const stajyer = stajyerRows[0];

    const [raporRows] = await db.execute(
      `SELECT Tarih, DunNeYapildi, BugunNeYapiyor
   FROM HAUS_DailyRaporlar
   WHERE StajyerID = ? AND OnayDurumu = 'Onaylandı'
   ORDER BY Tarih ASC`,
      [stajyerId],
    );

    if (raporRows.length === 0) {
      return res.status(400).json({
        error: "Bu stajyere ait herhangi bir rapor bulunamadı.",
      });
    }

    const adSoyad = stajyer.AdSoyad || "Stajyer";
    const docChildren = [];

    for (let index = 0; index < raporRows.length; index++) {
      const r = raporRows[index];
      const sayfaNo = index + 1;
      const tarihFormatli = new Date(r.Tarih).toLocaleDateString("tr-TR");

      // Yapılan İş Başlığı
      let yapilanIsBasligi = "Günlük Staj Çalışmaları";
      if (r.BugunNeYapiyor) {
        yapilanIsBasligi = htmlKodlariniCoz(
          r.BugunNeYapiyor.replace(/<[^>]*>?/gm, ""),
        ).trim();
      }

      let rawHtml = htmlKodlariniCoz(
        r.DunNeYapildi || "Günlük çalışma detayları kaydedilmiştir.",
      );

      // --- 1. GÖRSELLERİ AYIKLAMA (data:image / img tags) ---
      const imageMatches = [...rawHtml.matchAll(/<img[^>]+src="([^">]+)"/g)];
      const imageUrls = imageMatches.map((m) => m[1]);

      // --- 2. KOD BLOKLARINI AYIKLAMA (<pre> veya <code> etiketleri) ---
      const codeMatches = [
        ...rawHtml.matchAll(/<(pre|code)[^>]*>([\s\S]*?)<\/\1>/gi),
      ];
      const kodBloklari = codeMatches.map((m) =>
        m[2].replace(/<[^>]*>?/gm, "").trim(),
      );

      // --- 3. AÇIKLAMA PARAGRAFLARINI AYIKLAMA (Kod ve Görseller Süzülüyor) ---
      let temizMetinHtml = rawHtml
        .replace(/<img[^>]*>/gi, "") // Resimleri çıkar
        .replace(/<(pre|code)[^>]*>[\s\S]*?<\/\1>/gi, ""); // Kod bloklarını çıkar

      let temizParagraflar = temizMetinHtml
        .replace(/<\/p>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]*>?/gm, "")
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      if (temizParagraflar.length === 0) {
        temizParagraflar = ["Günlük çalışma detayları kaydedilmiştir."];
      }

      // --- A) ÜST HEADER TABLOSU (GÖRSELDEKİ BİREBİR KUTU) ---
      const headerTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 65, type: WidthType.PERCENTAGE },
                margins: { top: 100, bottom: 100, left: 150, right: 150 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: "Yapılan İş: ", bold: true }),
                      new TextRun({ text: yapilanIsBasligi }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 35, type: WidthType.PERCENTAGE },
                margins: { top: 100, bottom: 100, left: 150, right: 150 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: "Sayfa No: ", bold: true }),
                      new TextRun({ text: `${sayfaNo}` }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({ text: "Tarih: ", bold: true }),
                      new TextRun({ text: tarihFormatli }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      });

      docChildren.push(headerTable);
      docChildren.push(new Paragraph({ text: "" })); // Boşluk

      // --- B) ORTA AÇIKLAMA METİNLERİ (Sadece Paragraflar) ---
      temizParagraflar.forEach((paragraf) => {
        docChildren.push(
          new Paragraph({
            children: [new TextRun({ text: paragraf, size: 22 })], // 11pt
            spacing: { after: 120, line: 360 }, // 1.5 Satır Aralığı
          }),
        );
      });

      docChildren.push(new Paragraph({ text: "" }));

      // --- C) EN ALTTTAKİ EKRAN GÖRÜNTÜLERİ VEYA KOD GÖRSEL KUTULARI ---

      // C.1: Varsa Yüklenen Resim/Ekran Görüntüleri
      for (const src of imageUrls) {
        try {
          if (src.startsWith("data:image")) {
            const base64Data = src.split(",")[1];
            const imageBuffer = Buffer.from(base64Data, "base64");

            docChildren.push(
              new Paragraph({
                children: [
                  new ImageRun({
                    data: imageBuffer,
                    transformation: { width: 480, height: 230 },
                  }),
                ],
                spacing: { before: 100, after: 100 },
              }),
            );
          }
        } catch (imgErr) {
          console.error("Görsel aktarma hatası:", imgErr);
        }
      }

      // C.2: TinyMCE'den Gelen Kod Blokları (Çerçeveli & Kod Editörü Görünümlü Kutuda)
      kodBloklari.forEach((kodIcerigi) => {
        const codeTable = new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  shading: { fill: "F4F4F4" }, // Kod Editörü Gri Arka Planı
                  borders: {
                    top: {
                      style: BorderStyle.SINGLE,
                      size: 4,
                      color: "CCCCCC",
                    },
                    bottom: {
                      style: BorderStyle.SINGLE,
                      size: 4,
                      color: "CCCCCC",
                    },
                    left: {
                      style: BorderStyle.SINGLE,
                      size: 12,
                      color: "9B1B22",
                    }, // Sol Kırmızı Çizgi
                    right: {
                      style: BorderStyle.SINGLE,
                      size: 4,
                      color: "CCCCCC",
                    },
                  },
                  margins: { top: 150, bottom: 150, left: 200, right: 200 },
                  children: kodIcerigi.split("\n").map(
                    (satir) =>
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: satir,
                            font: "Courier New", // Monospaced Kod Yazı Tipi
                            size: 19, // ~9.5pt
                            color: "222222",
                          }),
                        ],
                        spacing: { line: 240, after: 40 },
                      }),
                  ),
                }),
              ],
            }),
          ],
        });

        docChildren.push(codeTable);
        docChildren.push(new Paragraph({ text: "" }));
      });

      docChildren.push(new Paragraph({ text: "" })); // Boşluk

      // --- D) ALT FOOTER TABLOSU (GÖRSELDEKİ BİREBİR İMZA KUTUSU) ---
      const footerTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                margins: { top: 150, bottom: 400, left: 150, right: 150 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: "Öğrencinin İmzası:", bold: true }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                margins: { top: 150, bottom: 400, left: 150, right: 150 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Kurum Yetkilisinin İmzası:",
                        bold: true,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      });

      docChildren.push(footerTable);

      // Sonraki güne geçerken sayfa kırma
      if (index < raporRows.length - 1) {
        docChildren.push(new Paragraph({ children: [new PageBreak()] }));
      }
    }

    // DOCX DOKÜMANINI OLUŞTURMA
    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
            },
          },
          children: docChildren,
        },
      ],
    });

    const docxBuffer = await Packer.toBuffer(doc);
    const dosyaAdi = `${adSoyad.replace(/\s+/g, "_")}_Staj_Defteri.docx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    res.setHeader("Content-Disposition", `attachment; filename="${dosyaAdi}"`);
    return res.send(docxBuffer);
  } catch (err) {
    console.error("❌ STAJ DEFTERİ EXPORT HATASI:", err);
    return res.status(500).json({
      error: "Staj defteri oluşturulurken bir hata oluştu.",
      detay: err.message,
    });
  }
});

// ---------- Topluluk (Community) ----------

// 1. Tüm gönderileri, beğeni sayılarını ve yorumlarını getir (En yeni önce)
app.get("/api/community/gonderiler", verifyToken, async (req, res) => {
  const sayfa = parseInt(req.query.sayfa) || 1;
  const sayfaBasi = 10;
  const offset = (sayfa - 1) * sayfaBasi;

  try {
    const [toplamRows] = await db.execute(
      `SELECT COUNT(*) AS toplam FROM HAUS_CommunityGonderileri`,
    );
    const toplamGonderi = toplamRows[0].toplam;

    const [rows] = await db.execute(
      `SELECT g.GonderiID, g.StajyerID, g.Baslik, g.Icerik, g.Kategori, g.BegeniSayisi, g.OlusturmaTarihi,
              g.YazarKullaniciID, g.YazarRol,
              g.YazarAdSoyad AS AdSoyad, g.YazarDepartman AS Departman
       FROM HAUS_CommunityGonderileri g
       ORDER BY g.OlusturmaTarihi DESC
       LIMIT ${sayfaBasi} OFFSET ${offset}`,
    );
    for (let gonderi of rows) {
      const [yorumlar] = await db.execute(
        `SELECT y.YorumID, y.YorumMetni, y.OlusturmaTarihi,
                y.YazarAdSoyad AS AdSoyad, y.YazarDepartman AS Departman
         FROM HAUS_CommunityYorumlar y
         WHERE y.GonderiID = ?
         ORDER BY y.OlusturmaTarihi ASC`,
        [gonderi.GonderiID],
      );
      gonderi.yorumlar = yorumlar;
    }
    const [enCokBegenilen] = await db.execute(
      `SELECT Baslik, BegeniSayisi FROM HAUS_CommunityGonderileri
       ORDER BY BegeniSayisi DESC LIMIT 1`,
    );

    const [populerKategori] = await db.execute(
      `SELECT Kategori, COUNT(*) AS adet FROM HAUS_CommunityGonderileri
       GROUP BY Kategori ORDER BY adet DESC LIMIT 1`,
    );

    res.status(200).json({
      gonderiler: rows,
      sayfa,
      toplamSayfa: Math.ceil(toplamGonderi / sayfaBasi),
      toplamGonderi,
      gundem: {
        enCokBegenilen: enCokBegenilen[0] || null,
        populerKategori: populerKategori[0] || null,
      },
    });
  } catch (err) {
    console.error("Topluluk gönderileri getirme hatası:", err);
    res.status(500).json({ error: "Gönderiler getirilirken bir hata oluştu." });
  }
});

// 2. Yeni gönderi oluştur
app.post(
  "/api/community/gonderi-olustur",
  verifyToken,
  topluluGorselUpload.single("gorsel"),
  async (req, res) => {
    const { baslik, icerik, kategori } = req.body;

    if (!baslik || !icerik) {
      return res.status(400).json({
        error: "baslik ve icerik zorunludur.",
      });
    }

    try {
      // Yazarın kim olduğunu, rolüne göre doğru tablodan bul
      let stajyerId = null;
      let yazarAdSoyad = "";
      let yazarDepartman = "";

      if (req.user.rol === "Stajyer") {
        const [rows] = await db.execute(
          "SELECT StajyerID, AdSoyad, Departman FROM HAUS_Stajyerler WHERE KullaniciID = ?",
          [req.user.kullaniciId],
        );
        if (rows.length > 0) {
          stajyerId = rows[0].StajyerID;
          yazarAdSoyad = rows[0].AdSoyad;
          yazarDepartman = rows[0].Departman;
        }
      } else if (req.user.rol === "Mentor") {
        const [rows] = await db.execute(
          "SELECT AdSoyad, Departman FROM HAUS_Mentorler WHERE KullaniciID = ?",
          [req.user.kullaniciId],
        );
        if (rows.length > 0) {
          yazarAdSoyad = rows[0].AdSoyad;
          yazarDepartman = rows[0].Departman;
        }
      } else if (req.user.rol === "IK") {
        yazarAdSoyad = "İnsan Kaynakları";
        yazarDepartman = "İK";
      }

      let nihaiIcerik = icerik;
      if (req.file) {
        const gorselYolu = req.file.path.replace(/\\/g, "/");
        nihaiIcerik += `\n<img src="${BACKEND_URL}/${gorselYolu}" alt="Paylaşım Görseli" />`;
      }

      const [result] = await db.execute(
        `INSERT INTO HAUS_CommunityGonderileri
          (StajyerID, Baslik, Icerik, Kategori, YazarKullaniciID, YazarRol, YazarAdSoyad, YazarDepartman)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          stajyerId,
          baslik,
          nihaiIcerik,
          kategori || "Genel",
          req.user.kullaniciId,
          req.user.rol,
          yazarAdSoyad,
          yazarDepartman,
        ],
      );

      res.status(201).json({
        message: "Gönderi paylaşıldı.",
        gonderiId: result.insertId,
      });
    } catch (err) {
      console.error("Gönderi oluşturma hatası:", err);
      res.status(500).json({ error: "Gönderi paylaşılırken bir hata oluştu." });
    }
  },
);

// 3. Gönderiye Beğeni Ekle
app.post("/api/community/gonderi-begen", verifyToken, async (req, res) => {
  const { gonderiId } = req.body;

  if (!gonderiId) {
    return res.status(400).json({ error: "gonderiId zorunludur." });
  }

  try {
    await db.execute(
      `UPDATE HAUS_CommunityGonderileri 
       SET BegeniSayisi = BegeniSayisi + 1 
       WHERE GonderiID = ?`,
      [gonderiId],
    );
    res.status(200).json({ message: "Beğeni eklendi." });
  } catch (err) {
    console.error("Beğeni ekleme hatası:", err);
    res.status(500).json({ error: "Beğeni eklenirken bir hata oluştu." });
  }
});

// 4. Gönderiye Yorum Yap
app.post("/api/community/yorum-yap", verifyToken, async (req, res) => {
  const { gonderiId, yorumMetni } = req.body;

  if (!gonderiId || !yorumMetni || !yorumMetni.trim()) {
    return res
      .status(400)
      .json({ error: "gonderiId ve yorumMetni zorunludur." });
  }

  try {
    let stajyerId = null;
    let yazarAdSoyad = "";
    let yazarDepartman = "";

    if (req.user.rol === "Stajyer") {
      const [rows] = await db.execute(
        "SELECT StajyerID, AdSoyad, Departman FROM HAUS_Stajyerler WHERE KullaniciID = ?",
        [req.user.kullaniciId],
      );
      if (rows.length > 0) {
        stajyerId = rows[0].StajyerID;
        yazarAdSoyad = rows[0].AdSoyad;
        yazarDepartman = rows[0].Departman;
      }
    } else if (req.user.rol === "Mentor") {
      const [rows] = await db.execute(
        "SELECT AdSoyad, Departman FROM HAUS_Mentorler WHERE KullaniciID = ?",
        [req.user.kullaniciId],
      );
      if (rows.length > 0) {
        yazarAdSoyad = rows[0].AdSoyad;
        yazarDepartman = rows[0].Departman;
      }
    } else if (req.user.rol === "IK") {
      yazarAdSoyad = "İnsan Kaynakları";
      yazarDepartman = "İK";
    }

    await db.execute(
      `INSERT INTO HAUS_CommunityYorumlar
        (GonderiID, StajyerID, YorumMetni, YazarKullaniciID, YazarRol, YazarAdSoyad, YazarDepartman)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        gonderiId,
        stajyerId,
        yorumMetni.trim(),
        req.user.kullaniciId,
        req.user.rol,
        yazarAdSoyad,
        yazarDepartman,
      ],
    );
    res.status(201).json({ message: "Yorum başarıyla eklendi." });
  } catch (err) {
    console.error("Yorum ekleme hatası:", err);
    res.status(500).json({ error: "Yorum eklenirken bir hata oluştu." });
  }
});

app.delete(
  "/api/community/gonderi/:gonderiId",
  verifyToken,
  async (req, res) => {
    const { gonderiId } = req.params;

    try {
      const [result] = await db.execute(
        "DELETE FROM HAUS_CommunityGonderileri WHERE GonderiID = ? AND YazarKullaniciID = ?",
        [gonderiId, req.user.kullaniciId],
      );

      if (result.affectedRows === 0) {
        return res
          .status(404)
          .json({ error: "Gönderi bulunamadı veya size ait değil." });
      }

      res.status(200).json({ message: "Gönderi silindi." });
    } catch (err) {
      console.error("Gönderi silme hatası:", err);
      res.status(500).json({ error: "Gönderi silinirken bir hata oluştu." });
    }
  },
);

// ---------- İK - Mentor Atama ----------

app.get("/api/ik/stajyerler", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  try {
    const [rows] = await db.execute(
      `SELECT s.StajyerID, s.KullaniciID, s.AdSoyad, s.Departman, s.Durum, s.MentorID,
              m.AdSoyad AS MentorAdi
       FROM HAUS_Stajyerler s
       LEFT JOIN HAUS_Mentorler m ON s.MentorID = m.MentorID
       WHERE s.Durum IN ('Aktif', 'Pasif')
       ORDER BY s.AdSoyad ASC`,
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("Stajyer listeleme hatası:", err);
    res.status(500).json({ error: "Stajyerler getirilirken bir hata oluştu." });
  }
});

app.get("/api/ik/mentorler", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  try {
    const [rows] = await db.execute(
      `SELECT MentorID, AdSoyad, Departman FROM HAUS_Mentorler ORDER BY AdSoyad ASC`,
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("Mentor listeleme hatası:", err);
    res.status(500).json({ error: "Mentörler getirilirken bir hata oluştu." });
  }
});

app.post("/api/ik/mentor-ata", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  const { stajyerId, mentorId } = req.body;

  if (!stajyerId || !mentorId) {
    return res.status(400).json({ error: "stajyerId ve mentorId zorunludur." });
  }

  try {
    const [result] = await db.execute(
      "UPDATE HAUS_Stajyerler SET MentorID = ? WHERE StajyerID = ?",
      [mentorId, stajyerId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Stajyer bulunamadı." });
    }

    // Stajyer ve mentörün bilgilerini çekip bilgilendirme yapalım
    const [detayRows] = await db.execute(
      `SELECT s.AdSoyad AS StajyerAdi, s.Departman, s.Bolum, s.Universite,
              m.AdSoyad AS MentorAdi, m.Email AS MentorEmail, m.KullaniciID AS MentorKullaniciID
       FROM HAUS_Stajyerler s
       JOIN HAUS_Mentorler m ON m.MentorID = ?
       WHERE s.StajyerID = ?`,
      [mentorId, stajyerId],
    );

    if (detayRows.length > 0) {
      const {
        StajyerAdi,
        Departman,
        Bolum,
        Universite,
        MentorAdi,
        MentorEmail,
        MentorKullaniciID,
      } = detayRows[0];

      // Mentöre e-posta (beklemeden, arka planda)
      mailGonder(
        MentorEmail,
        "HAUS Staj Portalı - Size Yeni Bir Stajyer Atandı",
        `Merhaba ${MentorAdi},\n\n${StajyerAdi} adlı stajyerin mentörü olarak atandınız.\n\nDepartman: ${Departman}\nÜniversite: ${Universite}\nBölüm: ${Bolum}\n\nStajyerin günlük raporlarını Mentor Panelinizden takip edebilirsiniz.\n\nHAUS Centrifuge Technologies`,
      ).catch((err) =>
        console.error("Mentor atama maili hatası (arka plan):", err.message),
      );

      // Mentöre uygulama içi bildirim
      await bildirimOlustur(
        MentorKullaniciID,
        `${StajyerAdi} adlı stajyerin mentörü olarak atandınız.`,
      );
    }

    res.status(200).json({ message: "Mentor ataması yapıldı." });
  } catch (err) {
    console.error("Mentor atama hatası:", err);
    res.status(500).json({ error: "Mentor atanırken bir hata oluştu." });
  }
});

// ---------- Bildirimler ----------

app.get("/api/bildirimler", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT BildirimID, Mesaj, OkunduMu, OlusturmaTarihi
       FROM HAUS_Bildirimler
       WHERE KullaniciID = ?
       ORDER BY OlusturmaTarihi DESC
       LIMIT 20`,
      [req.user.kullaniciId],
    );

    const [sayimRows] = await db.execute(
      `SELECT COUNT(*) AS okunmamis FROM HAUS_Bildirimler WHERE KullaniciID = ? AND OkunduMu = 0`,
      [req.user.kullaniciId],
    );

    res.status(200).json({
      bildirimler: rows,
      okunmamisSayisi: sayimRows[0].okunmamis,
    });
  } catch (err) {
    console.error("Bildirim getirme hatası:", err);
    res
      .status(500)
      .json({ error: "Bildirimler getirilirken bir hata oluştu." });
  }
});

app.post("/api/bildirimler/:id/okundu", verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    await db.execute(
      `UPDATE HAUS_Bildirimler SET OkunduMu = 1 WHERE BildirimID = ? AND KullaniciID = ?`,
      [id, req.user.kullaniciId],
    );
    res.status(200).json({ message: "Bildirim okundu olarak işaretlendi." });
  } catch (err) {
    console.error("Bildirim güncelleme hatası:", err);
    res.status(500).json({ error: "Bildirim güncellenirken bir hata oluştu." });
  }
});

app.post(
  "/api/bildirimler/tumunu-okundu-yap",
  verifyToken,
  async (req, res) => {
    try {
      await db.execute(
        `UPDATE HAUS_Bildirimler SET OkunduMu = 1 WHERE KullaniciID = ? AND OkunduMu = 0`,
        [req.user.kullaniciId],
      );
      res
        .status(200)
        .json({ message: "Tüm bildirimler okundu olarak işaretlendi." });
    } catch (err) {
      console.error("Toplu bildirim güncelleme hatası:", err);
      res
        .status(500)
        .json({ error: "Bildirimler güncellenirken bir hata oluştu." });
    }
  },
);

// ---------- Mentor Dashboard ----------

app.get("/api/mentor/istatistikler", verifyToken, async (req, res) => {
  if (req.user.rol !== "Mentor") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Mentor yetkisi gereklidir." });
  }

  try {
    const [mentorRows] = await db.execute(
      "SELECT MentorID FROM HAUS_Mentorler WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (mentorRows.length === 0) {
      return res.status(404).json({ error: "Mentör kaydı bulunamadı." });
    }

    const mentorId = mentorRows[0].MentorID;

    // 1. Stajyer sayıları
    const [stajyerDurumRows] = await db.execute(
      `SELECT Durum, COUNT(*) AS adet FROM HAUS_Stajyerler WHERE MentorID = ? GROUP BY Durum`,
      [mentorId],
    );

    const stajyerSayilari = { toplam: 0, aktif: 0, pasif: 0 };
    stajyerDurumRows.forEach((row) => {
      stajyerSayilari.toplam += row.adet;
      if (row.Durum === "Aktif") stajyerSayilari.aktif = row.adet;
      else if (row.Durum === "Pasif") stajyerSayilari.pasif = row.adet;
    });

    // 2. Rapor istatistikleri (bu mentöre bağlı stajyerlerin raporları)
    const [raporDurumRows] = await db.execute(
      `SELECT r.OnayDurumu, COUNT(*) AS adet
       FROM HAUS_DailyRaporlar r
       JOIN HAUS_Stajyerler s ON r.StajyerID = s.StajyerID
       WHERE s.MentorID = ?
       GROUP BY r.OnayDurumu`,
      [mentorId],
    );

    const raporSayilari = {
      toplam: 0,
      onaylanan: 0,
      bekleyen: 0,
      revizyonIstenen: 0,
    };
    raporDurumRows.forEach((row) => {
      raporSayilari.toplam += row.adet;
      if (row.OnayDurumu === "Onaylandı") raporSayilari.onaylanan = row.adet;
      else if (row.OnayDurumu === "Onay Bekliyor")
        raporSayilari.bekleyen = row.adet;
      else if (row.OnayDurumu === "Revizyon İstendi")
        raporSayilari.revizyonIstenen = row.adet;
    });

    // 3. Ortalama onay süresi (bu mentörün onayladığı raporlar için)
    const [ortalamaSureRows] = await db.execute(
      `SELECT AVG(TIMESTAMPDIFF(HOUR, GonderimTarihi, OnayTarihi)) AS ortalamaSaat
       FROM HAUS_DailyRaporlar
       WHERE OnaylayanMentorID = ? AND OnayDurumu = 'Onaylandı' AND OnayTarihi IS NOT NULL`,
      [mentorId],
    );

    const ortalamaOnaySuresiSaat = ortalamaSureRows[0].ortalamaSaat
      ? Math.round(ortalamaSureRows[0].ortalamaSaat * 10) / 10
      : null;

    // 4. Stajyer listesi + son rapor durumu
    const [stajyerListesi] = await db.execute(
      `SELECT s.StajyerID, s.AdSoyad, s.Departman, s.Durum,
              (SELECT r.OnayDurumu FROM HAUS_DailyRaporlar r
               WHERE r.StajyerID = s.StajyerID ORDER BY r.Tarih DESC LIMIT 1) AS SonRaporDurumu,
              (SELECT COUNT(*) FROM HAUS_Gorevler g
               WHERE g.StajyerID = s.StajyerID) AS ToplamGorev,
              (SELECT COUNT(*) FROM HAUS_Gorevler g
               WHERE g.StajyerID = s.StajyerID AND g.TamamlandiMi = 1) AS TamamlananGorev
       FROM HAUS_Stajyerler s
       WHERE s.MentorID = ?
       ORDER BY s.AdSoyad ASC`,
      [mentorId],
    );

    res.status(200).json({
      stajyerSayilari,
      raporSayilari,
      ortalamaOnaySuresiSaat,
      stajyerListesi,
    });
  } catch (err) {
    console.error("Mentor istatistik getirme hatası:", err);
    res
      .status(500)
      .json({ error: "İstatistikler getirilirken bir hata oluştu." });
  }
});

// ---------- İK - Excel Rapor Dışa Aktarma ----------

app.get("/api/ik/excel-rapor", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  try {
    const [stajyerRows] = await db.execute(
      `SELECT s.StajyerID, s.AdSoyad, s.Universite, s.Bolum, s.Departman, s.Durum,
              m.AdSoyad AS MentorAdi,
              (SELECT COUNT(*) FROM HAUS_DailyRaporlar r WHERE r.StajyerID = s.StajyerID) AS ToplamRapor,
              (SELECT COUNT(*) FROM HAUS_DailyRaporlar r WHERE r.StajyerID = s.StajyerID AND r.OnayDurumu = 'Onaylandı') AS OnaylananRapor,
              (SELECT COUNT(*) FROM HAUS_DailyRaporlar r WHERE r.StajyerID = s.StajyerID AND r.OnayDurumu = 'Onay Bekliyor') AS BekleyenRapor,
              (SELECT COUNT(*) FROM HAUS_DailyRaporlar r WHERE r.StajyerID = s.StajyerID AND r.OnayDurumu = 'Revizyon İstendi') AS RevizyonIstenenRapor
       FROM HAUS_Stajyerler s
       LEFT JOIN HAUS_Mentorler m ON s.MentorID = m.MentorID
       WHERE s.Durum IN ('Aktif', 'Pasif')
       ORDER BY s.AdSoyad ASC`,
    );

    const excelVerisi = stajyerRows.map((s) => ({
      "Ad Soyad": s.AdSoyad,
      Üniversite: s.Universite,
      Bölüm: s.Bolum,
      Departman: s.Departman,
      Durum: s.Durum,
      Mentor: s.MentorAdi || "Atanmamış",
      "Toplam Rapor": s.ToplamRapor,
      Onaylanan: s.OnaylananRapor,
      Bekleyen: s.BekleyenRapor,
      "Revizyon İstenen": s.RevizyonIstenenRapor,
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelVerisi);

    // Sütun genişliklerini elle ayarlama (okunabilirlik için)
    worksheet["!cols"] = [
      { wch: 22 }, // Ad Soyad
      { wch: 22 }, // Üniversite
      { wch: 18 }, // Bölüm
      { wch: 16 }, // Departman
      { wch: 10 }, // Durum
      { wch: 18 }, // Mentor
      { wch: 14 }, // Toplam Rapor
      { wch: 12 }, // Onaylanan
      { wch: 12 }, // Bekleyen
      { wch: 16 }, // Revizyon İstenen
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Stajyer Raporu");

    const excelBuffer = XLSX.write(workbook, {
      type: "buffer",
      bookType: "xlsx",
    });

    const bugunTarihi = new Date().toISOString().split("T")[0];
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="HAUS_Stajyer_Raporu_${bugunTarihi}.xlsx"`,
    );
    res.send(excelBuffer);
  } catch (err) {
    console.error("Excel rapor oluşturma hatası:", err);
    res
      .status(500)
      .json({ error: "Excel raporu oluşturulurken bir hata oluştu." });
  }
});

// ---------- İK - Genel İstatistikler ----------

app.get("/api/ik/istatistikler", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  try {
    // 1. Stajyer sayıları (durum bazlı)
    const [stajyerDurumRows] = await db.execute(
      `SELECT Durum, COUNT(*) AS adet FROM HAUS_Stajyerler GROUP BY Durum`,
    );

    const stajyerSayilari = {
      toplam: 0,
      aktif: 0,
      pasif: 0,
      onayBekleyen: 0,
    };

    stajyerDurumRows.forEach((row) => {
      stajyerSayilari.toplam += row.adet;
      if (row.Durum === "Aktif") stajyerSayilari.aktif = row.adet;
      else if (row.Durum === "Pasif") stajyerSayilari.pasif = row.adet;
      else if (row.Durum === "Onay Bekliyor")
        stajyerSayilari.onayBekleyen = row.adet;
    });

    // 2. Departmanlara göre dağılım (sadece aktif/pasif stajyerler)
    const [departmanRows] = await db.execute(
      `SELECT Departman, COUNT(*) AS adet
       FROM HAUS_Stajyerler
       WHERE Durum IN ('Aktif', 'Pasif')
       GROUP BY Departman
       ORDER BY adet DESC`,
    );

    // 3. Rapor istatistikleri (durum bazlı)
    const [raporDurumRows] = await db.execute(
      `SELECT OnayDurumu, COUNT(*) AS adet FROM HAUS_DailyRaporlar GROUP BY OnayDurumu`,
    );

    const raporSayilari = {
      toplam: 0,
      onaylanan: 0,
      bekleyen: 0,
      revizyonIstenen: 0,
    };

    raporDurumRows.forEach((row) => {
      raporSayilari.toplam += row.adet;
      if (row.OnayDurumu === "Onaylandı") raporSayilari.onaylanan = row.adet;
      else if (row.OnayDurumu === "Onay Bekliyor")
        raporSayilari.bekleyen = row.adet;
      else if (row.OnayDurumu === "Revizyon İstendi")
        raporSayilari.revizyonIstenen = row.adet;
    });

    // 4. Ortalama rapor onay süresi (saat cinsinden)
    const [ortalamaSureRows] = await db.execute(
      `SELECT AVG(TIMESTAMPDIFF(HOUR, GonderimTarihi, OnayTarihi)) AS ortalamaSaat
       FROM HAUS_DailyRaporlar
       WHERE OnayDurumu = 'Onaylandı' AND OnayTarihi IS NOT NULL`,
    );

    const ortalamaOnaySuresiSaat = ortalamaSureRows[0].ortalamaSaat
      ? Math.round(ortalamaSureRows[0].ortalamaSaat * 10) / 10
      : null;

    res.status(200).json({
      stajyerSayilari,
      departmanDagilimi: departmanRows,
      raporSayilari,
      ortalamaOnaySuresiSaat,
    });
  } catch (err) {
    console.error("İstatistik getirme hatası:", err);
    res
      .status(500)
      .json({ error: "İstatistikler getirilirken bir hata oluştu." });
  }
});

// ---------- İK - Toplu Duyuru ----------

app.post("/api/ik/toplu-duyuru", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  const { mesaj } = req.body;

  if (!mesaj || !mesaj.trim()) {
    return res.status(400).json({ error: "Duyuru mesajı zorunludur." });
  }

  try {
    const [aktifStajyerler] = await db.execute(
      `SELECT s.AdSoyad, s.Email, s.KullaniciID
       FROM HAUS_Stajyerler s
       WHERE s.Durum = 'Aktif' AND s.KullaniciID IS NOT NULL`,
    );

    if (aktifStajyerler.length === 0) {
      return res.status(200).json({
        message: "Aktif stajyer bulunmadığı için duyuru gönderilmedi.",
        ulasilanKisiSayisi: 0,
      });
    }

    // İK'ya HEMEN yanıt dön — e-postaları beklemeden
    res.status(202).json({
      message: `Duyuru ${aktifStajyerler.length} stajyere gönderiliyor...`,
      ulasilanKisiSayisi: aktifStajyerler.length,
    });

    // Uygulama içi bildirimler hızlı olduğu için hemen, senkron değil ama beklemeden tetikleniyor
    for (const stajyer of aktifStajyerler) {
      bildirimOlustur(stajyer.KullaniciID, mesaj.trim());
    }

    // E-postalar YANITTAN SONRA, arka planda, sırayla gönderiliyor
    (async () => {
      let basariliEposta = 0;
      let basarisizEposta = 0;

      for (const stajyer of aktifStajyerler) {
        try {
          const mailSonucu = await mailGonder(
            stajyer.Email,
            "HAUS Staj Portalı - Duyuru",
            `Merhaba ${stajyer.AdSoyad},\n\n${mesaj.trim()}\n\nHAUS Centrifuge Technologies`,
          );
          if (mailSonucu.success) basariliEposta++;
          else basarisizEposta++;
        } catch (mailErr) {
          basarisizEposta++;
          console.error(
            `Duyuru e-postası gönderilemedi (${stajyer.Email}):`,
            mailErr.message,
          );
        }
      }

      console.log(
        `📢 Toplu duyuru tamamlandı: ${basariliEposta} başarılı, ${basarisizEposta} başarısız (toplam ${aktifStajyerler.length}).`,
      );
    })();
  } catch (err) {
    console.error("Toplu duyuru gönderme hatası:", err);
    res.status(500).json({ error: "Duyuru gönderilirken bir hata oluştu." });
  }
});

// ---------- İK - Kullanıcı Yönetimi ----------

app.post("/api/ik/kullanici-olustur", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  const { adSoyad, email, sifre, rol, departman } = req.body;

  if (!adSoyad || !email || !sifre || !rol) {
    return res.status(400).json({
      error: "adSoyad, email, sifre ve rol zorunludur.",
    });
  }

  if (rol === "Mentor" && !departman) {
    return res.status(400).json({ error: "Mentor için departman zorunludur." });
  }

  if (!["Mentor", "IK"].includes(rol)) {
    return res
      .status(400)
      .json({ error: "Rol sadece 'Mentor' veya 'IK' olabilir." });
  }

  if (sifre.length < 6) {
    return res.status(400).json({ error: "Şifre en az 6 karakter olmalıdır." });
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const hashSifre = await bcrypt.hash(sifre, 10);

    const [kullaniciResult] = await connection.execute(
      "INSERT INTO HAUS_Kullanicilar (Email, Sifre, Rol) VALUES (?, ?, ?)",
      [email, hashSifre, rol],
    );
    const yeniKullaniciId = kullaniciResult.insertId;

    if (rol === "Mentor") {
      await connection.execute(
        "INSERT INTO HAUS_Mentorler (AdSoyad, Email, Departman, KullaniciID) VALUES (?, ?, ?, ?)",
        [adSoyad, email, departman, yeniKullaniciId],
      );
    }

    await connection.commit();

    // Yeni hesap sahibine bilgilendirme e-postası gönder (arka planda, beklemeden)
    mailGonder(
      email,
      "HAUS Staj Portalı - Hesabınız Oluşturuldu",
      `Merhaba ${adSoyad},\n\nHAUS Staj Portalı'nda sizin için bir ${rol} hesabı oluşturuldu.\n\nE-posta: ${email}\nŞifre: ${sifre}\n\nGiriş yaptıktan sonra şifrenizi değiştirmenizi öneririz.\n\nHAUS Centrifuge Technologies`,
    ).catch((err) =>
      console.error("E-posta gönderim hatası (arka plan):", err.message),
    );

    res.status(201).json({
      message: `${rol} hesabı başarıyla oluşturuldu.`,
      kullaniciId: yeniKullaniciId,
    });
  } catch (err) {
    await connection.rollback();
    console.error("Kullanıcı oluşturma hatası:", err);

    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ error: "Bu e-posta adresi zaten kayıtlı." });
    }

    res
      .status(500)
      .json({ error: "Kullanıcı oluşturulurken bir hata oluştu." });
  } finally {
    connection.release();
  }
});

app.get("/api/ik/kullanicilar", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  try {
    const [rows] = await db.execute(
      `SELECT KullaniciID, Email, Rol, AktifMi, OlusturmaTarihi, SonGirisTarihi
       FROM HAUS_Kullanicilar
       WHERE Rol IN ('IK', 'Mentor')
       ORDER BY OlusturmaTarihi DESC`,
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("Kullanıcı listeleme hatası:", err);
    res
      .status(500)
      .json({ error: "Kullanıcılar getirilirken bir hata oluştu." });
  }
});
app.delete("/api/ik/kullanici/:kullaniciId", verifyToken, async (req, res) => {
  if (req.user.rol !== "IK") {
    return res
      .status(403)
      .json({ error: "Bu işlem için İK yetkisi gereklidir." });
  }

  const { kullaniciId } = req.params;

  if (Number(kullaniciId) === req.user.kullaniciId) {
    return res.status(400).json({ error: "Kendi hesabınızı silemezsiniz." });
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [kullaniciRows] = await connection.execute(
      "SELECT Rol FROM HAUS_Kullanicilar WHERE KullaniciID = ?",
      [kullaniciId],
    );

    if (kullaniciRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Kullanıcı bulunamadı." });
    }

    const rol = kullaniciRows[0].Rol;

    if (rol === "Mentor") {
      const [mentorRows] = await connection.execute(
        "SELECT MentorID FROM HAUS_Mentorler WHERE KullaniciID = ?",
        [kullaniciId],
      );

      if (mentorRows.length > 0) {
        const mentorId = mentorRows[0].MentorID;

        await connection.execute(
          "UPDATE HAUS_Stajyerler SET MentorID = NULL WHERE MentorID = ?",
          [mentorId],
        );
        await connection.execute(
          "DELETE FROM HAUS_Gorevler WHERE MentorID = ?",
          [mentorId],
        );
        await connection.execute(
          "DELETE FROM HAUS_Mentorler WHERE MentorID = ?",
          [mentorId],
        );
      }
    }

    if (rol === "Stajyer") {
      const [stajyerRows] = await connection.execute(
        "SELECT StajyerID FROM HAUS_Stajyerler WHERE KullaniciID = ?",
        [kullaniciId],
      );

      if (stajyerRows.length > 0) {
        const stajyerId = stajyerRows[0].StajyerID;

        await connection.execute(
          "DELETE FROM HAUS_DailyRaporlar WHERE StajyerID = ?",
          [stajyerId],
        );
        await connection.execute(
          "DELETE FROM HAUS_Gorevler WHERE StajyerID = ?",
          [stajyerId],
        );

        const [gonderiRows] = await connection.execute(
          "SELECT GonderiID FROM HAUS_CommunityGonderileri WHERE StajyerID = ?",
          [stajyerId],
        );
        for (const gonderi of gonderiRows) {
          await connection.execute(
            "DELETE FROM HAUS_CommunityYorumlar WHERE GonderiID = ?",
            [gonderi.GonderiID],
          );
        }
        await connection.execute(
          "DELETE FROM HAUS_CommunityGonderileri WHERE StajyerID = ?",
          [stajyerId],
        );
        await connection.execute(
          "DELETE FROM HAUS_CommunityYorumlar WHERE StajyerID = ?",
          [stajyerId],
        );
        await connection.execute(
          "DELETE FROM HAUS_Mesajlar WHERE GondericiKullaniciID = ? OR AliciKullaniciID = ?",
          [kullaniciId, kullaniciId],
        );
        await connection.execute(
          "DELETE FROM HAUS_SablonAyarlari WHERE StajyerID = ?",
          [stajyerId],
        );
        await connection.execute(
          "DELETE FROM HAUS_SablonTasarimlari WHERE StajyerID = ?",
          [stajyerId],
        );
        await connection.execute(
          "DELETE FROM HAUS_Stajyerler WHERE StajyerID = ?",
          [stajyerId],
        );
      }
    }

    await connection.execute(
      "DELETE FROM HAUS_Bildirimler WHERE KullaniciID = ?",
      [kullaniciId],
    );
    await connection.execute(
      "DELETE FROM HAUS_Kullanicilar WHERE KullaniciID = ?",
      [kullaniciId],
    );

    await connection.commit();
    res.status(200).json({ message: "Hesap başarıyla silindi." });
  } catch (err) {
    await connection.rollback();
    console.error("Kullanıcı silme hatası:", err);
    res.status(500).json({ error: "Hesap silinirken bir hata oluştu." });
  } finally {
    connection.release();
  }
});

// ---------- Stajyer Paneli ----------

app.get("/api/stajyer/profil", verifyToken, async (req, res) => {
  if (req.user.rol !== "Stajyer") {
    return res.status(403).json({ error: "Bu bilgilere erişim yetkiniz yok." });
  }

  try {
    const [stajyerRows] = await db.execute(
      `SELECT StajyerID, AdSoyad, Email, Telefon, Universite, Bolum, BolumKategorisi,
              Departman, Durum, BaslangicTarihi, StajGunSayisi, ProfilFotografi
       FROM HAUS_Stajyerler WHERE KullaniciID = ?`,
      [req.user.kullaniciId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
    }

    const stajyer = stajyerRows[0];

    const [istatistikRows] = await db.execute(
      `SELECT OnayDurumu, COUNT(*) AS adet
       FROM HAUS_DailyRaporlar
       WHERE StajyerID = ?
       GROUP BY OnayDurumu`,
      [stajyer.StajyerID],
    );

    const istatistikler = {
      toplamRapor: 0,
      onaylanan: 0,
      bekleyen: 0,
      revizyonIstenen: 0,
    };

    istatistikRows.forEach((row) => {
      istatistikler.toplamRapor += row.adet;
      if (row.OnayDurumu === "Onaylandı") istatistikler.onaylanan = row.adet;
      else if (row.OnayDurumu === "Onay Bekliyor")
        istatistikler.bekleyen = row.adet;
      else if (row.OnayDurumu === "Revizyon İstendi")
        istatistikler.revizyonIstenen = row.adet;
    });

    let kalanGun = null;
    if (stajyer.BaslangicTarihi && stajyer.StajGunSayisi) {
      // Bitiş tarihini bulmak için, başlangıçtan itibaren StajGunSayisi kadar
      // İŞ GÜNÜ ilerleyerek gerçek bitiş tarihini hesaplıyoruz (hafta sonları atlanır)
      const bitis = new Date(stajyer.BaslangicTarihi);
      bitis.setHours(0, 0, 0, 0);
      let eklenenIsGunu = 0;
      while (eklenenIsGunu < stajyer.StajGunSayisi) {
        bitis.setDate(bitis.getDate() + 1);
        const gun = bitis.getDay();
        if (gun !== 0 && gun !== 6) {
          eklenenIsGunu++;
        }
      }

      const bugun = new Date();
      bugun.setHours(0, 0, 0, 0);

      if (bugun >= bitis) {
        kalanGun = 0;
      } else {
        kalanGun = isGunuSayisiHesapla(bugun, bitis);
      }
    }

    const [sonRaporlar] = await db.execute(
      `SELECT RaporID, Tarih, OnayDurumu
       FROM HAUS_DailyRaporlar
       WHERE StajyerID = ?
       ORDER BY Tarih DESC
       LIMIT 5`,
      [stajyer.StajyerID],
    );

    res.status(200).json({ stajyer, istatistikler, kalanGun, sonRaporlar });
  } catch (err) {
    console.error("Stajyer profil getirme hatası:", err);
    res
      .status(500)
      .json({ error: "Profil bilgileri getirilirken bir hata oluştu." });
  }
});

app.get("/api/stajyer/sablon-tasarimi", verifyToken, async (req, res) => {
  if (req.user.rol !== "Stajyer") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Stajyer yetkisi gereklidir." });
  }

  try {
    const [stajyerRows] = await db.execute(
      "SELECT StajyerID FROM HAUS_Stajyerler WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
    }

    const [tasarimRows] = await db.execute(
      "SELECT TasarimHtml FROM HAUS_SablonTasarimlari WHERE StajyerID = ?",
      [stajyerRows[0].StajyerID],
    );

    if (tasarimRows.length === 0) {
      return res.status(200).json({ tasarimHtml: "" });
    }

    res.status(200).json({ tasarimHtml: tasarimRows[0].TasarimHtml });
  } catch (err) {
    console.error("Şablon tasarımı getirme hatası:", err);
    res.status(500).json({ error: "Tasarım getirilirken bir hata oluştu." });
  }
});

app.get("/api/stajyer/tum-raporlar", verifyToken, async (req, res) => {
  if (req.user.rol !== "Stajyer") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Stajyer yetkisi gereklidir." });
  }

  try {
    const [stajyerRows] = await db.execute(
      "SELECT StajyerID FROM HAUS_Stajyerler WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
    }

    const [raporlar] = await db.execute(
      `SELECT RaporID, Tarih, OnayDurumu
       FROM HAUS_DailyRaporlar
       WHERE StajyerID = ?
       ORDER BY Tarih DESC`,
      [stajyerRows[0].StajyerID],
    );

    res.status(200).json(raporlar);
  } catch (err) {
    console.error("Tüm raporları getirme hatası:", err);
    res.status(500).json({ error: "Raporlar getirilirken bir hata oluştu." });
  }
});

app.post("/api/stajyer/sablon-tasarimi", verifyToken, async (req, res) => {
  if (req.user.rol !== "Stajyer") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Stajyer yetkisi gereklidir." });
  }

  const { tasarimHtml } = req.body;

  if (!tasarimHtml) {
    return res.status(400).json({ error: "tasarimHtml zorunludur." });
  }

  try {
    const [stajyerRows] = await db.execute(
      "SELECT StajyerID FROM HAUS_Stajyerler WHERE KullaniciID = ?",
      [req.user.kullaniciId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
    }

    await db.execute(
      `INSERT INTO HAUS_SablonTasarimlari (StajyerID, TasarimHtml)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE TasarimHtml = VALUES(TasarimHtml)`,
      [stajyerRows[0].StajyerID, tasarimHtml],
    );

    res.status(200).json({ message: "Tasarımınız kaydedildi." });
  } catch (err) {
    console.error("Şablon tasarımı kaydetme hatası:", err);
    res.status(500).json({ error: "Tasarım kaydedilirken bir hata oluştu." });
  }
});

app.get("/api/stajyer/sertifika", verifyToken, async (req, res) => {
  if (req.user.rol !== "Stajyer") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Stajyer yetkisi gereklidir." });
  }

  try {
    const [stajyerRows] = await db.execute(
      `SELECT AdSoyad, Universite, Bolum, Departman, Durum, BaslangicTarihi, StajGunSayisi
       FROM HAUS_Stajyerler WHERE KullaniciID = ?`,
      [req.user.kullaniciId],
    );

    if (stajyerRows.length === 0) {
      return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
    }

    const stajyer = stajyerRows[0];

    if (stajyer.Durum !== "Pasif") {
      return res.status(400).json({
        error:
          "Sertifika, staj süreniz tamamlandıktan (Pasif duruma geçtikten) sonra indirilebilir.",
      });
    }

    const pdfBuffer = await sertifikaOlustur(stajyer);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${stajyer.AdSoyad.replace(/\s+/g, "_")}_Staj_Sertifikasi.pdf"`,
    );
    res.send(pdfBuffer);
  } catch (err) {
    console.error("Sertifika oluşturma hatası:", err);
    res
      .status(500)
      .json({ error: "Sertifika oluşturulurken bir hata oluştu." });
  }
});

app.put("/api/stajyer/profil", verifyToken, async (req, res) => {
  if (req.user.rol !== "Stajyer") {
    return res
      .status(403)
      .json({ error: "Bu işlem için Stajyer yetkisi gereklidir." });
  }

  const { telefon, universite, bolum } = req.body;

  if (!telefon || !universite || !bolum) {
    return res.status(400).json({
      error: "telefon, universite ve bolum zorunludur.",
    });
  }

  try {
    const [result] = await db.execute(
      `UPDATE HAUS_Stajyerler
       SET Telefon = ?, Universite = ?, Bolum = ?
       WHERE KullaniciID = ?`,
      [telefon, universite, bolum, req.user.kullaniciId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Stajyer kaydı bulunamadı." });
    }

    res.status(200).json({ message: "Profil bilgileriniz güncellendi." });
  } catch (err) {
    console.error("Profil güncelleme hatası:", err);
    res.status(500).json({ error: "Profil güncellenirken bir hata oluştu." });
  }
});

// ---------- Otomatik Görevler (node-cron) ----------

async function pasifDurumaCekVeGuncelle() {
  try {
    // Önce pasife çekilecek stajyerleri (e-posta göndermek için) tespit et
    const [pasifOlacaklar] = await db.execute(
      `SELECT StajyerID, AdSoyad, Email, Universite, Bolum, Departman, BaslangicTarihi, StajGunSayisi
       FROM HAUS_Stajyerler
       WHERE Durum = 'Aktif'
         AND BaslangicTarihi IS NOT NULL
         AND DATE_ADD(BaslangicTarihi, INTERVAL StajGunSayisi DAY) < CURDATE()`,
    );

    if (pasifOlacaklar.length === 0) {
      console.log("🔄 Pasif duruma çekilecek stajyer bulunmadı.");
      return;
    }

    const [result] = await db.execute(
      `UPDATE HAUS_Stajyerler
       SET Durum = 'Pasif'
       WHERE Durum = 'Aktif'
         AND BaslangicTarihi IS NOT NULL
         AND DATE_ADD(BaslangicTarihi, INTERVAL StajGunSayisi DAY) < CURDATE()`,
    );

    console.log(
      `🔄 ${result.affectedRows} stajyer hesabı otomatik olarak Pasif duruma çekildi.`,
    );

    // Her biri için sertifika üretip e-posta ile gönder
    for (const stajyer of pasifOlacaklar) {
      try {
        const pdfBuffer = await sertifikaOlustur(stajyer);
        await mailGonder(
          stajyer.Email,
          "HAUS Staj Portalı - Staj Tamamlama Sertifikanız",
          `Merhaba ${stajyer.AdSoyad},\n\nStajınızı başarıyla tamamladınız. Sertifikanız ektedir.\n\nHAUS Centrifuge Technologies`,
          [{ filename: "Staj_Sertifikasi.pdf", content: pdfBuffer }],
        );
        console.log(`📜 Sertifika gönderildi: ${stajyer.Email}`);
      } catch (sertifikaErr) {
        console.error(
          `Sertifika gönderme hatası (${stajyer.Email}):`,
          sertifikaErr.message,
        );
      }
    }
  } catch (err) {
    console.error("Pasif duruma çekme hatası:", err);
  }
}

cron.schedule("0 0 * * *", () => {
  console.log("⏰ Günlük staj süresi kontrolü başlatıldı...");
  pasifDurumaCekVeGuncelle();
});

function isGunuSayisiHesapla(baslangicTarihi, bitisTarihi) {
  let sayac = 0;
  const tarih = new Date(baslangicTarihi);
  tarih.setHours(0, 0, 0, 0);
  const bitis = new Date(bitisTarihi);
  bitis.setHours(0, 0, 0, 0);

  while (tarih < bitis) {
    tarih.setDate(tarih.getDate() + 1);
    const gun = tarih.getDay();
    if (gun !== 0 && gun !== 6) {
      sayac++;
    }
  }
  return sayac;
}

// ---------- Global Hata Yakalama (Güvenlik Ağı) ----------
// Herhangi bir route'ta unutulmuş/yakalanmamış bir hata olursa buraya düşer
app.use((err, req, res, next) => {
  logger.error(`Yakalanmamış hata: ${err.message}\n${err.stack}`);
  res.status(500).json({ error: "Beklenmeyen bir sunucu hatası oluştu." });
});
// ---------- Sunucuyu Başlat ----------

const httpSunucu = http.createServer(app);

const io = new Server(httpSunucu, {
  cors: { origin: process.env.FRONTEND_URL || "http://localhost:5173" },
});

// Socket.io bağlantılarını JWT ile doğrula
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error("Token bulunamadı."));
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = payload; // { kullaniciId, email, rol }
    next();
  } catch (err) {
    next(new Error("Token geçersiz."));
  }
});

io.on("connection", (socket) => {
  console.log(
    `🔌 Socket bağlantısı kuruldu: kullaniciId=${socket.user.kullaniciId}`,
  );

  // Kullanıcıyı kendi özel odasına al — böylece sadece ona özel mesaj gönderebiliriz
  socket.join(`kullanici-${socket.user.kullaniciId}`);

  socket.on("disconnect", () => {
    console.log(
      `🔌 Socket bağlantısı kesildi: kullaniciId=${socket.user.kullaniciId}`,
    );
  });
});

const PORT = process.env.PORT || 3000;
httpSunucu.listen(PORT, () => {
  console.log(`Sunucu http://localhost:${PORT} üzerinde aktif.`);
});
