/**
 * Fungsi ini digunakan untuk mengirim data gambar dan tipe buta warna
 * ke API Cloud Run backend.
 */
async function analyzeImageViaAPI(imageBase64, colorblindType) {
  const backendUrl = "http://127.0.0.1:8080/api/analyze";
  
  try {
    const response = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Visio-Secret": "VisioJuara2026"
      },
      body: JSON.stringify({
        image_base64: imageBase64,
        colorblind_type: colorblindType
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP Error ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("VisioAdapt Background: Gagal memanggil API.", error);
    return { error: error.message };
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "analyzeVisioElement",
    title: "Analisis Elemen dengan VisioAdapt AI",
    contexts: ["all"]
  });
});

async function handleAnalyzeAction(tab, info = null) {
  chrome.tabs.sendMessage(tab.id, {
    action: "showOverlay",
    message: "Memproses gambar dan menganalisis dengan AI...",
    success: true
  });

  let base64data = "";

  try {
    if (info && info.mediaType === "image" && info.srcUrl) {
      const response = await chrome.tabs.sendMessage(tab.id, {
        action: "fetchImageAsBase64",
        srcUrl: info.srcUrl
      });

      if (response && response.base64) {
        base64data = response.base64;
      } else {
        throw new Error("Gagal mengambil gambar dari sumbernya.");
      }
    } else {
      const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "jpeg" });
      if (dataUrl) {
        base64data = dataUrl.split(',')[1];
      } else {
        throw new Error("Gagal mengambil tangkapan layar.");
      }
    }

    const result = await chrome.storage.local.get(['colorblindType']);
    const type = result.colorblindType || "Normal";

    const apiResponse = await analyzeImageViaAPI(base64data, type);

    if (apiResponse && apiResponse.result) {
      chrome.tabs.sendMessage(tab.id, {
        action: "showOverlay",
        message: apiResponse.result,
        success: true
      });
    } else {
      chrome.tabs.sendMessage(tab.id, {
        action: "showOverlay",
        message: "Gagal menganalisis gambar: " + (apiResponse.error || "Unknown Error"),
        success: false
      });
    }
  } catch (err) {
    chrome.tabs.sendMessage(tab.id, {
      action: "showOverlay",
      message: "Error: " + err.message,
      success: false
    });
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "analyzeVisioElement") {
    handleAnalyzeAction(tab, info);
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "analyze_screen") {
    handleAnalyzeAction(tab);
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "analyzeScreenFromPopup") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length > 0) {
        handleAnalyzeAction(tabs[0]);
      }
    });
  }
});
