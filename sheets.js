const { GoogleSpreadsheet } = require('google-spreadsheet');
const { JWT } = require('google-auth-library');

// sheets.js-ൽ credentials ലോഡ് ചെയ്യുന്ന ഭാഗം:
let creds;
if (process.env.GOOGLE_SERVICE_ACCOUNT_KEY) {
  // Render-ലെ Environment Variable-ൽ നിന്ന് കീ എടുക്കുന്നു
  creds = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY);
} else {
  // ലോക്കൽ കമ്പ്യൂട്ടറിൽ പ്രവർത്തിക്കാൻ
  creds = require('./credentials.json');
}

// Google Sheet ID
const SPREADSHEET_ID = '13d2GM4svwbTwiYklbSb-jq94hpewPJ6mXqqb5l5p1GU';

const serviceAccountAuth = new JWT({
  email: creds.client_email,
  key: creds.private_key,
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

const doc = new GoogleSpreadsheet(SPREADSHEET_ID, serviceAccountAuth);

// 1. ഇൻവോയ്സ് ആഡ് ചെയ്യാനും ഒരേ ബിൽ നമ്പർ ആണെങ്കിൽ അപ്ഡേറ്റ് ചെയ്യാനും
async function addInvoiceToSheet(invoiceData) {
  await doc.loadInfo();
  const sheet = doc.sheetsByIndex[0];
  const rows = await sheet.getRows();

  const targetBillNo = String(invoiceData['Invoice No']).trim();
  const existingRow = rows.find(r => String(r.get('Invoice No')).trim() === targetBillNo);

  if (existingRow) {
    existingRow.set('Customer Name', invoiceData['Customer Name']);
    existingRow.set('Date', invoiceData['Date']);
    existingRow.set('Items Summary', invoiceData['Items Summary']);
    existingRow.set('Subtotal', invoiceData['Subtotal']);
    existingRow.set('Discount', invoiceData['Discount']);
    existingRow.set('Total Amount', invoiceData['Total Amount']);
    existingRow.set('Status', invoiceData['Status'] || 'Updated');

    await existingRow.save();
    console.log(`Invoice #${targetBillNo} Google Sheet-ൽ വിജയകരമായി അപ്‌ഡേറ്റ് ചെയ്തു!`);
  } else {
    await sheet.addRow(invoiceData);
    console.log(`പുതിയ Invoice #${targetBillNo} Google Sheet-ലേക്ക് ചേർത്തു!`);
  }
}

// 2. എല്ലാ ഇൻവോയ്സുകളും വായിച്ചെടുക്കുക
async function getAllInvoicesFromSheet() {
  await doc.loadInfo();
  const sheet = doc.sheetsByIndex[0];
  const rows = await sheet.getRows();

  return rows.map(row => ({
    bill_no: row.get('Invoice No'),
    customer_name: row.get('Customer Name'),
    bill_date: row.get('Date'),
    payable: row.get('Total Amount'),
    itemsSummary: row.get('Items Summary'),
    items: []
  })).reverse();
}

// 3. ഒരു ഇൻവോയ്സ് ഡിലീറ്റ് ചെയ്യുക
async function deleteInvoiceFromSheet(billNo) {
  try {
    await doc.loadInfo();
    const sheet = doc.sheetsByIndex[0];
    const rows = await sheet.getRows();
    
    const searchNo = String(billNo).replace(/[^0-9]/g, '').trim();

    const rowToDelete = rows.find(r => {
      const rowVal = String(r.get('Invoice No') || '').replace(/[^0-9]/g, '').trim();
      return rowVal === searchNo;
    });

    if (rowToDelete) {
      await rowToDelete.delete();
      console.log(`✅ Invoice #${searchNo} വിജയകരമായി ഡിലീറ്റ് ചെയ്തു!`);
      return true;
    } else {
      console.log(`❌ Invoice #${searchNo} ഷീറ്റിൽ കണ്ടെത്താൻ കഴിഞ്ഞില്ല!`);
      return false;
    }
  } catch (err) {
    console.error("Delete Error in Sheet:", err);
    throw err;
  }
}

// 4. ഗൂഗിൾ ഷീറ്റിലെ അവസാന ബിൽ നമ്പർ നോക്കി അടുത്ത നമ്പർ കണ്ടെത്താൻ (പുതിയത്)
async function getNextBillNoFromSheet() {
  try {
    await doc.loadInfo();
    const sheet = doc.sheetsByIndex[0];
    const rows = await sheet.getRows();

    if (!rows || rows.length === 0) {
      return 1001;
    }

    // ഷീറ്റിലുള്ളതിൽ ഏറ്റവും വലിയ ബിൽ നമ്പർ കണ്ടെത്തുന്നു
    let maxNo = 1000;
    rows.forEach(row => {
      const val = row.get('Invoice No');
      const num = parseInt(String(val).replace(/[^0-9]/g, ''));
      if (!isNaN(num) && num > maxNo) {
        maxNo = num;
      }
    });

    return maxNo + 1;
  } catch (err) {
    console.error("Error in getNextBillNoFromSheet:", err);
    return 1001;
  }
}

module.exports = {
  addInvoiceToSheet,
  getAllInvoicesFromSheet,
  deleteInvoiceFromSheet,
  getNextBillNoFromSheet // ഇവിടെ എക്സ്പോർട്ട് ചെയ്തു
};
