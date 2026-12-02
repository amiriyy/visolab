# 🧬 VisoLab — Havoda Qo‘l Bilan Boshqariladigan 3D Virtual Laboratoriya

> **AKHU Hackathon | League 2** — **EdTech** yo‘nalishi uchun yaratilgan loyiha.
> 🚀 **Live Demo (Railway):** https://visolab.up.railway.app
> 🌐 **Live Mirror (GitHub Pages):** https://amiriyy.github.io/visolab/

**VisoLab** — oddiy veb-kamera va sun’iy intellekt (Computer Vision) yordamida **VR ko‘zoynaksiz** ishlaydigan interaktiv 3D virtual laboratoriya platformasi. O‘quvchilar va talabalar havoda qo‘l harakatlari bilan fotorealistik 3D anatomik organlarni, matematik koordinata sirtlarini, atom tuzilishini va quyosh tizimini jonli boshqarib, nazariy bilimlarni amaliyotda ko‘rishlari mumkin.

---

## 🎯 Muammo va Yechim

- **Muammo:** Maktab va universitetlarda qimmat laboratoriya jihozlari, anatomik maketlar va VR ko‘zoynaklar ($3,000+) yetishmaydi. Talabalar murakkab mavzularni faqat tekis rasmlar orqali yodlashga majbur.
- **Yechim:** VisoLab har qanday oddiy noutbuk va veb-kamera orqali **$0 xarajat** bilan brauzerda ishlaydigan AR/3D laboratoriya beradi.

---

## ✨ Asosiy Imkoniyatlar

### 1. 4 ta Interaktiv 3D Laboratoriya
- ❤️ **Anatomiya (Fotorealistik 3D Yurak):**
  - ZBrush PBR teksturali realistik yurak + 11 ta qismga ajraladigan (*Exploded View*) rejim.
  - Ko‘rsatkich barmoq (`☝️`) yoki sichqoncha bilan istalgan qismni tanlaganda **kontekstual izoh** va **ovozli tushuntirish**.
  - **Jonli EKG (ECG) monitor**, **40–160 BPM** yurak urishi tezligi va **arterial/venoz qon oqimi** simulyatsiyasi.
  - **3D Amaliy Imtihon:** Tizim so‘ragan qismni bevosita 3D yurakdan topish testi.
- 📈 **Matematika 3D (Koordinata Fazosi):**
  - `XYZ` koordinata tizimida $z = f(x, y, t)$ funksiyalarning jonli 3D grafiklari.
  - Tayyor shablonlar + **istalgan foydalanuvchi formulasini** kiritish (`sin(x)*cos(y)`, `x^2 - y^2` va h.k.).
- ⚛️ **Fizika (3D Atom Modeli):**
  - `H`, `He`, `C`, `O` atomlarining proton, neytron va orbital elektronlar harakati.
- 🪐 **Astronomiya (Quyosh Tizimi):**
  - Sayyoralar harakati va orbita tezligini boshqarish.

### 2. Apple Vision Pro uslubidagi Qo‘l Boshqaruvi (1 & 2 Qo‘l Rejimlari)
| Jest | Rejim | Vazifasi |
| :--- | :--- | :--- |
| 🤏 **Chimchilab ushlab surish** | 1 Qo‘l | 3D jismni silliq aylantirish (*Pinch-to-Grab Clutch*) |
| 🖐️ **Barmoqni ochish** | 1 Qo‘l | Qo‘yib yuborish — jism joyida qoladi |
| ☝️ **Ko‘rsatkich barmoq** | 1 Qo‘l | Qismni nishonga olib izoh va ovozli tushuntirish chiqarish |
| 🤏 + 🤏 **Ikki qo‘l bilan tortish** | 2 Qo‘l | 3D Zoom + aylantirish |

### 3. Qo‘shimcha Professional Funksiyalar
- **Full-Screen AR Kamera + Anti-Camera Guard:** Qorong‘i yoki xira kamerani avtomatik aniqlab, sichqoncha rejimiga o‘tishni taklif qiladi.
- **Ko‘p tilli interfeys:** `O‘zbek` / `English` / `Русский` + `Dark / Light` tema.
- **PNG Snapshot:** 3D eksperiment natijasini rasmga olib saqlash.
- **Landing Page + Akkaunt tizimi:** Loyiha haqida to‘liq kirish sahifasi va foydalanuvchi profili.

---

## 🛠️ Texnologiyalar (Tech Stack)

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **3D Grafika:** Three.js (`GLTFLoader`, `OrbitControls`, PBR Materials, Raycasting)
- **Computer Vision (AI):** `@mediapipe/tasks-vision` (21-nuqtali `HandLandmarker` — lokal WASM va model bilan internetsiz ham ishlaydi)
- **Audio & Math:** Web Speech Synthesis API, Custom Safe Math Expression Evaluator

---

## 🚀 Ishga tushirish (Local Setup)

```bash
git clone https://github.com/amiriyy/visolab.git
cd visolab
npm install
npm run dev
```

Brauzerda oching: `http://localhost:5173`

---

## 📄 Taqdimot (Interactive Pitch Deck)

- **Jonli veb-taqdimot:** https://amiriyy.github.io/visolab/pitch.html *(klaviatura strelkalari `←` `→` va `F` to‘liq ekran bilan ishlaydi)*
- **Repo ichidagi fayl:** [`presentation/VisoLab_Pitch.html`](presentation/VisoLab_Pitch.html)

---

## 🚀 Rivojlanish Rejasi (Roadmap)

Ushbu loyiha **AKHU Hackathon | League 2** doirasida bir necha soat ichida noldan qurilgan ishlaydigan MVP hisoblanadi. Keyingi bosqichlarda platformani to‘liq ta’lim ekotizimiga aylantirish rejalashtirilgan:

1. **To‘liq Anatomiya Atlasi:** Inson miyasi, o‘pka, skelet, ko‘z va ovqat hazm qilish tizimlarining fotorealistik 3D modellari.
2. **Kimyo va Biologiya Laboratoriyasi:** 3D molekulyar bog‘lanishlar, kimyoviy reaksiyalar simulyatsiyasi va DNK tuzilishi.
3. **O‘qituvchi LMS Paneli:** Sinfdagi o‘quvchilarning 3D imtihon natijalarini kuzatish, uy vazifasi va sinovlar yaratish.
4. **Maktab va Mobil Integratsiya:** Interaktiv elektron doskalar va smartfonlar uchun optimallashtirilgan AR rejim.
