require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const session = require('express-session');
const path = require('path');

const app = express();
const fs = require('fs');

// Middleware
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.json({ limit: '50mb' }));

app.use(session({
  secret: process.env.SESSION_SECRET || 'tcma_secret_2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// TiDB Cloud Connection Pool
const pool = mysql.createPool({
  host: process.env.TIDB_HOST,
  port: Number(process.env.TIDB_PORT) || 4000,
  user: process.env.TIDB_USER,
  password: process.env.TIDB_PASSWORD,
  database: process.env.TIDB_DATABASE,
  ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
  waitForConnections: true,
  connectionLimit: 10
});

// Initialize & Auto-Migrate Database Tables
async function initDB() {
  const conn = await pool.getConnection();
  try {
    // 1. Settings Table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS tcma_settings (
        id INT PRIMARY KEY,
        brand VARCHAR(100),
        tagline VARCHAR(150),
        hero_badge VARCHAR(200),
        hero_title VARCHAR(255),
        hero_highlight VARCHAR(150),
        name VARCHAR(150),
        role VARCHAR(255),
        location VARCHAR(255),
        summary TEXT,
        skills TEXT,
        phone VARCHAR(50),
        whatsapp VARCHAR(50),
        email VARCHAR(150),
        insta VARCHAR(100),
        github VARCHAR(255),
        footer_about TEXT,
        acc_holder VARCHAR(150),
        acc_bank VARCHAR(150),
        acc_number VARCHAR(100),
        acc_ifsc VARCHAR(50),
        acc_branch VARCHAR(100),
        acc_upi VARCHAR(100),
        admin_pass VARCHAR(100),
        logo_image LONGTEXT,
        profile_image LONGTEXT,
        qualifications_json LONGTEXT,
        socials_json LONGTEXT
      )
    `);
    try { await conn.query(`ALTER TABLE tcma_settings ADD COLUMN logo_image LONGTEXT, ADD COLUMN profile_image LONGTEXT`); } catch (e) {}
    try { await conn.query(`ALTER TABLE tcma_settings ADD COLUMN qualifications_json LONGTEXT, ADD COLUMN socials_json LONGTEXT`); } catch (e) {}
try {
      await conn.query(`ALTER TABLE tcma_works ADD COLUMN media_type VARCHAR(30) DEFAULT 'image', ADD COLUMN media_url LONGTEXT`);
    } catch (e) {}
    // 2. Works Table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS tcma_works (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL,
        client VARCHAR(150),
        tools VARCHAR(255),
        work_date VARCHAR(100),
        image LONGTEXT NOT NULL,
        images_json LONGTEXT,
        description TEXT,
        is_published TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    try { await conn.query(`ALTER TABLE tcma_works ADD COLUMN is_published TINYINT(1) DEFAULT 1`); } catch (e) {}
    try { await conn.query(`ALTER TABLE tcma_works ADD COLUMN images_json LONGTEXT`); } catch (e) {}

    // 3. Invoices Table (With Security Token + Preview & HD Posters)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS tcma_invoices (
        bill_no INT PRIMARY KEY,
        access_token VARCHAR(32),
        customer_name VARCHAR(255) NOT NULL,
        bill_date VARCHAR(50),
        items_json LONGTEXT,
        items_summary TEXT,
        subtotal DECIMAL(10, 2) DEFAULT 0,
        discount DECIMAL(10, 2) DEFAULT 0,
        payable DECIMAL(10, 2) DEFAULT 0,
        poster_image LONGTEXT,
        hd_posters_json LONGTEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    try { await conn.query(`ALTER TABLE tcma_invoices ADD COLUMN poster_image LONGTEXT`); } catch (e) {}
    try { await conn.query(`ALTER TABLE tcma_invoices ADD COLUMN access_token VARCHAR(32)`); } catch (e) {}
    try { await conn.query(`ALTER TABLE tcma_invoices ADD COLUMN hd_posters_json LONGTEXT`); } catch (e) {}

    // Generate Secret Access Tokens for any old bills missing one
    const [noTokenBills] = await conn.query(`SELECT bill_no FROM tcma_invoices WHERE access_token IS NULL OR access_token = ''`);
    for (const row of noTokenBills) {
      const randToken = Math.random().toString(36).substring(2, 8).toUpperCase();
      await conn.query(`UPDATE tcma_invoices SET access_token = ? WHERE bill_no = ?`, [randToken, row.bill_no]);
    }

    // Default Studio Settings
    const [rows] = await conn.query('SELECT id FROM tcma_settings WHERE id = 1');
    if (rows.length === 0) {
      await conn.query(`
        INSERT INTO tcma_settings (
          id, brand, tagline, hero_badge, hero_title, hero_highlight,
          name, role, location, summary, skills,
          phone, whatsapp, email, insta, github, footer_about,
          acc_holder, acc_bank, acc_number, acc_ifsc, acc_branch, acc_upi, admin_pass,
          qualifications_json, socials_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        1, 'TCMA DESIGNS', 'Creative & Web Studio',
        'Available for Freelance & Studio Projects • Kerala, India',
        'Crafting Bold Visuals &', 'Modern Web Apps',
        'Muhammad Anas TC', 'Graphic Designer • Video Editor • Web Dev',
        'Othukkungal / Kottakkal, Malappuram, Kerala',
        'Hi, I’m Muhammad Anas TC, founder of TCMA Designs. I blend expressive visual communication—brand identities, editorial book layouts, and motion graphics—with full-stack web engineering to build impactful digital experiences.',
        'Adobe Photoshop, Adobe Illustrator, Adobe InDesign, After Effects, Premiere Pro, Node.js & Express, TiDB / MySQL, UI/UX Design',
        '+91 98470 00000', '+91 98470 00000', 'anastcma@gmail.com', '@tcma_designs', 'https://github.com/anastcma',
        'Delivering bespoke graphic design, publication layouts, motion visuals, and modern full-stack web applications.',
        'MUHAMMAD ANAS T C', 'Federal Bank', '14890100238910', 'FDRL0001489', 'Kottakkal Branch', 'anastcma@okicici',
        process.env.ADMIN_PASSWORD || 'tcma2026',
        JSON.stringify([{ degree: 'BA English & Political Science', institution: 'University of Calicut / IGNOU', year: '2026' }]),
        JSON.stringify([
          { platform: 'Instagram', url: 'https://instagram.com/tcma_designs' },
          { platform: 'GitHub', url: 'https://github.com/anastcma' }
        ])
      ]);
    }
    console.log('✅ TiDB Cloud Connected & Migrated (Portfolio + Qualifications + Secure Billing)');
  } finally {
    conn.release();
  }
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.redirect('/admin');
}

