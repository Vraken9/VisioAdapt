// Eksekusi fungsi pengecekan otomatis saat halaman dimuat (Immediately Invoked)
function checkAndApplyFilter() {
  chrome.storage.local.get(['colorblindType'], (result) => {
    if (result.colorblindType && result.colorblindType !== "Normal") {
      applyLocalA11yFixes(result.colorblindType);
    }
  });
}
checkAndApplyFilter();

function injectSVGFilters() {
  if (document.getElementById("visioadapt-svg-filters")) return;
  
  // Gunakan langsung elemen SVG, bukan div pembungkus
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "visioadapt-svg-filters";
  
  // Properti ini dijamin 100% tidak akan menggeser layout situs e-commerce manapun
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.position = "fixed";
  svg.style.top = "-9999px";
  svg.style.left = "-9999px";
  svg.style.opacity = "0";
  svg.style.pointerEvents = "none";
  svg.setAttribute("aria-hidden", "true");
  
  svg.innerHTML = `
    <defs>
      <filter id="visio-protanopia">
        <feColorMatrix type="matrix" values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0" />
      </filter>
      <filter id="visio-deuteranopia">
        <feColorMatrix type="matrix" values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0" />
      </filter>
      <filter id="visio-tritanopia">
        <feColorMatrix type="matrix" values="0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0" />
      </filter>
    </defs>
  `;
  
  document.body.appendChild(svg);
}

function applyLocalA11yFixes(type) {
  document.body.style.filter = "none";

  if (type === "Normal") {
    return;
  }

  injectSVGFilters();
  
  if (type === "Protanopia") {
    document.body.style.filter = "url(#visio-protanopia)";
  } else if (type === "Deuteranopia") {
    document.body.style.filter = "url(#visio-deuteranopia)";
  } else if (type === "Tritanopia") {
    document.body.style.filter = "url(#visio-tritanopia)";
  }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "applyFilter") {
    applyLocalA11yFixes(request.type);
    
  } else if (request.action === "fetchImageAsBase64") {
    fetch(request.srcUrl)
      .then(res => res.blob())
      .then(blob => {
        const reader = new FileReader();
        reader.onloadend = function() {
          const base64data = reader.result.split(',')[1];
          sendResponse({ base64: base64data });
        };
        reader.readAsDataURL(blob);
      })
      .catch(err => {
        sendResponse({ base64: null });
      });
      
    return true; 
    
  } else if (request.action === "showOverlay") {
    displayOverlay(request.message, request.success);
  }
});

