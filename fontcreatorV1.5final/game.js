// Enhanced drawing and font management
const canvas = document.getElementById('drawCanvas');
const ctx = canvas.getContext('2d');
let drawing = false;
let erasing = false;
let brushSize = Number(document.getElementById('brushSize').value || 6);
let brushColor = document.getElementById('colorPicker').value || '#000';
let undoStack = [];
let maxUndo = 20;

// Data store
const STORAGE_KEY = 'diy-fontmap-v1';
let fontMap = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');

// UI elements
const letterInput = document.getElementById('letterInput');
const saveLetterBtn = document.getElementById('saveLetter');
const clearCanvasBtn = document.getElementById('clearCanvas');
const wordInput = document.getElementById('wordInput');
const renderWordBtn = document.getElementById('renderWord');
const output = document.getElementById('output');
const brushSizeInput = document.getElementById('brushSize');
const colorPicker = document.getElementById('colorPicker');
const eraserToggle = document.getElementById('eraserToggle');
const undoBtn = document.getElementById('undoBtn');
const downloadPNG = document.getElementById('downloadPNG');
const savedList = document.getElementById('savedList');
const loadDefault = document.getElementById('loadDefault');
const filterSelect = document.getElementById('filterSelect');
const renderScale = document.getElementById('renderScale');
const letterSpacing = document.getElementById('letterSpacing');
const clearOutput = document.getElementById('clearOutput');
const fitMode = document.getElementById('fitMode');

// Initialize canvas
function resetCanvasBackground(){
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
}
resetCanvasBackground();
pushUndo();

// Drawing handlers
function getPointerPos(e){
  let rect = canvas.getBoundingClientRect();
  if (e.touches && e.touches[0]) {
    return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
  }
  return { x: e.offsetX || e.clientX - rect.left, y: e.offsetY || e.clientY - rect.top };
}

canvas.addEventListener('mousedown', startDraw);
canvas.addEventListener('touchstart', startDraw, {passive:true});
canvas.addEventListener('mouseup', endDraw);
canvas.addEventListener('mouseleave', endDraw);
canvas.addEventListener('touchend', endDraw);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('touchmove', draw, {passive:true});

function startDraw(e){
  drawing = true;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = brushSize;
  ctx.strokeStyle = erasing ? '#ffffff' : brushColor;
  const p = getPointerPos(e);
  ctx.beginPath();
  ctx.moveTo(p.x,p.y);
}

function draw(e){
  if(!drawing) return;
  const p = getPointerPos(e);
  ctx.lineTo(p.x,p.y);
  ctx.stroke();
}

function endDraw(e){
  if(!drawing) return;
  drawing = false;
  ctx.closePath();
  pushUndo();
}

// Undo stack
function pushUndo(){
  try{
    if(undoStack.length >= maxUndo) undoStack.shift();
    undoStack.push(canvas.toDataURL());
  }catch(e){console.warn('Undo push failed',e)}
}
function undo(){
  if(undoStack.length<=1) return clearCanvas(true);
  undoStack.pop();
  const last = undoStack[undoStack.length-1];
  const img = new Image();
  img.onload = ()=>{
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0);
  }
  img.src = last;
}

undoBtn.addEventListener('click', ()=>{ undo(); });

// Brush and eraser
brushSizeInput.addEventListener('input', e=>{ brushSize = Number(e.target.value); });
colorPicker.addEventListener('input', e=>{ brushColor = e.target.value; if(!erasing) ctx.strokeStyle = brushColor; });
eraserToggle.addEventListener('click', ()=>{ erasing = !erasing; eraserToggle.classList.toggle('ghost', !erasing); eraserToggle.textContent = erasing ? 'Eraser On' : 'Eraser'; ctx.strokeStyle = erasing ? '#ffffff' : brushColor; });

// Clear canvas
clearCanvasBtn.addEventListener('click', ()=> clearCanvas());
function clearCanvas(skipPush){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  resetCanvasBackground();
  if(!skipPush) pushUndo();
}

// Save letter
saveLetterBtn.addEventListener('click', ()=>{
  const letter = (letterInput.value || '').trim();
  if(!letter) return alert('Type a letter first');
  // Trim transparent border and save square preview
  const cropped = cropToContent(canvas);
  const data = cropped.toDataURL();
  fontMap[letter] = data;
  persist();
  renderSavedList();
  alert(`Saved letter ${letter}`);
});

