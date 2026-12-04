// Global Configuration
const UPI_ID = "wwwanu339-1@okhdfcbank"; 

let billNo = 1001;
try {
  const savedBillNo = localStorage.getItem("tcma_bill_no");
  if (savedBillNo && !isNaN(parseInt(savedBillNo))) {
    billNo = parseInt(savedBillNo);
  }
} catch (e) {
  console.log("LocalStorage access issue");
}

let items = [];
let fetchedBills = [];
let currentUpiUrl = "";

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

  if (!billNo || isNaN(billNo)) {
    const saved = localStorage.getItem("tcma_bill_no");
    billNo = (saved && !isNaN(parseInt(saved))) ? parseInt(saved) : 1001;
  }

  const dateElem = document.getElementById("out-date");
  const billElem = document.getElementById("out-bill-no");
  const cidElem = document.getElementById("out-cust-id");

  if (dateElem) dateElem.innerText = dateFormatted;
  if (billElem) billElem.innerText = billNo;
  if (cidElem) cidElem.innerText = `CID-${String(y).slice(-2)}${m}-${billNo}`;
}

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
  currentUpiUrl = upiUrl; // ആഗോള വേരിയബിളിലേക്ക് സേവ് ചെയ്യുന്നു
  
  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&margin=0&data=${encodeURIComponent(upiUrl)}`;

  if (qrImg) {
    qrImg.src = qrApiUrl;
  }
  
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

  generateQRCode(payable);
}

// 4. ടേബിൾ റെൻഡർ ചെയ്യാനും ഇൻലൈൻ എഡിറ്റിംഗിനും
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

// 5. ബിൽ Google Sheet-ലേക്ക് സേവ് ചെയ്യാൻ
// 5. ബിൽ Google Sheet-ലേക്ക് സേവ് ചെയ്യാനും അടുത്ത ബിൽ നമ്പർ ഓട്ടോമാറ്റിക് ആയി വരാനും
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
      alert(`Bill #${billNo} സേവ് ചെയ്തു!`);

      // --- ഓട്ടോമാറ്റിക് ആയി അടുത്ത ബില്ലിലേക്ക് മാറുന്ന ഭാഗം ---
      // 1. സെർവറിൽ നിന്ന് അടുത്ത നമ്പർ കിട്ടിയിട്ടുണ്ടെങ്കിൽ അത് എടുക്കുക, ഇല്ലെങ്കിൽ 1 കൂട്ടുക
      if (result.nextBillNo) {
        billNo = parseInt(result.nextBillNo);
      } else {
        billNo = parseInt(billNo) + 1;
      }
      
      // 2. പുതിയ ബിൽ നമ്പർ LocalStorage-ൽ അപ്‌ഡേറ്റ് ചെയ്യുക
      localStorage.setItem("tcma_bill_no", billNo);

      // 3. ഫോമും ഐറ്റങ്ങളും ക്ലിയർ ചെയ്യുക
      items = [];
      const custInput = document.getElementById("in-cust-name");
      const discInput = document.getElementById("in-discount");
      const outCust = document.getElementById("out-cust-name");
      
      if (custInput) custInput.value = "";
      if (discInput) discInput.value = 0;
      if (outCust) outCust.innerText = "Customer Name";

      // 4. സ്ക്രീനിലെ ഇൻവോയ്സ് നമ്പറും തീയതിയും ടേബിളും പുതുക്കുക
      updateDetails();
      renderTable();

    } else {
      alert("സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല: " + (result.error || "Server Error"));
    }
  } catch (err) {
    console.error("Save error:", err);
    alert("കണക്ഷൻ എറർ!");
  }
}