function requireAdminApi(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.status(401).json({ error: 'Unauthorized — Please login to Admin first' });
}

function parseJsonArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  const str = String(raw).trim();
  if (str.startsWith('[')) {
    try { return JSON.parse(str); } catch (e) { return []; }
  }
  return [str];
}

// =====================================================================
// PORTFOLIO & ADMIN ROUTES
// =====================================================================

app.get('/', async (req, res) => {
  try {
    const [[settings]] = await pool.query('SELECT * FROM tcma_settings WHERE id = 1');
    const [works] = await pool.query('SELECT * FROM tcma_works WHERE is_published = 1 OR is_published IS NULL ORDER BY id DESC');
    const skillsArray = settings.skills ? settings.skills.split(',').map(s => s.trim()).filter(Boolean) : [];
    const qualificationsArray = parseJsonArray(settings.qualifications_json);
    const socialsArray = parseJsonArray(settings.socials_json);

    res.render('dashboard', {
      settings,
      works,
      skillsArray,
      qualificationsArray,
      socialsArray,
      autoCid: req.query.cid || ''
    });
  } catch (err) {
    console.error('Home Route Error:', err);
    res.status(500).send('Database Error: ' + err.message);
  }
});

// Direct Private Share Link for Clients (/client/CID-2609-1018-XXXXXX)
app.get('/client/:cid', (req, res) => {
  res.redirect('/?cid=' + encodeURIComponent(req.params.cid));
});

app.get('/admin', async (req, res) => {
  try {
    const [[settings]] = await pool.query('SELECT * FROM tcma_settings WHERE id = 1');
    const [works] = await pool.query('SELECT * FROM tcma_works WHERE is_published = 1 OR is_published IS NULL ORDER BY id DESC');
    const [draftWorks] = await pool.query('SELECT * FROM tcma_works WHERE is_published = 0 ORDER BY id DESC');
    res.render('admin', {
      isAdmin: Boolean(req.session.isAdmin),
      error: req.query.error || null,
      msg: req.query.msg || null,
      settings,
      works,
      draftWorks
    });
  } catch (err) {
    console.error('Admin Load Error:', err);
    res.status(500).send('Admin load error: ' + err.message);
  }
});

