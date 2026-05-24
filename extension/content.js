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
  
  const svgContainer = document.createElement("div");
  svgContainer.id = "visioadapt-svg-filters";
  // Menghindari kerusakan layout situs seperti Tokopedia
  svgContainer.style.display = "none";
  svgContainer.style.position = "absolute";
  svgContainer.style.width = "0";
  svgContainer.style.height = "0";
  
  // HTML SVG murni tanpa preserveAspectRatio
  svgContainer.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg">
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
    </svg>
  `;
  
  document.body.appendChild(svgContainer);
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

function displayOverlay(message, success = true) {
  const existing = document.getElementById("visio-adapt-overlay");
  if (existing) {
    existing.remove();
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
  text.innerHTML = message.replace(/\n/g, '<br>');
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
  closeBtn.onclick = () => overlay.remove();
  overlay.appendChild(closeBtn);

  document.body.appendChild(overlay);
}
