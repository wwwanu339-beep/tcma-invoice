const express = require('express');
const mysql = require('mysql2');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// MySQL Connection
const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 12553,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: { rejectUnauthorized: false }, // Aiven കണക്ഷന് ഇത് നിർബന്ധമാണ്
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Middleware
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Home Route
app.get('/', (req, res) => {
  res.render('invoice');
});

// 1. SAVE / UPDATE INVOICE
app.post('/api/invoices', (req, res) => {
  console.log("ഡാറ്റ സെർവറിൽ എത്തി:", req.body);
  const { billNo, customerName, date, subtotal, discount, payable, items } = req.body;

  const invSql = `
    INSERT INTO invoices (bill_no, customer_name, bill_date, subtotal, discount, payable)
    VALUES (?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
    customer_name = VALUES(customer_name),
    bill_date = VALUES(bill_date),
    subtotal = VALUES(subtotal),
    discount = VALUES(discount),
    payable = VALUES(payable)
  `;

  db.query(invSql, [billNo, customerName, date, subtotal, discount, payable], (err) => {
    if (err) {
      console.error("Invoices Table Error:", err);
      return res.status(500).json({ error: err.message });
    }

    db.query('DELETE FROM invoice_items WHERE bill_no = ?', [billNo], (err) => {
      if (err) {
        console.error("Items Delete Error:", err);
        return res.status(500).json({ error: err.message });
      }

      if (!items || items.length === 0) return res.json({ success: true });

      const itemRows = items.map(it => [
        billNo,
        it.name,
        it.qty,
        it.rate,
        Number(it.qty) * Number(it.rate)
      ]);

      const itemsSql = 'INSERT INTO invoice_items (bill_no, item_name, qty, rate, total) VALUES ?';
      db.query(itemsSql, [itemRows], (err) => {
        if (err) {
          console.error("Items Insert Error:", err);
          return res.status(500).json({ error: err.message });
        }
        res.json({ success: true });
      });
    });
  });
});

// 2. FETCH ALL INVOICES
// 2. FETCH ALL INVOICES
app.get('/api/invoices', (req, res) => {
  const invSql = 'SELECT * FROM invoices ORDER BY bill_no DESC';

  db.query(invSql, (err, invoices) => {
    if (err) {
      console.error("❌ Invoices Table Error:", err.message);
      return res.status(500).json({ error: err.message });
    }

    if (!invoices || invoices.length === 0) {
      return res.json([]);
    }

    const itemsSql = 'SELECT * FROM invoice_items';
    db.query(itemsSql, (err, items) => {
      if (err) {
        console.error("❌ Invoice Items Table Error:", err.message);
        return res.status(500).json({ error: err.message });
      }

      const combined = invoices.map(inv => {
        const billItems = items
          .filter(it => it.bill_no === inv.bill_no)
          .map(it => ({
            name: it.item_name,
            qty: it.qty,
            rate: it.rate,
            total: it.total
          }));
        return { ...inv, items: billItems };
      });

      res.json(combined);
    });
  });
});

// 3. DELETE INVOICE
app.delete('/api/invoices/:billNo', (req, res) => {
  db.query('DELETE FROM invoices WHERE bill_no = ?', [req.params.billNo], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// Listen Port (എല്ലാ റൂട്ടുകൾക്കും ശേഷമേ ഇത് വരാവൂ)
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});