app.post('/admin/login', async (req, res) => {
  const { password } = req.body;
  const [[settings]] = await pool.query('SELECT admin_pass FROM tcma_settings WHERE id = 1');
  if (password && password.trim() === settings.admin_pass) {
    req.session.isAdmin = true;
    return res.redirect('/admin?msg=Welcome+back,+Muhammad+Anas+TC!');
  }
  return res.redirect('/admin?error=Incorrect+password');
});

app.get('/admin/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/admin');
});

app.post('/admin/works/add', requireAdmin, async (req, res) => {
  try {
    const {
      title, category, custom_category, client, tools, work_date,
      images_base64_json, image_url, media_type, media_url_input, media_file_base64, media_file_name,
      description
    } = req.body;

    const finalCategory = (custom_category && custom_category.trim()) ? custom_category.trim() : category;

    // 1. Cover / Gallery Images
    let imagesList = [];
    if (images_base64_json && images_base64_json.trim()) {
      try { imagesList = JSON.parse(images_base64_json); } catch (e) {}
    }
    if (image_url && image_url.trim()) {
      const urls = image_url.split(',').map(u => u.trim()).filter(Boolean);
      imagesList.push(...urls);
    }
    if (imagesList.length === 0) {
      // Video / PDF ആണെങ്കിൽ ഡിഫോൾട്ട് കവർ ഇമേജ് നൽകുന്നു
      imagesList.push(
        media_type === 'video'
          ? 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1200&q=80'
          : media_type === 'pdf'
          ? 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80'
          : 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80'
      );
    }

    // 2. Video / PDF / File Handling (Saves uploaded file to public/uploads OR uses URL)
    let finalMediaUrl = (media_url_input && media_url_input.trim()) || '';
    if (media_file_base64 && media_file_base64.includes(',')) {
      const uploadDir = path.join(__dirname, 'public', 'uploads');
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

      const ext = path.extname(media_file_name || '') || (media_type === 'pdf' ? '.pdf' : '.mp4');
      const safeName = `work_${Date.now()}${ext}`;
      const base64Data = media_file_base64.split(',')[1];
      fs.writeFileSync(path.join(uploadDir, safeName), Buffer.from(base64Data, 'base64'));
      finalMediaUrl = '/uploads/' + safeName;
    }

    const coverImage = imagesList[0];
    const finalDate = (work_date && work_date.trim()) || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    await pool.query(
      `INSERT INTO tcma_works
        (title, category, client, tools, work_date, image, images_json, media_type, media_url, description, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        title.trim(), finalCategory, client.trim() || 'TCMA Client', tools.trim() || 'Adobe Creative Suite',
        finalDate, coverImage, JSON.stringify(imagesList),
        media_type || 'image', finalMediaUrl, description.trim()
      ]
    );
    res.redirect('/admin?msg=Work+with+media+published+successfully!');
  } catch (err) {
    res.redirect('/admin?msg=Upload+Error:+' + encodeURIComponent(err.message));
  }
});

app.post('/admin/works/publish/:id', requireAdmin, async (req, res) => {
  const { title, category, description } = req.body;
  await pool.query(
    'UPDATE tcma_works SET title = ?, category = ?, description = ?, is_published = 1 WHERE id = ?',
    [title.trim(), category, description.trim(), req.params.id]
  );
  res.redirect('/admin?msg=Client+work+published+to+Public+Portfolio!');
});

app.post('/admin/works/edit/:id', requireAdmin, async (req, res) => {
  try {
    const { title, category, client, tools, work_date, image, media_type, media_url, description } = req.body;
    await pool.query(
      'UPDATE tcma_works SET title=?, category=?, client=?, tools=?, work_date=?, image=?, media_type=?, media_url=?, description=? WHERE id=?',
      [title.trim(), category, client.trim(), tools.trim(), work_date.trim(), image.trim(), media_type || 'image', (media_url || '').trim(), description.trim(), req.params.id]
    );
    res.redirect('/admin?msg=Project+updated+successfully!');
  } catch (err) {
    res.redirect('/admin?msg=Edit+Error:+' + encodeURIComponent(err.message));
  }
});

app.post('/admin/works/delete/:id', requireAdmin, async (req, res) => {
  await pool.query('DELETE FROM tcma_works WHERE id = ?', [req.params.id]);
  res.redirect('/admin?msg=Work+deleted+permanently');
});

app.post('/admin/settings/bio', requireAdmin, async (req, res) => {
  try {
    const {
      brand, tagline, hero_badge, hero_title, hero_highlight,
      name, role, location, summary, skills,
      phone, whatsapp, email, insta, github, footer_about,
      logo_base64, logo_url, profile_base64, profile_url,
      qualifications_json, socials_json
    } = req.body;

    const [[current]] = await pool.query('SELECT logo_image, profile_image FROM tcma_settings WHERE id = 1');
    const finalLogo = (logo_base64 && logo_base64.trim()) || (logo_url && logo_url.trim()) || current?.logo_image || '';
    const finalProfile = (profile_base64 && profile_base64.trim()) || (profile_url && profile_url.trim()) || current?.profile_image || '';

    await pool.query(`
      UPDATE tcma_settings SET
        brand=?, tagline=?, hero_badge=?, hero_title=?, hero_highlight=?,
        name=?, role=?, location=?, summary=?, skills=?,
        phone=?, whatsapp=?, email=?, insta=?, github=?, footer_about=?,
        logo_image=?, profile_image=?, qualifications_json=?, socials_json=?
      WHERE id = 1
    `, [
      brand.trim(), tagline.trim(), hero_badge.trim(), hero_title.trim(), hero_highlight.trim(),
      name.trim(), role.trim(), location.trim(), summary.trim(), skills.trim(),
      phone.trim(), whatsapp.trim(), email.trim(), insta.trim(), github.trim(), footer_about.trim(),
      finalLogo, finalProfile,
      qualifications_json || '[]',
      socials_json || '[]'
    ]);

    res.redirect('/admin?msg=Qualifications,+Social+Profiles+and+Bio+details+saved!');
  } catch (err) {
    res.redirect('/admin?msg=Error:+' + encodeURIComponent(err.message));
  }
});

app.post('/admin/settings/account', requireAdmin, async (req, res) => {
  const { acc_holder, acc_bank, acc_number, acc_ifsc, acc_branch, acc_upi } = req.body;
  await pool.query(`
    UPDATE tcma_settings SET
      acc_holder=?, acc_bank=?, acc_number=?, acc_ifsc=?, acc_branch=?, acc_upi=?
    WHERE id = 1
  `, [acc_holder.trim().toUpperCase(), acc_bank.trim(), acc_number.trim(), acc_ifsc.trim().toUpperCase(), acc_branch.trim(), acc_upi.trim()]);
  res.redirect('/admin?msg=Bank+%26+UPI+details+updated!');
});

app.post('/admin/settings/password', requireAdmin, async (req, res) => {
  const { new_password } = req.body;
  if (new_password && new_password.trim().length >= 4) {
    await pool.query('UPDATE tcma_settings SET admin_pass = ? WHERE id = 1', [new_password.trim()]);
    return res.redirect('/admin?msg=Admin+password+updated!');
  }
  res.redirect('/admin?msg=Password+too+short');
});

// =====================================================================
// BILLING & INVOICE ROUTES (TiDB Cloud Powered)
// =====================================================================

app.get('/admin/billing', requireAdmin, async (req, res) => {
  const [[settings]] = await pool.query('SELECT * FROM tcma_settings WHERE id = 1');
  res.render('invoice', { settings });
});

app.get('/api/next-bill-no', requireAdminApi, async (req, res) => {
  try {
    const [[row]] = await pool.query('SELECT MAX(bill_no) AS maxNo FROM tcma_invoices');
    const nextNo = row && row.maxNo ? Number(row.maxNo) + 1 : 1001;
    const previewToken = Math.random().toString(36).substring(2, 8).toUpperCase();
    res.json({ nextBillNo: nextNo, token: previewToken });
  } catch (err) {
    res.json({ nextBillNo: 1001, token: 'TCMA01' });
  }
});

app.post('/api/invoices', requireAdminApi, async (req, res) => {
  const { billNo, customerName, date, subtotal, discount, payable, items, previewPosters, hdPosters } = req.body;
  try {
    const itemsList = items || [];
    const itemsSummary = itemsList.map(it => `${it.name} (${it.qty}x${it.rate})`).join(', ');
    const itemsJson = JSON.stringify(itemsList);

    const [[existing]] = await pool.query('SELECT access_token, poster_image, hd_posters_json FROM tcma_invoices WHERE bill_no = ?', [Number(billNo)]);
    const token = existing?.access_token || Math.random().toString(36).substring(2, 8).toUpperCase();

    const finalPreviewJson = Array.isArray(previewPosters) ? JSON.stringify(previewPosters) : (existing?.poster_image || '');
    const finalHdJson = Array.isArray(hdPosters) ? JSON.stringify(hdPosters) : (existing?.hd_posters_json || '');

    await pool.query(`
      INSERT INTO tcma_invoices (bill_no, access_token, customer_name, bill_date, items_json, items_summary, subtotal, discount, payable, poster_image, hd_posters_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        customer_name = VALUES(customer_name),
        bill_date = VALUES(bill_date),
        items_json = VALUES(items_json),
        items_summary = VALUES(items_summary),
        subtotal = VALUES(subtotal),
        discount = VALUES(discount),
        payable = VALUES(payable),
        poster_image = VALUES(poster_image),
        hd_posters_json = VALUES(hd_posters_json)
    `, [Number(billNo), token, customerName || 'Customer', date, itemsJson, itemsSummary, subtotal || 0, discount || 0, payable || 0, finalPreviewJson, finalHdJson]);

    // Auto-sync HD posters to Admin Drafts
    if (Array.isArray(hdPosters) && hdPosters.length > 0) {
      for (let i = 0; i < hdPosters.length; i++) {
        const workTitle = `${customerName || 'Client'} — Artwork #${i + 1} (Bill #${billNo})`;
        const [dup] = await pool.query('SELECT id FROM tcma_works WHERE title = ?', [workTitle]);
        if (dup.length === 0) {
          await pool.query(
            'INSERT INTO tcma_works (title, category, client, tools, work_date, image, images_json, description, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)',
            [workTitle, 'Posters', customerName || 'TCMA Client', 'Adobe Creative Suite', date, hdPosters[i], JSON.stringify([hdPosters[i]]), itemsSummary || 'Client custom design project']
          );
        }
      }
    }

    const fullClientId = `CID-2609-${billNo}-${token}`;
    res.json({ success: true, fullClientId, token });
  } catch (err) {
    console.error('Invoice Save Error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/invoices', requireAdminApi, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM tcma_invoices ORDER BY bill_no DESC');
    const formatted = rows.map(r => ({
      bill_no: r.bill_no,
      access_token: r.access_token || '',
      full_client_id: `CID-2609-${r.bill_no}-${r.access_token || ''}`,
      customer_name: r.customer_name,
      bill_date: r.bill_date,
      subtotal: Number(r.subtotal || 0),
      discount: Number(r.discount || 0),
      payable: Number(r.payable || 0),
      preview_posters: parseJsonArray(r.poster_image),
      hd_posters: parseJsonArray(r.hd_posters_json),
      itemsSummary: r.items_summary,
      items: parseJsonArray(r.items_json)
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: 'ഇൻവോയ്സ് ലിസ്റ്റ് ലഭ്യമായില്ല' });
  }
});

app.delete('/api/invoices/:billNo', requireAdminApi, async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM tcma_invoices WHERE bill_no = ?', [Number(req.params.billNo)]);
    if (result.affectedRows > 0) return res.json({ success: true });
    return res.status(404).json({ error: 'ബിൽ കണ്ടെത്താനായില്ല' });
  } catch (err) {
    res.status(500).json({ error: 'ഡിലീറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല' });
  }
});

