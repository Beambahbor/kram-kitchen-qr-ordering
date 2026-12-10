# คราม โภชนา (KRAM Kitchen) — Smart Table QR Ordering System

เว็บแอปพลิเคชันสั่งอาหารผ่าน **QR Code ประจำโต๊ะ** สำหรับร้านอาหาร (สไตล์ร้านอาหารชื่อดัง) แยกโครงสร้างหน้าบ้านและหลังบ้านชัดเจน ในธีมสีขาวหลักตัดด้วยไล่โทนสีฟ้าเข้มไปน้ำเงิน

## ฟีเจอร์หลัก
- **หน้าบ้านลูกค้า (`frontend/`):**
  - สแกน QR Code ประจำโต๊ะผ่านกล้อง หรือเลือกโต๊ะทดสอบได้ทันที (`/?table=A01`)
  - ดูเมนูแยกตามหมวดหมู่ ปรับแต่งความเผ็ด/ความหวาน/ท็อปปิ้ง/โน้ตถึงครัว
  - สั่งอาหารเพิ่มเป็นรอบๆ ในโต๊ะเดียวกัน และรวมเป็นบิลเดียวของโต๊ะ
  - ปุ่มเรียกพนักงานด่วน (เติมน้ำ, ขออุปกรณ์, เช็กบิล)
  - ติดตามสถานะครัวอัตโนมัติ และจำลองการชำระเงิน (PromptPay QR, บัตรเครดิต, เงินสด)
- **ระบบหลังบ้าน (`/admin` & `backend/`):**
  - กระดานรับออเดอร์ครัว (KDS) และแจ้งเตือนเรียกพนักงาน
  - ผังโต๊ะพร้อมสร้างและพิมพ์ QR Code ประจำโต๊ะ + เคลียร์โต๊ะ
  - จัดการเมนู เปิด-ปิดสินค้าหมดชั่วคราว และตั้งค่า Service Charge / VAT

## Tech Stack
- **Frontend:** React + Vite + Tailwind CSS + React Router + Lucide Icons + `qrcode.react` + `html5-qrcode`
- **Backend:** Node.js (v22+/v26) + Express + Built-in SQLite (`node:sqlite`)

## วิธีรันโปรเจกต์
เปิด 2 Terminal:

```bash
# 1. Backend API (Port 4000)
cd backend
npm install
node src/server.js

# 2. Frontend Web (Port 5173)
cd frontend
npm install
npm run dev
```

เปิดใช้งานที่:
- หน้าลูกค้า: `http://localhost:5173`
- ระบบหลังบ้าน/ครัว: `http://localhost:5173/admin`