function highlightDOMElements(targetsArray) {
  if (!targetsArray || targetsArray.length === 0) return;
  const elements = document.querySelectorAll('button, a, div, span, label, p, img');
  
  // Pastikan global style untuk animasi kedip sudah ada
  const styleId = "visioadapt-anim-style";
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.innerHTML = `
      @keyframes visioBlink {
        0% { outline-color: #FFD700; box-shadow: 0 0 15px rgba(255, 215, 0, 0.8); }
        50% { outline-color: #FF4500; box-shadow: 0 0 5px rgba(255, 69, 0, 0.5); }
        100% { outline-color: #FFD700; box-shadow: 0 0 15px rgba(255, 215, 0, 0.8); }
      }
      .visioadapt-highlight-target {
        outline: 4px dashed #FFD700 !important;
        outline-offset: 4px !important;
        animation: visioBlink 1.5s infinite !important;
        position: relative !important;
      }
      .visioadapt-tooltip {
        position: absolute;
        bottom: 110%;
        left: 50%;
        transform: translateX(-50%);
        background-color: #000;
        color: #FFD700;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
        font-weight: bold;
        white-space: nowrap;
        z-index: 999999;
        pointer-events: none;
        box-shadow: 0 2px 10px rgba(0,0,0,0.5);
      }
    `;
    document.head.appendChild(style);
  }

  let firstFoundElement = null;

  targetsArray.forEach(targetObj => {
    let targetText = targetObj.teks;
    let targetLabel = targetObj.label;
    if (!targetText) return;
    
    let foundElement = null;
    const lowerTarget = targetText.toLowerCase();
    
    for (let el of elements) {
      const text = (el.innerText || el.textContent || el.getAttribute('aria-label') || el.alt || '').toLowerCase();
      if (text.includes(lowerTarget)) {
        if (!foundElement || foundElement.contains(el) || el.tagName === 'BUTTON' || el.tagName === 'A') {
          foundElement = el;
        }
      }
    }

    if (foundElement) {
      console.log("VisioAdapt: Target ditemukan!", targetText, foundElement);
      // Tambahkan class langsung ke elemen agar tidak bergeser saat di-scroll
      foundElement.classList.add("visioadapt-highlight-target");
      
      // Tambahkan label tooltip ke dalam elemen tersebut
      const tooltip = document.createElement("div");
      tooltip.className = "visioadapt-tooltip";
      tooltip.textContent = targetLabel || targetText;
      
      // Karena elemen mungkin tidak bisa di-append child (seperti img), amankan pakai try-catch
      try {
        foundElement.appendChild(tooltip);
      } catch(e) {
        // Jika tidak bisa (misal img tag), bungkus atau abaikan tooltipnya.
        console.log("VisioAdapt: Tidak bisa menempelkan tooltip ke elemen ini", e);
      }

      if (!firstFoundElement) {
        firstFoundElement = foundElement;
      }
    }
  });

  if (firstFoundElement) {
    // Smooth scroll ke elemen pertama yang ditemukan
    firstFoundElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function removeAllHighlights() {
  const targets = document.querySelectorAll('.visioadapt-highlight-target');
  targets.forEach(el => {
    el.classList.remove('visioadapt-highlight-target');
    const tooltips = el.querySelectorAll('.visioadapt-tooltip');
    tooltips.forEach(t => t.remove());
  });
}

function displayOverlay(message, success = true) {
  // Hapus highlight lama sebelum menambah yang baru
  removeAllHighlights();

  const existing = document.getElementById("visio-adapt-overlay");
  if (existing) {
    existing.remove();
  }

  let displayText = message;
  let targetsArray = [];

  if (success) {
    try {
      // API mengirimkan string JSON dari backend
      const parsed = JSON.parse(message);
      if (parsed.pesan) {
        displayText = parsed.pesan;
      }
      if (parsed.tombol_penting && Array.isArray(parsed.tombol_penting)) {
        targetsArray = parsed.tombol_penting;
      }
    } catch (e) {
      console.log("VisioAdapt: Respons bukan JSON murni, menampilkan teks biasa.", e);
    }
  }

  // Cari dan tandai multi-elemen di DOM jika ada
  if (targetsArray.length > 0) {
    highlightDOMElements(targetsArray);
  }

  const overlay = document.createElement("div");
  overlay.id = "visio-adapt-overlay";
  
  overlay.style.position = "fixed";
  overlay.style.bottom = "20px";
  overlay.style.right = "20px";
  overlay.style.maxWidth = "400px";
  overlay.style.backgroundColor = success === false ? "#FF5252" : "#1E1E1E";
  overlay.style.color = "#FFFFFF";
  overlay.style.padding = "20px";
  overlay.style.borderRadius = "12px";
  overlay.style.boxShadow = "0 8px 30px rgba(0,0,0,0.5)";
  overlay.style.zIndex = "999999";
  overlay.style.fontFamily = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  overlay.style.borderLeft = success === false ? "5px solid #D50000" : "5px solid #00BFA5";
  overlay.style.lineHeight = "1.5";
  overlay.style.transition = "all 0.3s ease";

  const title = document.createElement("h3");
  title.textContent = "VisioAdapt AI";
  title.style.margin = "0 0 10px 0";
  title.style.color = success === false ? "#FFFFFF" : "#00BFA5";
  title.style.fontSize = "16px";
  overlay.appendChild(title);

  const text = document.createElement("div");
  text.innerHTML = displayText.replace(/\n/g, '<br>');
  text.style.fontSize = "14px";
  overlay.appendChild(text);

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "Tutup";
  closeBtn.style.marginTop = "15px";
  closeBtn.style.padding = "8px 12px";
  closeBtn.style.backgroundColor = success === false ? "#D50000" : "#00BFA5";
  closeBtn.style.color = success === false ? "#FFFFFF" : "#000000";
  closeBtn.style.border = success === false ? "1px solid #FFFFFF" : "none";
  closeBtn.style.borderRadius = "4px";
  closeBtn.style.cursor = "pointer";
  closeBtn.style.fontWeight = "bold";
  closeBtn.onclick = () => {
    overlay.remove();
    removeAllHighlights();
  };
  overlay.appendChild(closeBtn);

  document.body.appendChild(overlay);
}
