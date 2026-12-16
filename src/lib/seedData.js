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
  {
    category: 'signature',
    name: 'ผัดไทยเส้นจันท์กุ้งแม่น้ำมันกุ้ง',
    description: 'เส้นจันท์เหนียวนุ่มผัดซอสมะขามเคี่ยว 6 ชั่วโมง เสิร์ฟพร้อมกุ้งแม่น้ำเผาผ่าหลังมันเยิ้ม',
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
  {
    category: 'signature',
    name: 'ข้าวกะเพราเนื้อวากิว A4 ไข่ดาวเป็ด',
    description: 'เนื้อวากิวหั่นเต๋าคั่วพริกแห้งใบกะเพราแดงหอมกลิ่นกระทะ เสิร์ฟพร้อมไข่ดาวเป็ดกรอบนอกเยิ้มใน',
    price: 340,
    image_url: 'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: true,
    options: [SPICE_OPTION, TOPPING_MAIN_OPTION],
  },
  {
    category: 'signature',
    name: 'หม้อไฟมาม่าต้มยำทะเลรวมจัมโบ้',
    description: 'ต้มยำน้ำข้นสูตรเข้มข้น ท็อปด้วยกุ้งแม่น้ำ หมึกไข่ หมูกรอบ และไข่แดงเยิ้ม เหมาะทาน 2-3 ท่าน',
    price: 380,
    image_url: 'https://images.unsplash.com/photo-1548943487-a2e4e43b4853?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: true,
    options: [
      SPICE_OPTION,
      {
        id: 'hotpot_extra',
        label: 'เพิ่มเครื่องหม้อไฟ',
        type: 'multiple',
        required: false,
        choices: [
          { label: 'เพิ่มเส้นมาม่า 1 ห่อ', price: 20 },
          { label: 'เพิ่มชีสยืด', price: 45 },
          { label: 'เพิ่มหมูกรอบ', price: 65 },
        ],
      },
    ],
  },
  {
    category: 'signature',
    name: 'ปลากะพงทอดน้ำปลาพริกมะม่วง',
    description: 'ปลากะพงสดแล่ผีเสื้อทอดกรอบสีทอง ราดซอสน้ำปลาเคี่ยวสูตรเฉพาะ เสิร์ฟคู่ยำมะม่วงเม็ดมะม่วงหิมพานต์',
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
    category: 'mains',
    name: 'ข้าวผัดปูก้อนจัมโบ้',
    description: 'ข้าวหอมมะลิผัดแห้งหอมกลิ่นกระทะเหล็ก คลุกเนื้อปูม้าก้อนโตเน้นๆ เสิร์ฟพร้อมน้ำจิ้มซีฟู้ด',
    price: 265,
    image_url: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [TOPPING_MAIN_OPTION],
  },
  {
    category: 'mains',
    name: 'ข้าวคอหมูย่างจิ้มแจ่วไข่ดองซีอิ๊ว',
    description: 'คอหมูหมักรากผักชีกระเทียมพริกไทยย่างเตาถ่านหอมกรุ่น ทานคู่ไข่แดงดองซีอิ๊วและแจ่วมะขาม',
    price: 195,
    image_url: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [TOPPING_MAIN_OPTION],
  },
  {
    category: 'mains',
    name: 'ข้าวไข่ข้นกุ้งกระเทียมพริกไทย',
    description: 'ไข่ข้นครีมนุ่มละมุน ราดด้วยกุ้งแชบ๊วยผัดกระเทียมเจียวกรอบหอมฉุย',
    price: 185,
    image_url: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [TOPPING_MAIN_OPTION],
  },
  {
    category: 'mains',
    name: 'สเต็กเนื้อริบอายออสเตรเลียจิ้มแจ่ว',
    description: 'เนื้อริบอายย่างระดับ Medium Rare หั่นสไลซ์พร้อมผักย่างและซอสแจ่วสูตรสายลม',
    price: 490,
    image_url: 'https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [
      {
        id: 'doneness',
        label: 'ระดับความสุก',
        type: 'single',
        required: true,
        choices: [
          { label: 'Medium Rare (แนะนำ)', price: 0 },
          { label: 'Medium', price: 0 },
          { label: 'Medium Well', price: 0 },
          { label: 'Well Done', price: 0 },
        ],
      },
    ],
  },
  {
    category: 'spicy',
    name: 'ยำแซลมอนนอร์เวย์น้ำปลาร้าต้มสุก',
    description: 'แซลมอนสดหั่นชิ้นหนา คลุกน้ำยำมะนาวแท้และปลาร้าหอมต้มสุกสะอาด แซ่บนัวถึงใจ',
    price: 255,
    image_url: 'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: true,
    options: [
      SPICE_OPTION,
      {
        id: 'plara',
        label: 'น้ำปลาร้า',
        type: 'single',
        required: true,
        choices: [
          { label: 'ใส่น้ำปลาร้า (แนะนำ)', price: 0 },
          { label: 'ไม่ใส่น้ำปลาร้า (น้ำยำซีฟู้ด)', price: 0 },
        ],
      },
    ],
  },
  {
    category: 'spicy',
    name: 'ต้มยำกุ้งแม่น้ำน้ำข้นหม้อไฟ',
    description: 'ซุปต้มยำเครื่องสมุนไพรแน่นๆ หอมมันกุ้งและใบมะกรูด เสิร์ฟร้อนในหม้อไฟ',
    price: 290,
    image_url: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: true,
    options: [SPICE_OPTION],
  },
  {
    category: 'spicy',
    name: 'ส้มตำหลวงพระบางแคบหมู',
    description: 'มะละกอฝานแผ่นบางกรอบ ตำรสกลมกล่อม เสิร์ฟคู่แคบหมูไร้มันและผักสด',
    price: 135,
    image_url: 'https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: true,
    options: [SPICE_OPTION],
  },
  {
    category: 'appetizers',
    name: 'หมูสามชั้นทอดน้ำปลาสูตรกรอบนาน',
    description: 'สามชั้นหมักน้ำปลาแท้ทอดกรอบนอกนุ่มใน ไม่อมน้ำมัน เสิร์ฟพร้อมน้ำจิ้มแจ่ว',
    price: 165,
    image_url: 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [],
  },
  {
    category: 'appetizers',
    name: 'ทอดมันกุ้งชีสเยิ้ม (4 ชิ้น)',
    description: 'เนื้อกุ้งสับเด้งสอดไส้มอสซาเรลล่าชีส ทอดเหลืองกรอบ ทานคู่น้ำจิ้มบ๊วยเจี่ย',
    price: 175,
    image_url: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [],
  },
  {
    category: 'appetizers',
    name: 'ปีกไก่ทอดตะไคร้กรอบ',
    description: 'ปีกไก่บนหมักซอสปรุงรสทอดคู่ตะไคร้ฝอยกรอบหอมสมุนไพร',
    price: 145,
    image_url: 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [],
  },
  {
    category: 'drinks',
    name: 'ชาไทยสเลอปี้สายลมซิกเนเจอร์',
    description: 'ชาไทยเบลนด์ 3 สายพันธุ์ปั่นเกล็ดหิมะเนียนนุ่ม ท็อปครีมสดหอมมัน',
    price: 95,
    image_url: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [SWEETNESS_OPTION, DRINK_TOPPING_OPTION],
  },
  {
    category: 'drinks',
    name: 'อัญชันมะนาวน้ำผึ้งโซดา',
    description: 'สีฟ้าครามธรรมชาติจากดอกอัญชันสด ผสานน้ำผึ้งป่าและมะนาวคั้นสด ซ่าสดชื่น',
    price: 85,
    image_url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [SWEETNESS_OPTION],
  },
  {
    category: 'drinks',
    name: 'น้ำส้มคั้นสดเกล็ดส้ม 100%',
    description: 'คั้นสดจากส้มสายน้ำผึ้งหวานอมเปรี้ยว ไม่เติมน้ำตาลและวัตถุกันเสีย',
    price: 75,
    image_url: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=800&q=80',
    is_popular: false,
    is_spicy: false,
    options: [],
  },
  {
    category: 'desserts',
    name: 'บิงซูชาไทยไข่มุกบราวน์ชูการ์',
    description: 'เกล็ดน้ำแข็งนมชาไทยนุ่มละลายในปาก เสิร์ฟพร้อมครีมชีสและไข่มุกหนึบ',
    price: 215,
    image_url: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [],
  },
  {
    category: 'desserts',
    name: 'ข้าวเหนียวมะม่วงน้ำดอกไม้ไอศกรีมกะทิ',
    description: 'มะม่วงน้ำดอกไม้สุกหวานฉ่ำ คู่ข้าวเหนียวมูนอัญชันสีฟ้าครามและไอศกรีมกะทิสด',
    price: 165,
    image_url: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80',
    is_popular: true,
    is_spicy: false,
    options: [],
  },
  {
    category: 'desserts',
    name: 'ฮันนี่โทสต์เนยสดคาราเมล',
    description: 'ขนมปังบริยอชชิ้นหนาอบเนยสดกรอบนอกนุ่มใน เสิร์ฟพร้อมไอศกรีมวานิลลาและน้ำผึ้ง',
    price: 195,
    image_url: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=800&q=80',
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