// Download PNG of current canvas
downloadPNG.addEventListener('click', ()=>{
  const letter = (letterInput.value || '').trim();
  const a = document.createElement('a');
  a.download = `letter-${letter || 'X'}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
});

// Persist to localStorage
function persist(){
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(fontMap)); }catch(e){console.warn('Could not persist',e)}
}

// Load saved into canvas
loadDefault.addEventListener('click', ()=>{
  const letter = (letterInput.value || '').trim();
  if(fontMap[letter]){
    const img = new Image();
    img.onload = ()=>{
      clearCanvas(true);
      // center the saved image onto canvas
      ctx.drawImage(img, (canvas.width-img.width)/2, (canvas.height-img.height)/2, img.width, img.height);
      pushUndo();
    }
    img.src = fontMap[letter];
  } else alert('No saved image for this letter');
});

// Render typed words
renderWordBtn.addEventListener('click', renderTyped);
clearOutput.addEventListener('click', ()=> output.innerHTML='');

function renderTyped(){
  const word = (wordInput.value||'').toUpperCase();
  output.innerHTML = '';
  if(!word) return;
  const scale = Number(renderScale.value) || 48;
  const spacing = Number(letterSpacing.value) || 2;
  const filter = filterSelect.value || 'none';
  for(let ch of word){
    const container = document.createElement('div');
    container.style.display = 'inline-flex';
    container.style.alignItems = 'center';
    container.style.justifyContent = 'center';
    container.style.width = `${scale}px`;
    container.style.height = `${scale}px`;
    container.style.overflow = 'hidden';
    container.style.marginRight = `${spacing}px`;
    if(fontMap[ch]){
      const img = new Image();
      img.src = fontMap[ch];
      img.style.filter = filter;
      img.style.maxWidth = '100%';
      img.style.maxHeight = '100%';
      if(fitMode.checked){ img.style.objectFit = 'contain'; }
      container.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.textContent = ch;
      span.style.color = '#666';
      span.style.fontSize = `${Math.floor(scale*0.7)}px`;
      container.appendChild(span);
    }
    output.appendChild(container);
  }
}

// Helpers: crop canvas to content bounds
function cropToContent(srcCanvas){
  const tmp = document.createElement('canvas');
  const w = srcCanvas.width, h = srcCanvas.height;
  const sctx = srcCanvas.getContext('2d');
  const imgd = sctx.getImageData(0,0,w,h);
  let minX=w, minY=h, maxX=0, maxY=0;
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      const idx = (y*w + x)*4;
      const a = imgd.data[idx+3];
      if(a>10){ if(x<minX) minX=x; if(y<minY) minY=y; if(x>maxX) maxX=x; if(y>maxY) maxY=y; }
    }
  }
  if(maxX<minX || maxY<minY){ // empty
    tmp.width = 64; tmp.height = 64; const tctx = tmp.getContext('2d'); tctx.fillStyle='#ffffff'; tctx.fillRect(0,0,tmp.width,tmp.height); return tmp;
  }
  const pad = 8; minX = Math.max(0,minX-pad); minY = Math.max(0,minY-pad); maxX = Math.min(w,maxX+pad); maxY = Math.min(h,maxY+pad);
  const cw = maxX-minX, ch = maxY-minY;
  tmp.width = cw; tmp.height = ch;
  const tctx = tmp.getContext('2d');
  tctx.fillStyle='#ffffff'; tctx.fillRect(0,0,tmp.width,tmp.height);
  tctx.drawImage(srcCanvas, minX, minY, cw, ch, 0,0, cw, ch);
  return tmp;
}

// Show saved list
function renderSavedList(){
  savedList.innerHTML = '';
  const keys = Object.keys(fontMap).sort();
  if(keys.length===0){ savedList.textContent = 'No letters saved yet.'; return }
  keys.forEach(k=>{
    const block = document.createElement('div');
    block.style.display='flex'; block.style.flexDirection='column'; block.style.alignItems='center';
    const img = new Image(); img.src = fontMap[k]; img.width=56; img.height=56; img.style.border='1px solid #eee'; img.style.borderRadius='6px'; img.style.background='white';
    const label = document.createElement('div'); label.textContent = k; label.style.fontSize='12px'; label.style.marginTop='6px';
    const del = document.createElement('button'); del.textContent='Delete'; del.className='ghost small'; del.style.marginTop='6px';
    del.addEventListener('click', ()=>{ if(confirm(`Delete ${k}?`)){ delete fontMap[k]; persist(); renderSavedList(); } });
    img.addEventListener('click', ()=>{
      letterInput.value = k;
      loadDefault.click();
    });
    block.appendChild(img); block.appendChild(label); block.appendChild(del);
    savedList.appendChild(block);
  });
}

renderSavedList();

// Initialize from storage if letter selected
if(Object.keys(fontMap).length>0){
  // load first saved into canvas optionally
}

// Allow deleting all via console: function clearAllSaved(){ fontMap={}; persist(); renderSavedList(); }

// Accessibility: keyboard shortcuts
window.addEventListener('keydown', (e)=>{
  if(e.key==='z' && (e.ctrlKey||e.metaKey)){ e.preventDefault(); undo(); }
  if(e.key==='s' && (e.ctrlKey||e.metaKey)){ e.preventDefault(); saveLetterBtn.click(); }
  if(e.key==='Delete' && (e.ctrlKey||e.metaKey)){ e.preventDefault(); if(confirm('Clear all saved letters?')){ fontMap={}; persist(); renderSavedList(); }}
});

// Ensure canvas has white background when exporting
function exportCanvasAsPNG(sourceCanvas, targetWidth, targetHeight){
  const tmp = document.createElement('canvas');
  tmp.width = targetWidth || sourceCanvas.width; tmp.height = targetHeight || sourceCanvas.height;
  const tctx = tmp.getContext('2d');
  tctx.fillStyle = '#ffffff'; tctx.fillRect(0,0,tmp.width,tmp.height);
  tctx.drawImage(sourceCanvas, 0,0, tmp.width, tmp.height);
  return tmp.toDataURL('image/png');
}

// Extend character set to include common punctuation and a broad set of common letters from other alphabets
// We'll build a list of commonly-used characters across Latin, accented Latin, Greek, Cyrillic, Hebrew, Arabic (basic), Devanagari (basic), and common punctuation/numbers.
const COMMON_CHARACTERS = (function(){
  const chars = [];
  // Basic Latin A-Z, a-z, digits
  for(let i=32;i<=126;i++){ chars.push(String.fromCharCode(i)); }
  // Latin-1 Supplement (common accented letters)
  const extra = [0x00E0,0x00E1,0x00E2,0x00E3,0x00E4,0x00E5,0x00E7,0x00E8,0x00E9,0x00EA,0x00EB,0x00EC,0x00ED,0x00EE,0x00EF,0x00F1,0x00F2,0x00F3,0x00F4,0x00F6,0x00F9,0x00FA,0x00FB,0x00FC,0x00FD,0x00FF,0x0152,0x0153,0x0178];
  extra.forEach(c=>chars.push(String.fromCharCode(c)));
  // Basic Greek (lowercase and uppercase common range)
  for(let i=0x0391;i<=0x03C9;i++){ chars.push(String.fromCharCode(i)); }
  // Cyrillic basic range
  for(let i=0x0400;i<=0x045F;i++){ chars.push(String.fromCharCode(i)); }
  // Hebrew basic block
  for(let i=0x0590;i<=0x05FF;i++){ chars.push(String.fromCharCode(i)); }
  // Arabic basic block (common letters)
  for(let i=0x0600;i<=0x06FF;i++){ chars.push(String.fromCharCode(i)); }
  // Devanagari basic block
  for(let i=0x0900;i<=0x097F;i++){ chars.push(String.fromCharCode(i)); }
  // Add a few punctuation and symbols explicitly
  [' ',' '].forEach(c=>{});
  // Deduplicate and return
  return Array.from(new Set(chars));
})();

// New function: export current saved letters (fontMap) as a bitmap font
async function buildBitmapFontAndZip(familyName = 'DIYFont'){
  // We will create a square atlas packing each glyph into a cell. Cells will be based on max saved glyph size.
  const glyphKeys = Object.keys(fontMap).sort();
  if(glyphKeys.length===0) throw new Error('No saved glyphs to export');

  // Load all images and determine max dimensions
  const imgs = await Promise.all(glyphKeys.map(k => loadImage(fontMap[k]).then(img => ({ k, img }))));
  let maxW = 0, maxH = 0;
  imgs.forEach(o=>{ maxW = Math.max(maxW, o.img.width); maxH = Math.max(maxH, o.img.height); });
  const cellW = Math.max(maxW, 32); const cellH = Math.max(maxH, 32);

  // Determine atlas size (simple square packing)
  const cols = Math.ceil(Math.sqrt(imgs.length));
  const rows = Math.ceil(imgs.length / cols);
  const atlasW = cols * cellW; const atlasH = rows * cellH;

  const atlas = document.createElement('canvas'); atlas.width = atlasW; atlas.height = atlasH; const actx = atlas.getContext('2d');
  // white background
  actx.fillStyle = '#ffffff'; actx.fillRect(0,0,atlasW,atlasH);

  // Place each glyph
  const glyphMeta = {};
  imgs.forEach((o, idx)=>{
    const col = idx % cols; const row = Math.floor(idx/cols);
    const x = col*cellW; const y = row*cellH;
    // draw centered
    const dw = o.img.width; const dh = o.img.height;
    const dx = x + Math.floor((cellW - dw)/2); const dy = y + Math.floor((cellH - dh)/2);
    actx.drawImage(o.img, dx, dy, dw, dh);
    glyphMeta[o.k] = {x:dx, y:dy, w:dw, h:dh, page:0, xoffset:0, yoffset:0, xadvance:dw+2};
  });

  // Build BMFont .fnt in text format (xml or plain). We'll produce plain text fnt.
  const lines = [];
  lines.push(`info face="${familyName}" size=${Math.max(cellH, cellW)} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1`);
  lines.push(`common lineHeight=${cellH} base=26 scaleW=${atlasW} scaleH=${atlasH} pages=1 packed=0`);
  lines.push(`page id=0 file="${familyName}.png"`);
  lines.push(`chars count=${imgs.length}`);
  let idCounter = 0;
  imgs.forEach(o=>{
    const g = glyphMeta[o.k];
    const ch = o.k;
    const code = ch.codePointAt(0);
    lines.push(`char id=${code}   x=${g.x}    y=${g.y}    width=${g.w}    height=${g.h}    xoffset=${g.xoffset}    yoffset=${g.yoffset}    xadvance=${g.xadvance}    page=${g.page}    chnl=0`);
    idCounter++;
  });
  const fntText = lines.join('\n');

  // Export atlas as PNG data
  const atlasDataURL = atlas.toDataURL('image/png');
  // Build zip
  const zip = new JSZip();
  zip.file(`${familyName}.fnt`, fntText);
  // Convert dataURL to binary
  const imgData = dataURLToUint8Array(atlasDataURL);
  zip.file(`${familyName}.png`, imgData, {binary:true});
  const content = await zip.generateAsync({type:'blob'});
  return content;
}

function loadImage(src){
  return new Promise((resolve,reject)=>{
    const img = new Image();
    img.onload = ()=>resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function dataURLToUint8Array(dataURL){
  const arr = dataURL.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length; const u8 = new Uint8Array(n);
  while(n--) u8[n] = bstr.charCodeAt(n);
  return u8;
}

exportFontBtn.addEventListener('click', async ()=>{
  try{
    exportFontBtn.disabled = true;
    exportFontBtn.textContent = 'Building...';
    const blob = await buildBitmapFontAndZip('DIYFont');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'DIYFont.zip'; a.click();
    URL.revokeObjectURL(url);
  }catch(err){ alert('Export failed: '+err.message); console.error(err); }
  finally{ exportFontBtn.disabled = false; exportFontBtn.textContent = 'Export Font'; }
});

exportTTFBtn.addEventListener('click', async () => {
  exportTTFBtn.disabled = true;
  exportTTFBtn.textContent = 'Building...';
  try {
    const font = await buildTTFFromBitmaps(fontMap);
    const arrayBuffer = font.toArrayBuffer();
    const blob = new Blob([arrayBuffer], { type: 'font/ttf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'DIYFont.ttf';
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    alert('TTF export failed: ' + err.message);
    console.error(err);
  } finally {
    exportTTFBtn.disabled = false;
    exportTTFBtn.textContent = 'Export TTF';
  }
});

async function buildTTFFromBitmaps(fontMap) {
  // Use opentype.js to build a font from bitmap glyphs
  // Each glyph will be traced using potrace for vector outline
  const glyphs = [];
  const emSize = 1024;
  const ascent = 800;
  const descent = -200;
  for (const ch of Object.keys(fontMap)) {
    const img = await loadImage(fontMap[ch]);
    // Draw image to canvas
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    // Use potrace to trace the bitmap to SVG path
    const trace = await new Promise((resolve, reject) => {
      Potrace.trace(canvas, function(err, svg) {
        if (err) reject(err);
        else resolve(svg);
      });
    });
    // Extract SVG path 'd' attribute
    const dMatch = trace.match(/<path[^>]*d="([^"]+)"/);
    let svgPath = dMatch ? dMatch[1] : null;
    if (!svgPath) continue;
    // Convert SVG path to opentype.js Path
    const otPath = svgPathToOpenTypePath(svgPath, img.width, img.height, emSize);
    // Calculate advanceWidth
    const advanceWidth = emSize * 0.8;
    glyphs.push(new opentype.Glyph({
      name: ch,
      unicode: ch.codePointAt(0),
      advanceWidth: advanceWidth,
      path: otPath
    }));
  }
  // Add .notdef glyph
  glyphs.unshift(new opentype.Glyph({
    name: '.notdef',
    unicode: 0,
    advanceWidth: emSize / 2,
    path: new opentype.Path()
  }));
  // Build font
  return new opentype.Font({
    familyName: 'DIYFont',
    styleName: 'Regular',
    unitsPerEm: emSize,
    ascender: ascent,
    descender: descent,
    glyphs: glyphs
  });
}

// Convert SVG path string to opentype.js Path
function svgPathToOpenTypePath(svgPath, imgW, imgH, emSize) {
  // Improved SVG path parser for opentype.js Path
  const path = new opentype.Path();
  const scaleX = emSize / imgW;
  const scaleY = emSize / imgH;
  let cx = 0, cy = 0;
  let startX = 0, startY = 0;
  let lastCmd = '';
  // Tokenize SVG path
  const tokens = svgPath.match(/([a-zA-Z])|(-?\d*\.?\d+)/g) || [];
  let i = 0;
  function nextNum() { return parseFloat(tokens[++i]); }
  while (i < tokens.length) {
    let cmd = tokens[i];
    if (/[a-zA-Z]/.test(cmd)) {
      lastCmd = cmd;
      i++;
    } else {
      cmd = lastCmd;
    }
    if (cmd === 'M' || cmd === 'm') {
      let x = nextNum(), y = nextNum();
      if (cmd === 'm') { x += cx; y += cy; }
      cx = x; cy = y;
      startX = cx; startY = cy;
      path.moveTo(cx * scaleX, emSize - cy * scaleY);
    } else if (cmd === 'L' || cmd === 'l') {
      let x = nextNum(), y = nextNum();
      if (cmd === 'l') { x += cx; y += cy; }
      cx = x; cy = y;
      path.lineTo(cx * scaleX, emSize - cy * scaleY);
    } else if (cmd === 'H' || cmd === 'h') {
      let x = nextNum();
      if (cmd === 'h') x += cx;
      cx = x;
      path.lineTo(cx * scaleX, emSize - cy * scaleY);
    } else if (cmd === 'V' || cmd === 'v') {
      let y = nextNum();
      if (cmd === 'v') y += cy;
      cy = y;
      path.lineTo(cx * scaleX, emSize - cy * scaleY);
    } else if (cmd === 'C' || cmd === 'c') {
      let x1 = nextNum(), y1 = nextNum(), x2 = nextNum(), y2 = nextNum(), x = nextNum(), y = nextNum();
      if (cmd === 'c') {
        x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy;
      }
      path.curveTo(x1 * scaleX, emSize - y1 * scaleY, x2 * scaleX, emSize - y2 * scaleY, x * scaleX, emSize - y * scaleY);
      cx = x; cy = y;
    } else if (cmd === 'Q' || cmd === 'q') {
      let x1 = nextNum(), y1 = nextNum(), x = nextNum(), y = nextNum();
      if (cmd === 'q') {
        x1 += cx; y1 += cy; x += cx; y += cy;
      }
      // opentype.js does not have quadraticTo, so approximate with curveTo
      path.curveTo(x1 * scaleX, emSize - y1 * scaleY, x * scaleX, emSize - y * scaleY, x * scaleX, emSize - y * scaleY);
      cx = x; cy = y;
    } else if (cmd === 'Z' || cmd === 'z') {
      path.close();
      cx = startX; cy = startY;
    }
    // Ignore unsupported commands (A, S, T)
  }
  return path;
}

// I want to add a way to export the saved letters as a TTF font file.
// This requires converting the bitmap images into vector outlines.
// I'll use the opentype.js library to create the TTF font and potrace to trace the bitmaps into vector paths.
// The following code implements this functionality.

async function exportFontAsTTF(font) {
  const ttfData = await opentype.toTTF(font);
  const blob = new Blob([ttfData], { type: 'font/ttf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'DIYFont.ttf';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Note: Ensure opentype.js and potrace libraries are included in your HTML for this to work.
// How would I include opentype.js and potrace in my HTML file?
// You can include them via CDN links in your HTML file's <head> section like this:
/*
<script src="https://cdnjs.cloudflare.com/ajax/libs/opentype.js/1.3.4/opentype.min.js"></script>
<script src="https://unpkg.com/potrace@1.0.0/dist/potrace.min.js"></script>
*/