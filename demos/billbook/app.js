/* BillBook sample app — billing, UPI QR and WhatsApp bill. No server, no tracking. */
(function () {
  "use strict";

  var SHOP = { name: "Shree Ganesh Kirana (sample shop)", upi: "billbook.sample@upi" };

  var PRODUCTS = [
    { id: "toor-dal", name: "Toor Dal", unit: "1 kg", price: 140 },
    { id: "sunflower-oil", name: "Sunflower Oil", unit: "1 L", price: 135 },
    { id: "basmati-rice", name: "Basmati Rice", unit: "5 kg", price: 520 },
    { id: "atta", name: "Wheat Atta", unit: "5 kg", price: 210 },
    { id: "sugar", name: "Sugar", unit: "1 kg", price: 46 },
    { id: "tea", name: "Tea Powder", unit: "250 g", price: 130 },
    { id: "detergent", name: "Detergent Powder", unit: "1 kg", price: 95 },
    { id: "milk", name: "Milk", unit: "500 ml", price: 28 },
    { id: "biscuits", name: "Biscuits", unit: "1 pack", price: 30 },
    { id: "salt", name: "Salt", unit: "1 kg", price: 25 }
  ];

  var KEY_CART = "billbook.cart.v1";
  var KEY_NO = "billbook.billno.v1";

  function $(id) {
    return document.getElementById(id);
  }

  function money(n) {
    return "\u20B9" + Number(n).toLocaleString("en-IN");
  }

  function storeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function storeSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      /* private mode or storage full: the app still works for this visit */
    }
  }

  function loadCart() {
    var raw = storeGet(KEY_CART);
    var cart = {};
    if (!raw) return cart;
    try {
      var parsed = JSON.parse(raw);
      PRODUCTS.forEach(function (p) {
        var qty = parseInt(parsed[p.id], 10);
        if (qty > 0) cart[p.id] = Math.min(qty, 999);
      });
    } catch (e) {
      /* ignore broken data */
    }
    return cart;
  }

  function loadNo() {
    var n = parseInt(storeGet(KEY_NO), 10);
    return n >= 1000 ? n : 1024;
  }

  var els = {
    list: $("productList"),
    items: $("billItems"),
    total: $("billTotal"),
    no: $("billNo"),
    shop: $("billShop"),
    date: $("billDate"),
    reset: $("newBill"),
    qrBtn: $("qrBtn"),
    waBtn: $("waBtn"),
    qrPanel: $("qrPanel"),
    qrBox: $("qrBox"),
    qrAmount: $("qrAmount"),
    qrUpi: $("qrUpi"),
    status: $("status"),
    net: $("netPill")
  };

  if (!els.list || !els.items) return; /* page markup missing: stop */

  var cart = loadCart();
  var billNo = loadNo();
  var showQR = false;
  var lastQRText = "";

  function productById(id) {
    for (var i = 0; i < PRODUCTS.length; i++) {
      if (PRODUCTS[i].id === id) return PRODUCTS[i];
    }
    return null;
  }

  function cartLines() {
    var lines = [];
    PRODUCTS.forEach(function (p) {
      var qty = cart[p.id] || 0;
      if (qty > 0) lines.push({ product: p, qty: qty, amount: qty * p.price });
    });
    return lines;
  }

  function cartTotal() {
    return cartLines().reduce(function (sum, line) {
      return sum + line.amount;
    }, 0);
  }

  function todayText() {
    try {
      return new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    } catch (e) {
      return new Date().toDateString();
    }
  }

  function upiLink(total) {
    return (
      "upi://pay?pa=" + encodeURIComponent(SHOP.upi) +
      "&pn=" + encodeURIComponent("BillBook Sample Shop") +
      "&am=" + total +
      "&cu=INR" +
      "&tn=" + encodeURIComponent("Bill " + billNo)
    );
  }

  function billText() {
    var lines = cartLines();
    var out = ["*Shree Ganesh Kirana*", "Bill #" + billNo + " · " + todayText(), ""];
    lines.forEach(function (line) {
      out.push(line.product.name + " " + line.product.unit + " x " + line.qty + " - " + money(line.amount));
    });
    out.push("");
    out.push("*Total: " + money(cartTotal()) + "*");
    out.push("Pay by UPI: " + SHOP.upi);
    out.push("Thank you!");
    return out.join("\n");
  }

  /* ---------- render ---------- */

  function renderProducts() {
    els.list.innerHTML = "";
    PRODUCTS.forEach(function (p) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "prod";
      btn.setAttribute("data-id", p.id);
      btn.setAttribute("aria-label", "Add " + p.name + ", " + p.unit + ", " + money(p.price) + ", to the bill");

      var ico = document.createElement("span");
      ico.className = "prod-ico";
      ico.setAttribute("aria-hidden", "true");
      ico.textContent = p.name.charAt(0);

      var info = document.createElement("span");
      info.className = "prod-info";
      var name = document.createElement("b");
      name.textContent = p.name;
      var unit = document.createElement("span");
      unit.textContent = p.unit;
      info.appendChild(name);
      info.appendChild(unit);

      var price = document.createElement("span");
      price.className = "prod-price";
      price.textContent = money(p.price);

      var add = document.createElement("span");
      add.className = "prod-add";
      add.setAttribute("aria-hidden", "true");
      add.textContent = "+";

      btn.appendChild(ico);
      btn.appendChild(info);
      btn.appendChild(price);
      btn.appendChild(add);
      els.list.appendChild(btn);
    });
  }

  function renderBill() {
    var lines = cartLines();
    var total = cartTotal();

    els.no.textContent = "Bill #" + billNo;
    if (els.date) els.date.textContent = todayText();

    els.items.innerHTML = "";
    if (!lines.length) {
      var empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No items yet. Tap a product on the left to add it.";
      els.items.appendChild(empty);
    } else {
      lines.forEach(function (line) {
        var row = document.createElement("div");
        row.className = "item";
        row.setAttribute("data-id", line.product.id);

        var info = document.createElement("div");
        info.className = "item-info";
        var name = document.createElement("b");
        name.textContent = line.product.name;
        var each = document.createElement("span");
        each.textContent = money(line.product.price) + " each · " + line.product.unit;
        info.appendChild(name);
        info.appendChild(each);

        var qty = document.createElement("div");
        qty.className = "qty";
        var minus = document.createElement("button");
        minus.type = "button";
        minus.setAttribute("data-act", "minus");
        minus.setAttribute("aria-label", "One less " + line.product.name);
        minus.textContent = "\u2212";
        var count = document.createElement("b");
        count.textContent = String(line.qty);
        var plus = document.createElement("button");
        plus.type = "button";
        plus.setAttribute("data-act", "plus");
        plus.setAttribute("aria-label", "One more " + line.product.name);
        plus.textContent = "+";
        qty.appendChild(minus);
        qty.appendChild(count);
        qty.appendChild(plus);

        var amount = document.createElement("span");
        amount.className = "item-total";
        amount.textContent = money(line.amount);

        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "rm";
        rm.setAttribute("data-act", "remove");
        rm.setAttribute("aria-label", "Remove " + line.product.name);
        rm.textContent = "\u00D7";

        row.appendChild(info);
        row.appendChild(qty);
        row.appendChild(amount);
        row.appendChild(rm);
        els.items.appendChild(row);
      });
    }

    els.total.textContent = money(total);
    els.qrBtn.disabled = total === 0;
    els.waBtn.disabled = total === 0;

    if (showQR && total > 0) {
      renderQR(total);
    }
    if (showQR && total === 0) {
      showQR = false;
      els.qrPanel.classList.remove("is-on");
    }

    storeSet(KEY_CART, JSON.stringify(cart));
    storeSet(KEY_NO, String(billNo));
  }

  function renderQR(total) {
    var text = upiLink(total);
    els.qrAmount.textContent = "Scan to pay " + money(total);
    els.qrUpi.textContent = SHOP.upi;
    if (text === lastQRText && els.qrBox.firstChild) return;
    lastQRText = text;
    els.qrBox.innerHTML = "";
    if (typeof window.QRCode === "undefined") {
      els.qrBox.textContent = "QR needs JavaScript.";
      return;
    }
    try {
      new window.QRCode(els.qrBox, {
        text: text,
        width: 248,
        height: 248,
        colorDark: "#16181b",
        colorLight: "#ffffff",
        correctLevel: window.QRCode.CorrectLevel.M
      });
    } catch (e) {
      els.qrBox.textContent = "QR could not load.";
    }
  }

  /* ---------- actions ---------- */

  function addItem(id) {
    var p = productById(id);
    if (!p) return;
    cart[id] = Math.min((cart[id] || 0) + 1, 999);
    els.status.textContent = "Added " + p.name + " (" + p.unit + ") to the bill.";
    renderBill();
  }

  function changeItem(id, act) {
    if (!cart[id]) return;
    if (act === "plus") {
      cart[id] = Math.min(cart[id] + 1, 999);
    } else if (act === "minus") {
      cart[id] -= 1;
      if (cart[id] <= 0) delete cart[id];
    } else if (act === "remove") {
      delete cart[id];
    }
    els.status.textContent = "";
    renderBill();
  }

  els.list.addEventListener("click", function (event) {
    var btn = event.target.closest ? event.target.closest(".prod") : null;
    if (btn) addItem(btn.getAttribute("data-id"));
  });

  els.items.addEventListener("click", function (event) {
    var btn = event.target.closest ? event.target.closest("button[data-act]") : null;
    if (!btn) return;
    var row = btn.closest(".item");
    if (row) changeItem(row.getAttribute("data-id"), btn.getAttribute("data-act"));
  });

  els.qrBtn.addEventListener("click", function () {
    var total = cartTotal();
    if (total === 0) return;
    showQR = !showQR;
    els.qrPanel.classList.toggle("is-on", showQR);
    els.qrBtn.lastChild.textContent = showQR ? " Hide UPI QR" : " Show UPI QR";
    els.status.textContent = showQR ? "QR ready for " + money(total) + ". Ask the customer to scan it." : "";
    if (showQR) renderQR(total);
  });

  els.waBtn.addEventListener("click", function () {
    if (cartTotal() === 0) return;
    var url = "https://wa.me/?text=" + encodeURIComponent(billText());
    els.status.textContent = "Opening WhatsApp with Bill #" + billNo + "\u2026";
    var win = window.open(url, "_blank", "noopener");
    if (!win) window.location.href = url;
  });

  els.reset.addEventListener("click", function () {
    billNo += 1;
    cart = {};
    showQR = false;
    lastQRText = "";
    els.qrPanel.classList.remove("is-on");
    els.qrBtn.lastChild.textContent = " Show UPI QR";
    els.status.textContent = "New bill started: Bill #" + billNo + ".";
    renderBill();
  });

  /* ---------- online / offline pill ---------- */

  function updateNet() {
    var online = navigator.onLine !== false;
    els.net.classList.toggle("is-off", !online);
    els.net.textContent = online ? "Online · offline ready" : "Offline · still working";
  }

  window.addEventListener("online", updateNet);
  window.addEventListener("offline", updateNet);

  /* ---------- offline cache ---------- */

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {
        /* file:// or old browser: the app still works online */
      });
    });
  }

  /* ---------- start ---------- */

  renderProducts();
  renderBill();
  updateNet();
})();
