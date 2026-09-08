// Global Configuration
const UPI_ID = "wwwanu339-1@okhdfcbank"; 

let billNo = 1001;
try {
  const savedBillNo = localStorage.getItem("tcma_bill_no");
  if (savedBillNo) billNo = parseInt(savedBillNo);
} catch (e) {
  console.log("LocalStorage access issue");
}

let items = [];
let fetchedBills = [];

// 1. തീയതിയും ഇൻവോയ്സ് നമ്പറും അപ്ഡേറ്റ് ചെയ്യാൻ
function updateDetails(customDate = null) {
  let dateFormatted = customDate;
  const today = new Date();
  const d = String(today.getDate()).padStart(2, '0');
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const y = today.getFullYear();

  if (!dateFormatted) {
    dateFormatted = `${d}/${m}/${y}`;
  }

  const dateElem = document.getElementById("out-date");
  const billElem = document.getElementById("out-bill-no");
  const cidElem = document.getElementById("out-cust-id");

  if (dateElem) dateElem.innerText = dateFormatted;
  if (billElem) billElem.innerText = billNo;
  if (cidElem) cidElem.innerText = `CID-${String(y).slice(-2)}${m}-${billNo}`;
}

// 2. UPI QR കോഡ് തയ്യാറാക്കാൻ (HTML ലെ id="upi-qr" കൃത്യമായി ബന്ധിപ്പിച്ചു)
// 2. UPI QR കോഡും ക്ലിക്കബിൾ ലിങ്കും തയ്യാറാക്കാൻ
// ആഗോള വേരിയബിൾ ആയി ലിങ്ക് സൂക്ഷിക്കാൻ
let currentUpiUrl = "";

