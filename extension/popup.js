document.addEventListener('DOMContentLoaded', () => {
  const activateBtn = document.getElementById('activateBtn');
  const typeSelect = document.getElementById('colorblindType');

  // Load pilihan sebelumnya dari storage lokal
  chrome.storage.local.get(['colorblindType'], (result) => {
    if (result.colorblindType) {
      typeSelect.value = result.colorblindType;
    }
  });

  activateBtn.addEventListener('click', () => {
    const selectedType = typeSelect.value;
    
    // Simpan pilihan ke storage lokal
    chrome.storage.local.set({ colorblindType: selectedType }, () => {
      // Kirim pesan ke content.js di tab yang sedang aktif
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0] && tabs[0].id) {
          chrome.tabs.sendMessage(tabs[0].id, { 
            action: "applyFilter", 
            type: selectedType 
          });
        }
      });
    });
  });

  const analyzeBtn = document.getElementById('analyzeBtn');
  if (analyzeBtn) {
    analyzeBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ action: "analyzeScreenFromPopup" });
      window.close(); // Tutup popup setelah ditekan
    });
  }
});
