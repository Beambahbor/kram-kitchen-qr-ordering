const { db } = require('./database');
const { hashPin } = require('../middleware/staffAuth');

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

function seedDatabase() {
  const existingSettings = db.prepare('SELECT id, name FROM restaurant_settings WHERE id = 1').get();
  if (!existingSettings) {
    db.prepare(`
      INSERT INTO restaurant_settings (id, name, tagline, service_charge_rate, vat_rate, is_open)
      VALUES (1, ?, ?, ?, ?, 1)
    `).run(
      'สายลม',
      'อาหารไทยและซีฟู้ดรสจัดจ้าน ริมทะเลบางปู สั่งอาหารง่ายๆ ได้ทันทีที่โต๊ะ',
      10,
      7
    );
  } else if (existingSettings.name && existingSettings.name.includes('คราม โภชนา')) {
    db.prepare(`
      UPDATE restaurant_settings
      SET name = ?, tagline = ?
      WHERE id = 1
    `).run(
      'สายลม',
      'อาหารไทยและซีฟู้ดรสจัดจ้าน ริมทะเลบางปู สั่งอาหารง่ายๆ ได้ทันทีที่โต๊ะ'
    );
  }

  const categoryCount = db.prepare('SELECT COUNT(*) as count FROM categories').get().count;
  if (categoryCount === 0) {
    const categories = [
      { name: 'เมนูซิกเนเจอร์', slug: 'signature', sort_order: 1 },
      { name: 'จานหลัก', slug: 'mains', sort_order: 2 },
      { name: 'ยำ & ต้มแซ่บ', slug: 'spicy', sort_order: 3 },
      { name: 'ของทานเล่น', slug: 'appetizers', sort_order: 4 },
      { name: 'เครื่องดื่ม', slug: 'drinks', sort_order: 5 },
      { name: 'ของหวาน', slug: 'desserts', sort_order: 6 },
    ];

    const insertCat = db.prepare('INSERT INTO categories (name, slug, sort_order) VALUES (?, ?, ?)');
    const catMap = {};
    for (const cat of categories) {
      const res = insertCat.run(cat.name, cat.slug, cat.sort_order);
      catMap[cat.slug] = Number(res.lastInsertRowid);
    }

    const items = [
      // Signature
      {
        category: 'signature',
        name: 'ผัดไทยเส้นจันท์กุ้งแม่น้ำมันกุ้ง',
        description: 'เส้นจันท์เหนียวนุ่มผัดซอสมะขามเคี่ยว 6 ชั่วโมง เสิร์ฟพร้อมกุ้งแม่น้ำเผาผ่าหลังมันเยิ้ม',
        price: 295,
        image_url: 'https://images.unsplash.com/photo-1559314809-0d155014e29e?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 0,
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
        is_popular: 1,
        is_spicy: 1,
        options: [SPICE_OPTION, TOPPING_MAIN_OPTION],
      },
      {
        category: 'signature',
        name: 'หม้อไฟมาม่าต้มยำทะเลรวมจัมโบ้',
        description: 'ต้มยำน้ำข้นสูตรเข้มข้น ท็อปด้วยกุ้งแม่น้ำ หมึกไข่ หมูกรอบ และไข่แดงเยิ้ม เหมาะทาน 2-3 ท่าน',
        price: 380,
        image_url: 'https://images.unsplash.com/photo-1548943487-a2e4e43b4853?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 1,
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
        is_popular: 1,
        is_spicy: 0,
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

      // Mains
      {
        category: 'mains',
        name: 'ข้าวผัดปูก้อนจัมโบ้',
        description: 'ข้าวหอมมะลิผัดแห้งหอมกลิ่นกระทะเหล็ก คลุกเนื้อปูม้าก้อนโตเน้นๆ เสิร์ฟพร้อมน้ำจิ้มซีฟู้ด',
        price: 265,
        image_url: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 0,
        options: [TOPPING_MAIN_OPTION],
      },
      {
        category: 'mains',
        name: 'ข้าวคอหมูย่างจิ้มแจ่วไข่ดองซีอิ๊ว',
        description: 'คอหมูหมักรากผักชีกระเทียมพริกไทยย่างเตาถ่านหอมกรุ่น ทานคู่ไข่แดงดองซีอิ๊วและแจ่วมะขาม',
        price: 195,
        image_url: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
        is_popular: 0,
        is_spicy: 0,
        options: [TOPPING_MAIN_OPTION],
      },
      {
        category: 'mains',
        name: 'ข้าวไข่ข้นกุ้งกระเทียมพริกไทย',
        description: 'ไข่ข้นครีมนุ่มละมุน ราดด้วยกุ้งแชบ๊วยผัดกระเทียมเจียวกรอบหอมฉุย',
        price: 185,
        image_url: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
        is_popular: 0,
        is_spicy: 0,
        options: [TOPPING_MAIN_OPTION],
      },
      {
        category: 'mains',
        name: 'สเต็กเนื้อริบอายออสเตรเลียจิ้มแจ่ว',
        description: 'เนื้อริบอายย่างระดับ Medium Rare หั่นสไลซ์พร้อมผักย่างและซอสแจ่วสูตรสายลม',
        price: 490,
        image_url: 'https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 0,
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

      // Spicy
      {
        category: 'spicy',
        name: 'ยำแซลมอนนอร์เวย์น้ำปลาร้าต้มสุก',
        description: 'แซลมอนสดหั่นชิ้นหนา คลุกน้ำยำมะนาวแท้และปลาร้าหอมต้มสุกสะอาด แซ่บนัวถึงใจ',
        price: 255,
        image_url: 'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 1,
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
        is_popular: 0,
        is_spicy: 1,
        options: [SPICE_OPTION],
      },
      {
        category: 'spicy',
        name: 'ส้มตำหลวงพระบางแคบหมู',
        description: 'มะละกอฝานแผ่นบางกรอบ ตำรสกลมกล่อม เสิร์ฟคู่แคบหมูไร้มันและผักสด',
        price: 135,
        image_url: 'https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?auto=format&fit=crop&w=800&q=80',
        is_popular: 0,
        is_spicy: 1,
        options: [SPICE_OPTION],
      },

      // Appetizers
      {
        category: 'appetizers',
        name: 'หมูสามชั้นทอดน้ำปลาสูตรกรอบนาน',
        description: 'สามชั้นหมักน้ำปลาแท้ทอดกรอบนอกนุ่มใน ไม่อมน้ำมัน เสิร์ฟพร้อมน้ำจิ้มแจ่ว',
        price: 165,
        image_url: 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 0,
        options: [],
      },
      {
        category: 'appetizers',
        name: 'ทอดมันกุ้งชีสเยิ้ม (4 ชิ้น)',
        description: 'เนื้อกุ้งสับเด้งสอดไส้มอสซาเรลล่าชีส ทอดเหลืองกรอบ ทานคู่น้ำจิ้มบ๊วยเจี่ย',
        price: 175,
        image_url: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=800&q=80',
        is_popular: 0,
        is_spicy: 0,
        options: [],
      },
      {
        category: 'appetizers',
        name: 'ปีกไก่ทอดตะไคร้กรอบ',
        description: 'ปีกไก่บนหมักซอสปรุงรสทอดคู่ตะไคร้ฝอยกรอบหอมสมุนไพร',
        price: 145,
        image_url: 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=800&q=80',
        is_popular: 0,
        is_spicy: 0,
        options: [],
      },

      // Drinks
      {
        category: 'drinks',
        name: 'ชาไทยสเลอปี้สายลมซิกเนเจอร์',
        description: 'ชาไทยเบลนด์ 3 สายพันธุ์ปั่นเกล็ดหิมะเนียนนุ่ม ท็อปครีมสดหอมมัน',
        price: 95,
        image_url: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 0,
        options: [SWEETNESS_OPTION, DRINK_TOPPING_OPTION],
      },
      {
        category: 'drinks',
        name: 'อัญชันมะนาวน้ำผึ้งโซดา',
        description: 'สีฟ้าครามธรรมชาติจากดอกอัญชันสด ผสานน้ำผึ้งป่าและมะนาวคั้นสด ซ่าสดชื่น',
        price: 85,
        image_url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 0,
        options: [SWEETNESS_OPTION],
      },
      {
        category: 'drinks',
        name: 'น้ำส้มคั้นสดเกล็ดส้ม 100%',
        description: 'คั้นสดจากส้มสายน้ำผึ้งหวานอมเปรี้ยว ไม่เติมน้ำตาลและวัตถุกันเสีย',
        price: 75,
        image_url: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=800&q=80',
        is_popular: 0,
        is_spicy: 0,
        options: [],
      },

      // Desserts
      {
        category: 'desserts',
        name: 'บิงซูชาไทยไข่มุกบราวน์ชูการ์',
        description: 'เกล็ดน้ำแข็งนมชาไทยนุ่มละลายในปาก เสิร์ฟพร้อมครีมชีสและไข่มุกหนึบ',
        price: 215,
        image_url: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 0,
        options: [],
      },
      {
        category: 'desserts',
        name: 'ข้าวเหนียวมะม่วงน้ำดอกไม้ไอศกรีมกะทิ',
        description: 'มะม่วงน้ำดอกไม้สุกหวานฉ่ำ คู่ข้าวเหนียวมูนอัญชันสีฟ้าครามและไอศกรีมกะทิสด',
        price: 165,
        image_url: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80',
        is_popular: 1,
        is_spicy: 0,
        options: [],
      },
      {
        category: 'desserts',
        name: 'ฮันนี่โทสต์เนยสดคาราเมล',
        description: 'ขนมปังบริยอชชิ้นหนาอบเนยสดกรอบนอกนุ่มใน เสิร์ฟพร้อมไอศกรีมวานิลลาและน้ำผึ้ง',
        price: 195,
        image_url: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=800&q=80',
        is_popular: 0,
        is_spicy: 0,
        options: [],
      },
    ];

    const insertItem = db.prepare(`
      INSERT INTO menu_items (
        category_id, name, description, price, image_url,
        is_popular, is_spicy, is_available, options_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);

    for (const item of items) {
      insertItem.run(
        catMap[item.category],
        item.name,
        item.description,
        item.price,
        item.image_url,
        item.is_popular,
        item.is_spicy,
        JSON.stringify(item.options || [])
      );
    }
  }

  const tableCount = db.prepare('SELECT COUNT(*) as count FROM tables').get().count;
  if (tableCount === 0) {
    const tables = [
      { code: 'A01', zone: 'โซนหลัก', seats: 4 },
      { code: 'A02', zone: 'โซนหลัก', seats: 4 },
      { code: 'A03', zone: 'โซนหลัก', seats: 2 },
      { code: 'A04', zone: 'โซนหลัก', seats: 4 },
      { code: 'B01', zone: 'โซนริมกระจก', seats: 4 },
      { code: 'B02', zone: 'โซนริมกระจก', seats: 6 },
      { code: 'VIP1', zone: 'ห้องส่วนตัว VIP', seats: 8 },
      { code: 'VIP2', zone: 'ห้องส่วนตัว VIP', seats: 10 },
    ];
    const insertTable = db.prepare('INSERT INTO tables (table_code, zone, seats, status) VALUES (?, ?, ?, ?)');
    for (const t of tables) {
      insertTable.run(t.code, t.zone, t.seats, 'available');
    }
  }

  const staffCount = db.prepare('SELECT COUNT(*) as count FROM staff_users').get().count;
  if (staffCount === 0) {
    const defaultStaff = [
      { username: 'Beam', display_name: 'Beam', role: 'owner', pin: '1223' },
      { username: 'staff', display_name: 'พนักงานหน้าร้าน', role: 'staff', pin: '2222' },
      { username: 'kitchen', display_name: 'หัวหน้าครัว', role: 'kitchen', pin: '3333' },
    ];
    const insertStaff = db.prepare(
      'INSERT INTO staff_users (username, display_name, role, pin_hash, is_active) VALUES (?, ?, ?, ?, 1)'
    );
    for (const s of defaultStaff) {
      insertStaff.run(s.username, s.display_name, s.role, hashPin(s.pin));
    }
  } else {
    const legacyOwner = db
      .prepare(`SELECT id FROM staff_users WHERE LOWER(username) = 'owner'`)
      .get();
    if (legacyOwner) {
      db.prepare(
        `UPDATE staff_users SET username = ?, display_name = ?, pin_hash = ? WHERE id = ?`
      ).run('Beam', 'Beam', hashPin('1223'), legacyOwner.id);
    }
  }
}

module.exports = { seedDatabase };
