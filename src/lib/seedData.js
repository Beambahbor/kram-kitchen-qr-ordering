import { hashPassword } from './passwordHash.js';
import { generateQrToken } from './storeHelpers.js';

export const DEFAULT_RESTAURANT = {
  id: 1,
  name: 'สายลม',
  tagline: 'อาหารไทยและซีฟู้ดรสจัดจ้าน ริมทะเลบางปู สั่งอาหารง่ายๆ ได้ทันทีที่โต๊ะ',
  service_charge_rate: 10,
  vat_rate: 7,
  is_open: true,
};

const SPICE_OPTION = {
  id: 'spice',
  label: 'ระดับความเผ็ด',
  type: 'single',
  required: true,
  choices: [
    { label: 'ไม่เผ็ด', price: 0 },
    { label: 'เผ็ดน้อย', price: 0 },
    { label: 'เผ็ดกลาง (แนะนำ)', price: 0 },
    { label: 'เผ็ดจัดจ้าน', price: 0 },
  ],
};

const TOPPING_MAIN_OPTION = {
  id: 'toppings',
  label: 'เพิ่มท็อปปิ้ง',
  type: 'multiple',
  required: false,
  choices: [
    { label: 'ไข่ดาวเป็ดยางมะตูม', price: 25 },
    { label: 'ไข่ข้นนุ่ม', price: 30 },
    { label: 'เพิ่มเนื้อสัตว์พิเศษ', price: 60 },
    { label: 'ข้าวหอมมะลิเพิ่ม', price: 25 },
  ],
};

const SWEETNESS_OPTION = {
  id: 'sweetness',
  label: 'ระดับความหวาน',
  type: 'single',
  required: true,
  choices: [
    { label: 'หวานปกติ 100%', price: 0 },
    { label: 'หวานน้อย 50% (แนะนำ)', price: 0 },
    { label: 'หวานน้อยมาก 25%', price: 0 },
    { label: 'ไม่หวาน 0%', price: 0 },
  ],
};

const DRINK_TOPPING_OPTION = {
  id: 'drink_toppings',
  label: 'ท็อปปิ้งเครื่องดื่ม',
  type: 'multiple',
  required: false,
  choices: [
    { label: 'ไข่มุกบราวน์ชูการ์', price: 20 },
    { label: 'วิปครีมชีส', price: 25 },
    { label: 'เฉาก๊วยนุ่ม', price: 15 },
  ],
};

export const DEFAULT_CATEGORIES = [
  { name: 'เมนูซิกเนเจอร์', slug: 'signature', sort_order: 1 },
  { name: 'จานหลัก', slug: 'mains', sort_order: 2 },
  { name: 'ยำ & ต้มแซ่บ', slug: 'spicy', sort_order: 3 },
  { name: 'ของทานเล่น', slug: 'appetizers', sort_order: 4 },
  { name: 'เครื่องดื่ม', slug: 'drinks', sort_order: 5 },
  { name: 'ของหวาน', slug: 'desserts', sort_order: 6 },
];

