const { GoogleSpreadsheet } = require('google-spreadsheet');
const { JWT } = require('google-auth-library');
const creds = require('./credentials.json');

// നിങ്ങളുടെ Google Sheet ID ഇവിടെ നൽകുക
const SPREADSHEET_ID = '13d2GM4svwbTwiYklbSb-jq94hpewPJ6mXqqb5l5p1GU';

const serviceAccountAuth = new JWT({
  email: creds.client_email,
  key: creds.private_key,
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

const doc = new GoogleSpreadsheet(SPREADSHEET_ID, serviceAccountAuth);

// 1. ഇൻവോയ്സ് ആഡ് ചെയ്യുക
// ഇൻവോയ്സ് ആഡ് ചെയ്യാനും (Add) ഒരേ ബിൽ നമ്പർ ആണെങ്കിൽ അപ്ഡേറ്റ് ചെയ്യാനും (Update)
async function addInvoiceToSheet(invoiceData) {
  await doc.loadInfo();
  const sheet = doc.sheetsByIndex[0];
  const rows = await sheet.getRows();

  // ഒരേ Invoice No ഉള്ള വരി ഷീറ്റിൽ ഉണ്ടോ എന്ന് നോക്കുന്നു
  const targetBillNo = String(invoiceData['Invoice No']).trim();
  const existingRow = rows.find(r => String(r.get('Invoice No')).trim() === targetBillNo);

  if (existingRow) {
    // 1. പഴയ ബിൽ നമ്പർ ആണെങ്കിൽ അതേ വരി അപ്ഡേറ്റ് ചെയ്യുന്നു
    existingRow.set('Customer Name', invoiceData['Customer Name']);
    existingRow.set('Date', invoiceData['Date']);
    existingRow.set('Items Summary', invoiceData['Items Summary']);
    existingRow.set('Subtotal', invoiceData['Subtotal']);
    existingRow.set('Discount', invoiceData['Discount']);
    existingRow.set('Total Amount', invoiceData['Total Amount']);
    existingRow.set('Status', invoiceData['Status'] || 'Updated');

    await existingRow.save(); // മാറ്റങ്ങൾ ഷീറ്റിൽ സേവ് ചെയ്യുന്നു
    console.log(`Invoice #${targetBillNo} Google Sheet-ൽ വിജയകരമായി അപ്‌ഡേറ്റ് ചെയ്തു!`);
  } else {
    // 2. പുതിയ ബിൽ നമ്പർ ആണെങ്കിൽ പുതിയ വരിയായി ചേർക്കുന്നു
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
// 3. Oru invoice Sheet-l ninnu delete cheyyan
// 3. ബിൽ ഡിലീറ്റ് ചെയ്യാൻ
async function deleteInvoiceFromSheet(billNo) {
  try {
    await doc.loadInfo();
    const sheet = doc.sheetsByIndex[0];
    const rows = await sheet.getRows();
    
    const searchNo = String(billNo).replace(/[^0-9]/g, '').trim(); // ചിഹ്നങ്ങളോ സ്പേസോ ഒഴിവാക്കുന്നു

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

module.exports = {
  addInvoiceToSheet,
  getAllInvoicesFromSheet,
  deleteInvoiceFromSheet
};