// 2. UPI QR കോഡ് തയ്യാറാക്കാനും ലിങ്ക് സേവ് ചെയ്യാനും
// 2. UPI QR കോഡും ഡയറക്റ്റ് ലിങ്കും തയ്യാറാക്കാൻ
function generateQRCode(amount) {
  const qrImg = document.getElementById("upi-qr");
  const qrLink = document.getElementById("upi-link");
  const qrText = document.getElementById("qr-payable-text");
  
  const amtNum = parseFloat(amount) || 0;
  if (qrText) qrText.innerText = `₹${amtNum.toFixed(2)}/-`;

  const payeeName = "TCMA DESIGNS";
  
  // GPay, PhonePe എന്നിവ നേരിട്ട് തുറക്കാനുള്ള ലിങ്ക്
  const upiUrl = `upi://pay?pa=${UPI_ID}&pn=${encodeURIComponent(payeeName)}&am=${amtNum.toFixed(2)}&cu=INR&tn=Bill%20${billNo}`;
  
  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&margin=0&data=${encodeURIComponent(upiUrl)}`;

  if (qrImg) {
    qrImg.src = qrApiUrl;
  }
  
  // PDF-ലും വെബ്സൈറ്റിലും ക്ലിക്ക് ചെയ്യുമ്പോൾ തുറക്കാനായി ലിങ്ക് സെറ്റ് ചെയ്യുന്നു
  if (qrLink) {
    qrLink.href = upiUrl;
  }
}
// ക്യുആർ കോഡിൽ തൊടുമ്പോൾ നേരിട്ട് GPay / PhonePe തുറക്കാൻ
function openUpiApp() {
  if (currentUpiUrl) {
    window.location.href = currentUpiUrl;
  } else {
    alert("ദയവായി തുക നൽകുക!");
  }
}
// 3. തുക കണക്കാക്കാനും സ്ക്രീൻ അപ്ഡേറ്റ് ചെയ്യാനും
function calculateTotals() {
  let subtotal = 0;
  items.forEach(it => {
    subtotal += Number(it.qty) * Number(it.rate);
  });

  const discInput = document.getElementById("in-discount");
  const discount = discInput ? (parseFloat(discInput.value) || 0) : 0;
  const payable = Math.max(0, subtotal - discount);

  const subElem = document.getElementById("out-total");
  const discElem = document.getElementById("out-discount");
  const payElem = document.getElementById("out-payable");

  if (subElem) subElem.innerText = `${subtotal.toFixed(2)}/-`;
  if (discElem) discElem.innerText = `${discount.toFixed(2)}/-`;
  if (payElem) payElem.innerText = `${payable.toFixed(2)}/-`;

  // ക്യുആർ കോഡ് തുകയ്ക്കനുസരിച്ച് അപ്ഡേറ്റ് ചെയ്യുന്നു
  generateQRCode(payable);
}

// 4. ടേബിൾ റെൻഡർ ചെയ്യാനും ഇൻലൈൻ എഡിറ്റിംഗിനും (id="items-body" എന്ന് തിരുത്തി)
function renderTable() {
  const tbody = document.getElementById("items-body");
  if (!tbody) return;
  tbody.innerHTML = "";

  items.forEach((item, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td contenteditable="true" onblur="updateInlineItem(${index}, 'name', this.innerText)" style="cursor: text;">${item.name}</td>
      <td contenteditable="true" onblur="updateInlineItem(${index}, 'qty', this.innerText)" style="text-align: center; cursor: text;">${item.qty}</td>
      <td contenteditable="true" onblur="updateInlineItem(${index}, 'rate', this.innerText)" style="text-align: right; cursor: text;">${item.rate}</td>
      <td style="text-align: right; font-weight: 600;">₹${(Number(item.qty) * Number(item.rate)).toFixed(2)}</td>
      <td class="no-print" style="text-align: center; width: 30px;">
        <button type="button" onclick="removeInlineItem(${index})" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 14px; font-weight: bold;">✕</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  calculateTotals();
}

function updateInlineItem(index, field, value) {
  if (field === 'qty' || field === 'rate') {
    const num = parseFloat(value) || 0;
    items[index][field] = num;
  } else {
    items[index][field] = value.trim();
  }
  renderTable();
}

function removeInlineItem(index) {
  items.splice(index, 1);
  renderTable();
}

function addItem() {
  const nameInput = document.getElementById("in-item-name");
  const qtyInput = document.getElementById("in-item-qty");
  const rateInput = document.getElementById("in-item-rate");

  const name = nameInput ? nameInput.value.trim() : "";
  const qty = qtyInput ? (parseFloat(qtyInput.value) || 1) : 1;
  const rate = rateInput ? (parseFloat(rateInput.value) || 0) : 0;

  if (!name) {
    alert("ദയവായി ഐറ്റത്തിന്റെ പേര് നൽകുക!");
    return;
  }

  items.push({ name, qty, rate });
  if (nameInput) nameInput.value = "";
  if (qtyInput) qtyInput.value = "1";
  if (rateInput) rateInput.value = "100";
  nameInput.focus();

  renderTable();
}

// കസ്റ്റമറുടെ പേര് ടൈപ്പ് ചെയ്യുമ്പോൾ പ്രിവ്യൂവിൽ തത്സമയം വരാൻ
const custInputEl = document.getElementById("in-cust-name");
if (custInputEl) {
  custInputEl.addEventListener("input", function() {
    const outCust = document.getElementById("out-cust-name");
    if (outCust) outCust.innerText = this.value.trim() || "Customer Name";
  });
}

// ഡിസ്കൗണ്ട് ടൈപ്പ് ചെയ്യുമ്പോൾ കാൽക്കുലേറ്റ് ചെയ്യാൻ
const discInputEl = document.getElementById("in-discount");
if (discInputEl) {
  discInputEl.addEventListener("input", calculateTotals);
}

function nextInvoice() {
  billNo++;
  try {
    localStorage.setItem("tcma_bill_no", billNo);
  } catch (e) {}

  items = [];
  
  const custInput = document.getElementById("in-cust-name");
  const discInput = document.getElementById("in-discount");
  const outCust = document.getElementById("out-cust-name");
  
  if (custInput) custInput.value = "";
  if (discInput) discInput.value = 0;
  if (outCust) outCust.innerText = "Customer Name";

  updateDetails();
  renderTable();
}

// 5. ബിൽ ഡാറ്റാബേസിലേക്ക് സേവ് ചെയ്യാൻ
async function saveCurrentInvoice() {
  const custName = document.getElementById("in-cust-name").value.trim() || "Customer Name";
  const discount = parseFloat(document.getElementById("in-discount").value) || 0;
  
  const today = new Date();
  const d = String(today.getDate()).padStart(2, '0');
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const y = today.getFullYear();
  const dateFormatted = `${d}/${m}/${y}`;

  let subtotal = 0;
  items.forEach(it => { subtotal += Number(it.qty) * Number(it.rate); });
  const payable = Math.max(0, subtotal - discount);

  const payload = {
    billNo: billNo,
    customerName: custName,
    date: dateFormatted,
    subtotal: subtotal,
    discount: discount,
    payable: payable,
    items: items
  };

  try {
    const res = await fetch('/api/invoices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const result = await res.json();
    if (res.ok) {
      alert(`Bill #${billNo} ഡാറ്റാബേസിൽ സേവ് ചെയ്തു!`);
    } else {
      alert("സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല: " + (result.error || "Server Error"));
    }
  } catch (err) {
    console.error("Save error:", err);
    alert("കണക്ഷൻ എറർ!");
  }
}