export const DEFAULT_MENU_ITEMS = [
  // 1. เมนูซิกเนเจอร์ (signature)
  {
    category: 'signature',
    name: 'ปลากะพงทอดน้ำปลาพริกมะม่วง',
    description: 'ปลากะพงสดแล่ผีเสื้อทอดกรอบสีทอง ราดซอสน้ำปลาเคี่ยวสูตรสายลม เสิร์ฟคู่ยำมะม่วง',
    price: 420,
    image_url: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [
      {
        id: 'sauce_sep',
        label: 'การเสิร์ฟซอส',
        type: 'single',
        required: false,
        choices: [
          { label: 'ราดน้ำปลาบนตัวปลา', price: 0 },
          { label: 'แยกซอสน้ำปลาและยำมะม่วง', price: 0 },
        ],
      },
    ],
  },
  {
    category: 'signature',
    name: 'กรรเชียงปูผัดผงกะหรี่',
    description: 'เนื้อกรรเชียงปูม้าสดก้อนโต ผัดผงกะหรี่หอมมันกลมกล่อม เสิร์ฟร้อนจานเด็ดประจำร้าน',
    price: 450,
    image_url: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [SPICE_OPTION],
  },
  {
    category: 'signature',
    name: 'ต้มยำสายลมกุ้งหม้อไฟ',
    description: 'ต้มยำสูตรสายลม บางปู เครื่องสมุนไพรแน่น กุ้งสดตัวโต รสจัดจ้าน เสิร์ฟหม้อไฟร้อน',
    price: 335,
    image_url: 'https://images.unsplash.com/photo-1548943487-a2e4e43b4853?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: true,
    options: [
      SPICE_OPTION,
      {
        id: 'tomyum_broth',
        label: 'เลือกน้ำซุป',
        type: 'single',
        required: true,
        choices: [
          { label: 'น้ำข้น (แนะนำ)', price: 0 },
          { label: 'น้ำใส', price: 0 },
        ],
      },
    ],
  },
  {
    category: 'signature',
    name: 'กุ้งใหญ่เผา (ครึ่งกิโลกรัม)',
    description: 'กุ้งแม่น้ำสดย่างเตาถ่านเนื้อแน่นหวานมันเยิ้ม เสิร์ฟคู่น้ำจิ้มซีฟู้ดมะนาวแท้',
    price: 450,
    image_url: 'https://images.unsplash.com/photo-1559742811-822873691df8?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [
      {
        id: 'shrimp_weight',
        label: 'เลือกปริมาณ',
        type: 'single',
        required: true,
        choices: [
          { label: 'ครึ่งกิโลกรัม (แนะนำ)', price: 0 },
          { label: '1 กิโลกรัม', price: 430 },
        ],
      },
    ],
  },
  {
    category: 'signature',
    name: 'ห่อหมกทะเลอบชีส',
    description: 'ห่อหมกเครื่องแกงเข้มข้นอัดแน่นกุ้ง หมึก ปลา อบชีสหอมเยิ้มสไตล์สายลม',
    price: 260,
    image_url: 'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: true,
    options: [],
  },
  {
    category: 'signature',
    name: 'ผัดไทยเส้นจันท์กุ้งแม่น้ำมันกุ้ง',
    description: 'เส้นจันท์เหนียวนุ่มผัดซอสมะขามเคี่ยวเข้มข้น เสิร์ฟพร้อมกุ้งแม่น้ำเผาผ่าหลังมันเยิ้ม',
    price: 295,
    image_url: 'https://images.unsplash.com/photo-1559314809-0d155014e29e?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [
      {
        id: 'note_padthai',
        label: 'ตัวเลือกเพิ่มเติม',
        type: 'multiple',
        required: false,
        choices: [
          { label: 'ห่อไข่แผ่นบาง', price: 25 },
          { label: 'เพิ่มกุ้งสด 2 ตัว', price: 75 },
          { label: 'ไม่ใส่ถั่วงอก', price: 0 },
        ],
      },
    ],
  },

  // 2. จานหลัก (mains)
  {
    category: 'mains',
    name: 'ปลากะพงผัดพริกไทยดำ',
    description: 'เนื้อปลากะพงสดหั่นชิ้นใหญ่ทอดพอสุก ผัดซอสพริกไทยดำหอมร้อนถึงเครื่อง',
    price: 380,
    image_url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: true,
    options: [SPICE_OPTION],
  },
  {
    category: 'mains',
    name: 'ขาหมูเยอรมัน',
    description: 'ขาหมูทอดหนังกรอบฟูเนื้อนุ่มชุ่มฉ่ำ เสิร์ฟพร้อมน้ำจิ้มซีฟู้ดและแจ่วรสเด็ด',
    price: 380,
    image_url: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [],
  },
  {
    category: 'mains',
    name: 'ปูนิ่มทอดกระเทียม',
    description: 'ปูนิ่มสดทั้งตัวทอดเหลืองกรอบ คลุกกระเทียมเจียวกรอบหอม เสิร์ฟคู่น้ำจิ้มซีฟู้ด',
    price: 280,
    image_url: 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [],
  },
  {
    category: 'mains',
    name: 'หมึกผัดไข่เค็ม',
    description: 'ปลาหมึกสดเนื้อเด้งผัดซอสไข่แดงเค็มเข้มข้นมันนัว หอมใบขึ้นฉ่ายและต้นหอม',
    price: 250,
    image_url: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [],
  },
  {
    category: 'mains',
    name: 'ข้าวผัดปู',
    description: 'ข้าวหอมมะลิผัดร่วนแห้งหอมกลิ่นกระทะ คลุกเนื้อปูม้าสดเน้นๆ เสิร์ฟพร้อมน้ำจิ้มซีฟู้ด',
    price: 160,
    image_url: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [
      {
        id: 'fried_rice_size',
        label: 'เลือกขนาดจาน',
        type: 'single',
        required: true,
        choices: [
          { label: 'จานเล็ก (1–2 ท่าน)', price: 0 },
          { label: 'จานกลาง (2–3 ท่าน)', price: 60 },
          { label: 'จานใหญ่ (4–5 ท่าน)', price: 120 },
        ],
      },
      TOPPING_MAIN_OPTION,
    ],
  },
  {
    category: 'mains',
    name: 'ข้าวไข่ข้นกุ้งกระเทียม',
    description: 'ไข่ข้นครีมนุ่มละมุน ราดด้วยกุ้งแชบ๊วยผัดกระเทียมพริกไทยหอมฉุย',
    price: 185,
    image_url: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [TOPPING_MAIN_OPTION],
  },

  // 3. ยำ & ต้มแซ่บ (spicy)
  {
    category: 'spicy',
    name: 'แกงส้มชะอมกุ้ง',
    description: 'แกงส้มพริกแกงเข้มข้นรสเปรี้ยวหวานจัดจ้าน ชะอมไข่ทอดหนานุ่มและกุ้งสด',
    price: 280,
    image_url: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: true,
    options: [SPICE_OPTION],
  },
  {
    category: 'spicy',
    name: 'หมึกไข่นึ่งมะนาว',
    description: 'ปลาหมึกไข่เต็มตัวสดเด้ง นึ่งซอสมะนาวแท้พริกกระเทียมรสแซ่บถึงใจ',
    price: 320,
    image_url: 'https://images.unsplash.com/photo-1599084993091-1cb5c0721cc6?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: true,
    options: [SPICE_OPTION],
  },
  {
    category: 'spicy',
    name: 'แกงเลียงกุ้งสด',
    description: 'ซุปแกงเลียงหม้อร้อนหอมกะปิพริกไทย ใบแมงลัก ผักรวมสด และกุ้งแชบ๊วย',
    price: 250,
    image_url: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: true,
    options: [],
  },
  {
    category: 'spicy',
    name: 'กุ้งแช่น้ำปลา',
    description: 'กุ้งสดเนื้อเด้งกรอบราดน้ำจิ้มซีฟู้ดรสแซ่บจัดจ้าน คู่กระเทียมสดและมะระกรอบ',
    price: 220,
    image_url: 'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: true,
    options: [SPICE_OPTION],
  },
  {
    category: 'spicy',
    name: 'ยำวุ้นเส้นทะเล',
    description: 'วุ้นเส้นเหนียวนุ่มคลุกกุ้ง หมึก หมูสับ น้ำยำมะนาวสดรสจัดจ้าน',
    price: 190,
    image_url: 'https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: true,
    options: [SPICE_OPTION],
  },

  // 4. ของทานเล่น (appetizers)
  {
    category: 'appetizers',
    name: 'เมี่ยงหอยแครง',
    description: 'หอยแครงสดลวกสุกกำลังดี เสิร์ฟคู่เส้นหมี่ ผักสด และน้ำจิ้มซีฟู้ดสูตรสายลม',
    price: 220,
    image_url: 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: true,
    options: [],
  },
  {
    category: 'appetizers',
    name: 'ทอดมันกุ้ง',
    description: 'เนื้อกุ้งสับเด้งชุบเกล็ดขนมปังทอดเหลืองกรอบไม่อมน้ำมัน เสิร์ฟคู่น้ำจิ้มบ๊วยเจี่ย',
    price: 180,
    image_url: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [],
  },
  {
    category: 'appetizers',
    name: 'โรตีกรอบหน้ากุ้ง',
    description: 'แป้งโรตีทอดกรอบบาง ท็อปหน้ากุ้งปรุงรสสูตรเฉพาะของร้านสายลม บางปู',
    price: 150,
    image_url: 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [],
  },
  {
    category: 'appetizers',
    name: 'ปลาหมอเทศแดดเดียว',
    description: 'ปลาหมอเทศแดดเดียวทอดกรอบเค็มมันกำลังดี ทานเล่นเพลินหรือทานคู่ข้าวสวยร้อนๆ',
    price: 95,
    image_url: 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [],
  },

  // 5. เครื่องดื่ม (drinks) — โซนคาเฟ่ Afternoon Bangpu
  {
    category: 'drinks',
    name: 'มัทฉะลาเต้ (Afternoon Bangpu)',
    description: 'มัทฉะเข้มข้นชงสดกับนมสดหอมละมุน เสิร์ฟในแก้วเซรามิกรักษ์โลกงดหลอดพลาสติก',
    price: 120,
    image_url: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [SWEETNESS_OPTION],
  },
  {
    category: 'drinks',
    name: 'ลาเต้เย็นเซรามิก',
    description: 'กาแฟคั่วกลางหอมกรุ่นผสมนมสดเย็นชื่นใจ เสิร์ฟในแก้วเซรามิกแฮนด์เมด',
    price: 110,
    image_url: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [SWEETNESS_OPTION],
  },
  {
    category: 'drinks',
    name: 'ชาไทยเย็นสายลม',
    description: 'ชาไทยเข้มข้นหอมใบชาชงสด หวานมันกำลังดี สดชื่นรับลมทะเลบางปู',
    price: 95,
    image_url: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [SWEETNESS_OPTION, DRINK_TOPPING_OPTION],
  },
  {
    category: 'drinks',
    name: 'อัญชันมะนาวน้ำผึ้งโซดา',
    description: 'สีฟ้าครามธรรมชาติจากดอกอัญชันสด ผสานน้ำผึ้งและมะนาวคั้นสด ซ่าสดชื่น',
    price: 90,
    image_url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [SWEETNESS_OPTION],
  },

  // 6. ของหวาน (desserts) — โซนเครปกล้วยบางปู
  {
    category: 'desserts',
    name: 'เครปกล้วยบางปู',
    description: 'ซิกเนเจอร์ดังประจำบางปู แป้งเครปบางนุ่ม ครีมสดเนียนละมุน กล้วยหอมเต็มลูกและซอสช็อกโกแลต พร้อมถ้วยเซรามิกรูปกล้วย',
    price: 139,
    image_url: 'https://images.unsplash.com/photo-1519676867240-f03562e64548?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [],
  },
  {
    category: 'desserts',
    name: 'เค้กโยเกิร์ตกล้วยหอม',
    description: 'เค้กกล้วยหอมโฮมเมดเนื้อนุ่มหนึบ หอมกลิ่นกล้วยและโยเกิร์ต หวานน้อยกำลังดี',
    price: 120,
    image_url: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [],
  },
  {
    category: 'desserts',
    name: 'บิ๊กบราวนี่อัลมอนด์',
    description: 'บราวนี่ช็อกโกแลตเข้มข้นชิ้นโตเนื้อหนึบ โรยอัลมอนด์สไลด์อบกรอบหอมมัน',
    price: 140,
    image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [],
  },
];

