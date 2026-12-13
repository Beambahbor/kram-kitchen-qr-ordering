# สายลม บางปู — Smart Table Ordering System (Next.js App Router)

เว็บแอปพลิเคชันสั่งอาหารประจำโต๊ะสำหรับร้าน **สายลม บางปู** สร้างด้วย **Next.js 15 (App Router)** แบบ Full-Stack พร้อมระบบหลังบ้านเฉพาะพนักงาน (Staff PIN Auth + RBAC + KDS + สรุปยอดขาย)

## ฟีเจอร์หลัก
- **หน้าสั่งอาหารลูกค้า (`/`, `/menu`, `/bill`):**
  - เลือก/สลับโต๊ะได้ทันทีผ่านปุ่มโต๊ะด้านบนหรือพารามิเตอร์ `/?table=A01`
  - ดูเมนูแยกหมวดหมู่ ค้นหา ปรับความเผ็ด/ความหวาน/ท็อปปิ้ง/โน้ตถึงครัว
  - สั่งเพิ่มเป็นรอบๆ ในโต๊ะเดียวกัน รวมเป็นบิลเดียว พร้อมติดตามสถานะครัวและจำลองชำระเงิน (PromptPay QR / บัตร / เงินสด)
  - ปุ่มเรียกพนักงานด่วนและแผนที่ร้านสายลม บางปู
- **ระบบหลังบ้านเฉพาะพนักงาน (`/staff`, `/admin`):**
  - ล็อกอินด้วย Username / PIN (HMAC-SHA256 Token + `scrypt` Hash + Rate Limit)
  - แบ่งสิทธิ์ตามตำแหน่ง (`owner`, `staff`, `kitchen`)
  - กระดานครัว (KDS) พร้อมเสียงแจ้งเตือนและตัวจับเวลารออาหาร
  - ประวัติออเดอร์ย้อนหลัง, รายงานยอดขาย/เมนูขายดี, บันทึกการทำงาน (Audit Log), ผังโต๊ะ, จัดการเมนู/พนักงาน และปุ่มปิดรับออเดอร์ชั่วคราว

## Tech Stack
- **Full-Stack Framework:** Next.js 15 (App Router + Route Handlers) + React 19
- **Styling & Fonts:** Tailwind CSS v4 + `next/font/google` (Kanit & Anuphan) + Lucide Icons + `qrcode.react`
- **Database & Auth:** Node.js 24 Built-in SQLite (`node:sqlite`) + `node:crypto` (`scrypt` + HMAC-SHA256)
- **Deployment:** Vercel

## วิธีรันในเครื่อง
```bash
npm install
npm run dev
```

เปิดใช้งานที่:
- หน้าลูกค้า: `http://localhost:3000`
- หน้าหลังบ้านพนักงาน: `http://localhost:3000/staff`
