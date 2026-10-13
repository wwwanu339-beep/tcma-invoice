const express = require('express');
const path = require('path');
const { 
  addInvoiceToSheet, 
  getAllInvoicesFromSheet, 
  deleteInvoiceFromSheet,
  getNextBillNoFromSheet 
} = require('./sheets');

const app = express();
const PORT = process.env.PORT || 3000;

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

// 0. NEXT BILL NUMBER API (പേജ് ഓപ്പൺ ചെയ്യുമ്പോൾ ഗൂഗിൾ ഷീറ്റിലെ അടുത്ത ബിൽ നമ്പർ കിട്ടാൻ)
app.get('/api/next-bill-no', async (req, res) => {
  try {
    const nextNo = await getNextBillNoFromSheet();
    res.json({ nextBillNo: nextNo });
  } catch (err) {
    console.error("Next Bill No Error:", err);
    res.json({ nextBillNo: 1001 });
  }
});

// 1. SAVE / UPDATE INVOICE TO GOOGLE SHEET
app.post('/api/invoices', async (req, res) => {
  console.log("ഡാറ്റ സെർവറിൽ എത്തി:", req.body);
  const { billNo, customerName, date, subtotal, discount, payable, items } = req.body;

  try {
    const itemsSummary = (items || []).map(it => `${it.name} (${it.qty}x${it.rate})`).join(', ');

    await addInvoiceToSheet({
      'Invoice No': String(billNo),
      'Customer Name': customerName,
      'Date': date,
      'Items Summary': itemsSummary,
      'Subtotal': subtotal || 0,
      'Discount': discount || 0,
      'Total Amount': payable || 0,
      'Status': 'Saved'
    });

    console.log("✅ Google Sheet-ലേക്ക് വിജയകരമായി സേവ് ആയി!");

    // ഷീറ്റിൽ നിന്ന് ഏറ്റവും പുതിയ അടുത്ത നമ്പർ എടുക്കുന്നു (അല്ലെങ്കിൽ നിലവിലെ നമ്പർ + 1)
    let nextBill = Number(billNo) + 1;
    try {
      nextBill = await getNextBillNoFromSheet();
    } catch (e) {}

    // റെസ്‌പോൺസിൽ അടുത്ത ബിൽ നമ്പർ കൂടി നൽകുന്നു
    res.json({ 
      success: true, 
      message: "Saved successfully", 
      nextBillNo: nextBill 
    });

  } catch (sheetErr) {
    console.error("❌ Google Sheet Save Error:", sheetErr);
    res.status(500).json({ error: "ഷീറ്റിലേക്ക് സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല" });
  }
});

// 2. FETCH ALL INVOICES FROM GOOGLE SHEET
app.get('/api/invoices', async (req, res) => {
  try {
    const invoices = await getAllInvoicesFromSheet();
    res.json(invoices);
  } catch (err) {
    console.error("❌ Fetch Invoices Error:", err);
    res.status(500).json({ error: "ഇൻവോയ്സ് വിവരങ്ങൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല" });
  }
});

// 3. DELETE INVOICE FROM GOOGLE SHEET
app.delete('/api/invoices/:billNo', async (req, res) => {
  try {
    const success = await deleteInvoiceFromSheet(req.params.billNo);
    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "ബിൽ നമ്പർ കണ്ടെത്താനായില്ല" });
    }
  } catch (err) {
    console.error("❌ Delete Invoice Error:", err);
    res.status(500).json({ error: "ഡിലീറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല" });
  }
});

// Listen Port
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