export const DEFAULT_TABLES = [
  { table_code: 'A01', zone: 'โซนหลัก', seats: 4 },
  { table_code: 'A02', zone: 'โซนหลัก', seats: 4 },
  { table_code: 'A03', zone: 'โซนหลัก', seats: 2 },
  { table_code: 'A04', zone: 'โซนหลัก', seats: 4 },
  { table_code: 'B01', zone: 'โซนริมกระจก', seats: 4 },
  { table_code: 'B02', zone: 'โซนริมกระจก', seats: 6 },
  { table_code: 'VIP1', zone: 'ห้องส่วนตัว VIP', seats: 8 },
  { table_code: 'VIP2', zone: 'ห้องส่วนตัว VIP', seats: 10 },
];

export const DEFAULT_STAFF = [
  {
    username: 'Beam',
    display_name: 'Beam',
    role: 'owner',
    password: process.env.SEED_OWNER_PASSWORD || 'SailomOwner1',
  },
  {
    username: 'staff',
    display_name: 'พนักงานหน้าร้าน',
    role: 'staff',
    password: process.env.SEED_STAFF_PASSWORD || 'SailomStaff1',
  },
  {
    username: 'kitchen',
    display_name: 'หัวหน้าครัว',
    role: 'kitchen',
    password: process.env.SEED_KITCHEN_PASSWORD || 'SailomChef1',
  },
];

