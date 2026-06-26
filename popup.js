// PDF.js worker設定（CDN版）
pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';

const uploadArea   = document.getElementById('upload-area');
const fileInput    = document.getElementById('file-input');
const formatSelect = document.getElementById('format-select');
const scaleInput   = document.getElementById('scale-input');
const statusEl     = document.getElementById('status');
const progressBar  = document.getElementById('progress-bar');
const progressFill = document.getElementById('progress-fill');
const downloadBtn  = document.getElementById('download-btn');

let zipBlob = null;
let zipName = 'pdf_images.zip';

// クリックでファイル選択
uploadArea.addEventListener('click', () => fileInput.click());

// ドラッグ&ドロップ
uploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadArea.classList.add('dragover');
});
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
uploadArea.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file?.type === 'application/pdf') {
    processPDF(file);
  } else {
    setStatus('PDFファイルを選択してください', 'error');
  }
});

fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) processPDF(file);
});

// ZIPダウンロードボタン
downloadBtn.addEventListener('click', () => {
  if (!zipBlob) return;
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipName;
  a.click();
  URL.revokeObjectURL(url);
});

function setStatus(text, type = '') {
  statusEl.textContent = text;
  statusEl.style.color =
    type === 'error'   ? '#e53e3e' :
    type === 'success' ? '#38a169' : '#666';
}

function setProgress(percent) {
  progressBar.style.display = 'block';
  progressFill.style.width = percent + '%';
}

async function processPDF(file) {
  const format   = formatSelect.value;
  const scale    = parseFloat(scaleInput.value) || 2;
  const mimeType = `image/${format}`;
  const ext      = format === 'jpeg' ? 'jpg' : format;
  const baseName = file.name.replace(/\.pdf$/i, '');

  zipBlob = null;
  downloadBtn.style.display = 'none';
  setStatus('PDFを読み込み中...');
  setProgress(0);

  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const totalPages = pdf.numPages;

    setStatus(`全 ${totalPages} ページを変換中...`);

    const zip = new JSZip();
    const folder = zip.folder(baseName); // PDFファイル名のフォルダを作成

    for (let i = 1; i <= totalPages; i++) {
      const page     = await pdf.getPage(i);
      const viewport = page.getViewport({ scale });

      const canvas  = document.createElement('canvas');
      canvas.width  = viewport.width;
      canvas.height = viewport.height;
      const ctx     = canvas.getContext('2d');

      await page.render({ canvasContext: ctx, viewport }).promise;

      // Blob → ArrayBuffer → ZIPに追加
      const blob = await new Promise(resolve => canvas.toBlob(resolve, mimeType, 0.92));
      const buf  = await blob.arrayBuffer();

      const pageNum  = String(i).padStart(String(totalPages).length, '0');
      const filename = `${baseName}_page${pageNum}.${ext}`;
      folder.file(filename, buf);

      setProgress(Math.round((i / totalPages) * 100));
      setStatus(`変換中... ${i} / ${totalPages} ページ`);
    }

    setStatus('ZIPを生成中...');
    zipBlob = await zip.generateAsync({ type: 'blob' });
    zipName = `${baseName}.zip`;

    setStatus(`✅ 完了！${totalPages}ページ → ${baseName}.zip`, 'success');
    downloadBtn.style.display = 'block';

  } catch (err) {
    console.error(err);
    setStatus(`エラー: ${err.message}`, 'error');
  }
}