// 6. എല്ലാ ബില്ലുകളും മോഡലിൽ കാണാൻ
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
      container.innerHTML = "<p style='text-align: center; color: #64748b; padding: 20px;'>ബില്ലുകളൊന്നും ലഭ്യമല്ല.</p>";
      return;
    }

    let html = "";
    fetchedBills.forEach((b, index) => {
      let bItems = [];
      if (Array.isArray(b.items) && b.items.length > 0) {
        bItems = b.items;
      } else if (b.itemsSummary) {
        const parts = b.itemsSummary.split(',');
        parts.forEach(p => {
          const match = p.trim().match(/^(.*?)\s*\(([\d\.]+)\s*[xX]\s*₹?([\d\.]+)\)/);
          if (match) {
            bItems.push({
              name: match[1].trim(),
              qty: match[2],
              rate: match[3],
              total: Number(match[2]) * Number(match[3])
            });
          } else if (p.trim()) {
            bItems.push({ name: p.trim(), qty: 1, rate: 0, total: 0 });
          }
        });
      }

      let itemRows = "";
      bItems.forEach((it, idx) => {
        itemRows += `
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 8px;">${idx + 1}. ${it.name || ''}</td>
            <td style="padding: 6px 8px; text-align: center;">${it.qty || 1}</td>
            <td style="padding: 6px 8px; text-align: right;">₹${it.rate || 0}/-</td>
            <td style="padding: 6px 8px; text-align: right; font-weight: bold;">₹${it.total || (Number(it.qty) * Number(it.rate))}/-</td>
          </tr>
        `;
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
              <button type="button" onclick="deleteInvoiceFromDB('${b.bill_no}')" style="background: #ef4444; color: #fff; padding: 6px 12px; border: none; border-radius: 4px; cursor: pointer;">Delete</button>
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
            <span>Subtotal: ₹${b.subtotal || 0}/-</span> | 
            <span>Discount: ₹${b.discount || 0}/-</span> | 
            <strong style="font-size: 14px; color: #16a34a;">Payable: ₹${b.payable || 0}/-</strong>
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

// 7. ബിൽ എഡിറ്റ് ചെയ്യാൻ തിരികെ സ്ക്രീനിലേക്ക് ലോഡ് ചെയ്യുന്നു
function loadInvoiceByIndex(index) {
  try {
    const b = fetchedBills[index];
    if (!b) return;

    // ബിൽ നമ്പർ ശരിയായി സജ്ജീകരിക്കുന്നു
    const parsedNo = parseInt(b.bill_no);
    billNo = !isNaN(parsedNo) ? parsedNo : b.bill_no;

    let parsedItems = [];
    if (Array.isArray(b.items) && b.items.length > 0) {
      parsedItems = b.items.map(i => ({
        name: i.name || i.item_name,
        qty: parseFloat(i.qty) || 1,
        rate: parseFloat(i.rate) || 0
      }));
    } else if (b.itemsSummary && typeof b.itemsSummary === 'string') {
      const entries = b.itemsSummary.split(',');
      entries.forEach(entry => {
        // Regex: സ്പേസ് ഉണ്ടെങ്കിലും ഇല്ലെങ്കിലും "POSTER (1x100)" അല്ലെങ്കിൽ "POSTER (1 x ₹100)" മാച്ച് ചെയ്യും
        const match = entry.trim().match(/^(.*?)\s*\(([\d\.]+)\s*[xX]\s*₹?([\d\.]+)\)/);
        if (match) {
          parsedItems.push({
            name: match[1].trim(),
            qty: parseFloat(match[2]) || 1,
            rate: parseFloat(match[3]) || 0
          });
        } else if (entry.trim()) {
          parsedItems.push({
            name: entry.trim(),
            qty: 1,
            rate: 0
          });
        }
      });
    }

    items = parsedItems;

    const custInput = document.getElementById("in-cust-name");
    const discInput = document.getElementById("in-discount");
    const outCust = document.getElementById("out-cust-name");

    if (custInput) custInput.value = b.customer_name || "";
    if (discInput) discInput.value = parseFloat(b.discount) || 0;
    if (outCust) outCust.innerText = b.customer_name || "Customer Name";

    updateDetails(b.bill_date);
    renderTable();
    closeBillsModal();
  } catch (err) {
    console.error("Edit click error:", err);
    alert("ബിൽ ലോഡ് ചെയ്യുന്നതിൽ തകരാർ: " + err.message);
  }
}

// 8. ബിൽ ഡിലീറ്റ് ചെയ്യാൻ
async function deleteInvoiceFromDB(targetBillNo) {
  if (!confirm(`Bill #${targetBillNo} ഡിലീറ്റ് ചെയ്യണോ?`)) return;

  try {
    const res = await fetch(`/api/invoices/${encodeURIComponent(targetBillNo)}`, { method: 'DELETE' });
    if (res.ok) {
      alert(`Bill #${targetBillNo} ഡിലീറ്റ് ചെയ്തു!`);
      openBillsModal();
    } else {
      alert("ഡിലീറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല!");
    }
  } catch (err) {
    console.error("Delete error:", err);
    alert("കണക്ഷൻ തകരാർ!");
  }
}

// വിൻഡോ ഓപ്പൺ ചെയ്യുമ്പോൾ ബിൽ നമ്പറും ഡേറ്റും റെഡിയാക്കുക
// വിൻഡോ ഓപ്പൺ ചെയ്യുമ്പോൾ
window.onload = async function() {
  // 1. ആദ്യം സ്ക്രീനിൽ നിലവിലെ ബിൽ നമ്പർ നിർബന്ധമായും കാണിക്കുന്നു
  updateDetails();
  renderTable();

  // 2. ശേഷം സെർവറിൽ നിന്ന് അടുത്ത ബിൽ നമ്പർ ലഭ്യമാണെങ്കിൽ അപ്ഡേറ്റ് ചെയ്യുന്നു
  try {
    const res = await fetch('/api/next-bill-no');
    if (res.ok) {
      const data = await res.json();
      if (data && data.nextBillNo) {
        billNo = parseInt(data.nextBillNo);
        updateDetails();
      }
    }
  } catch (e) {
    console.log("Next bill fetch error, keeping local bill no");
  }
};
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
      .then(() => console.log('Service Worker Registered'))
      .catch((err) => console.log('Service Worker Failed', err));
  };