export function nowIso() {
  return new Date().toISOString();
}

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

export function parseTimestampMs(ts) {
  if (!ts) return NaN;
  if (ts instanceof Date) return ts.getTime();
  const str = String(ts).trim();
  if (!str) return NaN;
  // Standard ISO with timezone (Z or +07:00)
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(str)) {
    return Date.parse(str);
  }
  // Legacy SQLite "YYYY-MM-DD HH:mm:ss" — treat as Bangkok local time (+07:00) if space-separated
  return Date.parse(`${str.replace(' ', 'T')}+07:00`);
}

export function getBangkokDateKey(ts = new Date()) {
  const ms = parseTimestampMs(ts);
  if (Number.isNaN(ms)) return '';
  return new Date(ms + BANGKOK_OFFSET_MS).toISOString().slice(0, 10);
}

export function createInitialBlobState() {
  const createdAt = nowIso();
  const categories = DEFAULT_CATEGORIES.map((c, idx) => ({
    id: idx + 1,
    name: c.name,
    slug: c.slug,
    sort_order: c.sort_order,
  }));
  const catBySlug = Object.fromEntries(categories.map((c) => [c.slug, c.id]));

  const menu_items = DEFAULT_MENU_ITEMS.map((item, idx) => ({
    id: idx + 1,
    category_id: catBySlug[item.category],
    name: item.name,
    description: item.description,
    price: item.price,
    image_url: item.image_url,
    is_popular: Boolean(item.is_popular),
    is_spicy: Boolean(item.is_spicy),
    is_available: true,
    options: item.options || [],
  }));

  const tables = DEFAULT_TABLES.map((t, idx) => ({
    id: idx + 1,
    table_code: t.table_code,
    zone: t.zone,
    seats: t.seats,
    status: 'available',
    qr_token: generateQrToken(),
    qr_updated_at: createdAt,
  }));

  const staff_users = DEFAULT_STAFF.map((s, idx) => ({
    id: idx + 1,
    username: s.username,
    display_name: s.display_name,
    role: s.role,
    password_hash: hashPassword(s.password),
    is_active: true,
    created_at: createdAt,
  }));

  return {
    version: 1,
    counters: {
      categories: categories.length,
      menu_items: menu_items.length,
      tables: tables.length,
      orders: 0,
      order_items: 0,
      service_calls: 0,
      staff_users: staff_users.length,
      order_audit_logs: 0,
    },
    restaurant_settings: { ...DEFAULT_RESTAURANT },
    categories,
    menu_items,
    tables,
    orders: [],
    service_calls: [],
    staff_users,
    order_audit_logs: [],
  };
}