// 6. ഡാറ്റാബേസിൽ നിന്ന് എല്ലാ ബില്ലുകളും കാണാൻ
async function openBillsModal() {
  const modal = document.getElementById("bills-modal");
  const container = document.getElementById("full-bills-container");
  if (!modal || !container) return;

  container.innerHTML = "<p style='text-align: center; color: #64748b; padding: 20px;'>ഡാറ്റ ലോഡ് ചെയ്യുന്നു...</p>";
  modal.style.display = "flex";

  try {
    const res = await fetch('/api/invoices');
    fetchedBills = await res.json();

    if (!fetchedBills || fetchedBills.length === 0) {
      container.innerHTML = "<p style='text-align: center; color: #64748b; padding: 20px;'>ഡാറ്റാബേസിൽ ബില്ലുകളൊന്നും ലഭ്യമല്ല.</p>";
      return;
    }

    let html = "";
    fetchedBills.forEach((b, index) => {
      let bItems = [];
      try {
        bItems = typeof b.items === 'string' ? JSON.parse(b.items) : (b.items || []);
      } catch (e) {
        bItems = [];
      }

      let itemRows = "";
      bItems.forEach((it, idx) => {
        if (it && (it.name || it.item_name)) {
          const itName = it.name || it.item_name;
          itemRows += `
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 6px 8px;">${idx + 1}. ${itName}</td>
              <td style="padding: 6px 8px; text-align: center;">${it.qty}</td>
              <td style="padding: 6px 8px; text-align: right;">₹${it.rate}/-</td>
              <td style="padding: 6px 8px; text-align: right; font-weight: bold;">₹${it.total || (Number(it.qty) * Number(it.rate))}/-</td>
            </tr>
          `;
        }
      });

      html += `
        <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 12px; background: #f8fafc; margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div>
              <strong style="font-size: 15px; color: #0284c7;">Bill #${b.bill_no}</strong> 
              <span style="font-size: 12px; color: #64748b; margin-left: 10px;">Date: ${b.bill_date}</span>
              <div style="font-weight: 700; color: #0f172a; margin-top: 2px;">Customer: ${b.customer_name}</div>
            </div>
            <div>
              <button type="button" onclick="loadInvoiceByIndex(${index})" style="background: #10b981; color: #fff; padding: 6px 12px; border: none; border-radius: 4px; cursor: pointer; margin-right: 6px;">Edit / Open</button>
              <button type="button" onclick="deleteInvoiceFromDB(${b.bill_no})" style="background: #ef4444; color: #fff; padding: 6px 12px; border: none; border-radius: 4px; cursor: pointer;">Delete</button>
            </div>
          </div>

          <table style="width: 100%; border-collapse: collapse; background: #fff; font-size: 12px; margin-bottom: 8px;">
            <thead>
              <tr style="background: #e2e8f0; text-align: left;">
                <th style="padding: 6px 8px;">Item</th>
                <th style="padding: 6px 8px; text-align: center;">Qty</th>
                <th style="padding: 6px 8px; text-align: right;">Rate</th>
                <th style="padding: 6px 8px; text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>

          <div style="text-align: right; font-size: 12px; color: #334155;">
            <span>Subtotal: ₹${b.subtotal}/-</span> | 
            <span>Discount: ₹${b.discount}/-</span> | 
            <strong style="font-size: 14px; color: #16a34a;">Payable: ₹${b.payable}/-</strong>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  } catch (err) {
    console.error("Fetch bills error:", err);
    container.innerHTML = "<p style='text-align: center; color: #ef4444; padding: 20px;'>ഡാറ്റ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല!</p>";
  }
}

function closeBillsModal() {
  const modal = document.getElementById("bills-modal");
  if (modal) modal.style.display = "none";
}

// 7. ബിൽ എഡിറ്റ് ചെയ്യാൻ തിരികെ ലോഡ് ചെയ്യുന്നു (Main Screen-ലേക്ക് തത്സമയം വരുന്നു)
function loadInvoiceByIndex(index) {
  try {
    const b = fetchedBills[index];
    if (!b) return;

    billNo = b.bill_no;
    
    let rawItems = b.items;
    if (typeof rawItems === 'string') {
      try {
        rawItems = JSON.parse(rawItems);
      } catch(e) {
        rawItems = [];
      }
    }

    if (Array.isArray(rawItems)) {
      items = rawItems.filter(i => i && (i.name || i.item_name)).map(i => ({
        name: i.name || i.item_name,
        qty: parseFloat(i.qty) || 1,
        rate: parseFloat(i.rate) || 0
      }));
    } else {
      items = [];
    }

    // ഇൻപുട്ടുകളും സ്ക്രീൻ പ്രിവ്യൂവും ഫിൽ ചെയ്യൽ
    const custInput = document.getElementById("in-cust-name");
    const discInput = document.getElementById("in-discount");
    const outCust = document.getElementById("out-cust-name");

    if (custInput) custInput.value = b.customer_name || "";
    if (discInput) discInput.value = b.discount || 0;
    if (outCust) outCust.innerText = b.customer_name || "Customer Name";

    updateDetails(b.bill_date);
    renderTable();
    closeBillsModal();
  } catch (err) {
    console.error("Edit click error:", err);
    alert("ബിൽ ലോഡ് ചെയ്യുന്നതിൽ തകരാർ: " + err.message);
  }
}

// 8. ഡിലീറ്റ് ചെയ്യാൻ
async function deleteInvoiceFromDB(targetBillNo) {
  if (!confirm(`Bill #${targetBillNo} ഡാറ്റാബേസിൽ നിന്ന് പൂർണ്ണമായി ഡിലീറ്റ് ചെയ്യണോ?`)) return;

  try {
    const res = await fetch(`/api/invoices/${targetBillNo}`, { method: 'DELETE' });
    if (res.ok) {
      openBillsModal();
    } else {
      alert("ഡിലീറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല!");
    }
  } catch (err) {
    console.error("Delete error:", err);
    alert("കണക്ഷൻ തകരാർ!");
  }
}

// വിൻഡോ ഓപ്പൺ ചെയ്യുമ്പോൾ ഡേറ്റും ക്യുആറും റെഡിയാക്കുക
window.onload = function() {
  updateDetails();
  renderTable();
};