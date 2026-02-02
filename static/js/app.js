(function () {
  const dropZone = document.getElementById("drop-zone");
  const fileInput = document.getElementById("file-input");
  const previewGrid = document.getElementById("preview-grid");
  const optionsPanel = document.getElementById("options");
  const dimInputs = document.getElementById("dimension-inputs");
  const pctInputs = document.getElementById("percentage-inputs");
  const resizeBtn = document.getElementById("resize-btn");
  const loading = document.getElementById("loading");
  const downloadSection = document.getElementById("download-section");
  const downloadLink = document.getElementById("download-link");

  let selectedFiles = [];

  // --- Drop zone ---
  dropZone.addEventListener("click", () => fileInput.click());

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("drag-over");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("drag-over");
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag-over");
    addFiles(e.dataTransfer.files);
  });

  fileInput.addEventListener("change", () => {
    addFiles(fileInput.files);
    fileInput.value = "";
  });

  function addFiles(fileList) {
    for (const f of fileList) {
      if (f.type.startsWith("image/")) {
        selectedFiles.push(f);
      }
    }
    renderPreviews();
  }

  function renderPreviews() {
    previewGrid.innerHTML = "";

    selectedFiles.forEach((file, idx) => {
      const card = document.createElement("div");
      card.className = "preview-card";

      const img = document.createElement("img");
      img.src = URL.createObjectURL(file);
      img.onload = () => URL.revokeObjectURL(img.src);

      const name = document.createElement("div");
      name.className = "name";
      name.textContent = file.name;

      const size = document.createElement("div");
      size.className = "size";
      size.textContent = formatSize(file.size);

      const removeBtn = document.createElement("button");
      removeBtn.className = "remove-btn";
      removeBtn.textContent = "\u00d7";
      removeBtn.addEventListener("click", () => {
        selectedFiles.splice(idx, 1);
        renderPreviews();
      });

      card.append(img, name, size, removeBtn);
      previewGrid.appendChild(card);
    });

    optionsPanel.classList.toggle("hidden", selectedFiles.length === 0);
    downloadSection.classList.add("hidden");
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  // --- Mode toggle ---
  document.querySelectorAll('input[name="mode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      const isDim = radio.value === "dimensions";
      dimInputs.classList.toggle("hidden", !isDim);
      pctInputs.classList.toggle("hidden", isDim);
    });
  });

  // --- Percentage presets ---
  document.querySelectorAll(".presets button").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("percentage").value = btn.dataset.value;
    });
  });

  // --- Resize ---
  resizeBtn.addEventListener("click", async () => {
    if (selectedFiles.length === 0) return;

    const mode = document.querySelector('input[name="mode"]:checked').value;
    const formData = new FormData();

    selectedFiles.forEach((f) => formData.append("files", f));
    formData.append("mode", mode);
    formData.append("output_format", document.getElementById("output-format").value);

    if (mode === "dimensions") {
      formData.append("width", document.getElementById("width").value);
      formData.append("height", document.getElementById("height").value);
    } else {
      formData.append("percentage", document.getElementById("percentage").value);
    }

    loading.classList.remove("hidden");
    resizeBtn.disabled = true;
    downloadSection.classList.add("hidden");

    try {
      const resp = await fetch("/resize", { method: "POST", body: formData });
      if (!resp.ok) {
        const text = await resp.text();
        alert("Error: " + text);
        return;
      }

      const blob = await resp.blob();
      const disposition = resp.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="?([^"]+)"?/);
      const filename = match ? match[1] : "resized";

      const url = URL.createObjectURL(blob);
      downloadLink.href = url;
      downloadLink.download = filename;
      downloadLink.textContent = "Download " + filename;
      downloadSection.classList.remove("hidden");

      // auto-trigger download
      downloadLink.click();
    } catch (err) {
      alert("Request failed: " + err.message);
    } finally {
      loading.classList.add("hidden");
      resizeBtn.disabled = false;
    }
  });
})();