export function buildTableSummary(orders) {
  const unpaidOrders = orders.filter((o) => o.payment_status !== 'paid');
  return {
    subtotal: Math.ceil(orders.reduce((s, o) => s + Number(o.subtotal || 0), 0)),
    service_charge: Math.ceil(orders.reduce((s, o) => s + Number(o.service_charge || 0), 0)),
    vat_amount: Math.ceil(orders.reduce((s, o) => s + Number(o.vat_amount || 0), 0)),
    total_amount: Math.ceil(orders.reduce((s, o) => s + Number(o.total_amount || 0), 0)),
    unpaid_total: Math.ceil(unpaidOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0)),
    is_fully_paid: orders.length > 0 && unpaidOrders.length === 0,
  };
}

export function computeStatsFromLists({ orders, tables, serviceCalls, settings }) {
  const todayKey = getBangkokDateKey(new Date());
  const todayOrders = orders.filter(
    (o) => o.order_status !== 'cancelled' && getBangkokDateKey(o.created_at) === todayKey
  );
  const todayRevenue = Math.ceil(
    todayOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0)
  );
  const avgOrder = todayOrders.length > 0 ? Math.ceil(todayRevenue / todayOrders.length) : 0;

  const activeKitchen = orders.filter(
    (o) =>
      !o.session_closed &&
      (o.order_status === 'received' ||
        o.order_status === 'preparing' ||
        o.order_status === 'ready')
  ).length;

  const occupiedTables = tables.filter(
    (t) => t.status === 'occupied' || t.status === 'billing'
  ).length;
  const pendingCalls = serviceCalls.filter((c) => c.status === 'pending').length;

  return {
    today_revenue: todayRevenue,
    today_orders: todayOrders.length,
    avg_order_value: avgOrder,
    active_kitchen_orders: activeKitchen,
    occupied_tables: occupiedTables,
    total_tables: tables.length,
    pending_service_calls: pendingCalls,
    is_open: Boolean(settings?.is_open ?? true),
  };
}