app.get('/api/client-lookup/:cid', async (req, res) => {
  try {
    const raw = String(req.params.cid).trim().toUpperCase();
    const match = raw.match(/^CID-2609-(\d+)-([A-Z0-9]{6})$/);
    if (!match) {
      return res.status(400).json({ error: 'പൂർണ്ണമായ Secret Customer ID നൽകുക (ഉദാ: CID-2609-1001-XXXXXX)' });
    }

    const billNo = Number(match[1]);
    const token = match[2];

    const [[invoice]] = await pool.query(
      'SELECT * FROM tcma_invoices WHERE bill_no = ? AND access_token = ?',
      [billNo, token]
    );
    if (!invoice) {
      return res.status(404).json({ error: 'Customer ID അല്ലെങ്കിൽ Security Key തെറ്റാണ്!' });
    }

    const [[settings]] = await pool.query('SELECT brand, acc_upi FROM tcma_settings WHERE id = 1');

    res.json({
      bill_no: invoice.bill_no,
      customer_id: `CID-2609-${invoice.bill_no}-${invoice.access_token}`,
      customer_name: invoice.customer_name,
      bill_date: invoice.bill_date,
      items: parseJsonArray(invoice.items_json),
      subtotal: Number(invoice.subtotal || 0),
      discount: Number(invoice.discount || 0),
      payable: Number(invoice.payable || 0),
      preview_posters: parseJsonArray(invoice.poster_image),
      upi_id: settings?.acc_upi || '',
      brand: settings?.brand || 'TCMA DESIGNS'
    });
  } catch (err) {
    res.status(500).json({ error: 'Lookup error: ' + err.message });
  }
});

initDB().then(() => {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`🚀 TCMA Portfolio & Billing running on http://localhost:${PORT}`));
});