export function computeAnalyticsFromLists({ orders, auditLogs }) {
  const validOrders = orders.filter((o) => o.order_status !== 'cancelled');

  const dishMap = new Map();
  for (const o of validOrders) {
    for (const it of o.items || []) {
      const existing = dishMap.get(it.item_name) || {
        item_name: it.item_name,
        total_qty: 0,
        total_revenue: 0,
      };
      existing.total_qty += Number(it.quantity || 0);
      existing.total_revenue += Number(it.unit_price || 0) * Number(it.quantity || 0);
      dishMap.set(it.item_name, existing);
    }
  }
  const top_dishes = Array.from(dishMap.values())
    .sort((a, b) => b.total_qty - a.total_qty || b.total_revenue - a.total_revenue)
    .slice(0, 6)
    .map((d) => ({
      item_name: d.item_name,
      total_qty: Number(d.total_qty),
      total_revenue: Math.ceil(d.total_revenue),
    }));

  const payMap = new Map();
  for (const o of validOrders) {
    const method =
      o.payment_status === 'pending' && o.payment_method === 'unpaid'
        ? 'unpaid'
        : o.payment_method || 'unpaid';
    const existing = payMap.get(method) || { method, order_count: 0, total_amount: 0 };
    existing.order_count += 1;
    existing.total_amount += Number(o.total_amount || 0);
    payMap.set(method, existing);
  }
  const payment_breakdown = Array.from(payMap.values())
    .sort((a, b) => b.total_amount - a.total_amount)
    .map((p) => ({
      method: p.method,
      order_count: p.order_count,
      total_amount: Math.ceil(p.total_amount),
    }));

  const statusMap = new Map();
  for (const o of orders) {
    statusMap.set(o.order_status, (statusMap.get(o.order_status) || 0) + 1);
  }
  const status_breakdown = Array.from(statusMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  return {
    top_dishes,
    payment_breakdown,
    status_breakdown,
    audit_logs: (auditLogs || []).slice(0, 30),
  };
}
