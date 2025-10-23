// Basit fotoğraf düzenleyici: yükle, boyut/önayar seç, döndür/çevir, önizle ve indir.
(function(){
  const fileInput = document.getElementById('fileInput');
  const preset = document.getElementById('preset');
  const customSize = document.getElementById('customSize');
  const customW = document.getElementById('customW');
  const customH = document.getElementById('customH');
  const orientation = document.getElementById('orientation');
  const modeSelect = document.getElementById('mode');
  const qualitySelect = document.getElementById('quality');
  const resolutionScaleSelect = document.getElementById('resolutionScale');
  const rotateBtn = document.getElementById('rotateBtn');
  const flipHBtn = document.getElementById('flipHBtn');
  const flipVBtn = document.getElementById('flipVBtn');
  const applyBtn = document.getElementById('applyBtn');
  const autoApplyBtn = document.getElementById('autoApplyBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');

  let img = new Image();
  let imgLoaded = false;
  let rotation = 0; // degrees (0,90,180,270)
  let flipH = false;
  let flipV = false;
  let autoApply = false;

  // Helpers
  function parsePreset(value){
    if(!value) return [800,800];
    if(value === 'custom'){
      const w = parseInt(customW.value,10) || 800;
      const h = parseInt(customH.value,10) || 800;
      return [Math.max(1,w), Math.max(1,h)];
    }
    const parts = value.split('x');
    return [parseInt(parts[0],10)||800, parseInt(parts[1],10)||800];
  }

  function showCustomToggle(){
    customSize.classList.toggle('hidden', preset.value !== 'custom');
  }

  preset.addEventListener('change', showCustomToggle);
  showCustomToggle();

  // Auto-apply toggle
  autoApplyBtn.addEventListener('click', ()=>{
    autoApply = !autoApply;
    autoApplyBtn.textContent = autoApply ? 'Otomatik Uygula ✓' : 'Otomatik Uygula';
    autoApplyBtn.style.background = autoApply ? '#d1fae5' : '';
    if(autoApply && imgLoaded) applyPreview();
  });

  // Auto-apply on control changes
  [preset, customW, customH, orientation, modeSelect, qualitySelect, resolutionScaleSelect].forEach(el => {
    el.addEventListener('change', ()=>{ if(autoApply && imgLoaded) applyPreview(); });
  });

  fileInput.addEventListener('change', (e)=>{
    const f = e.target.files && e.target.files[0];
    if(!f) return;
    const reader = new FileReader();
    reader.onload = function(ev){
      img = new Image();
      img.onload = function(){
        imgLoaded = true;
        // set default custom inputs to image size if empty
        if(!customW.value) customW.value = img.width;
        if(!customH.value) customH.value = img.height;
        applyPreview();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(f);
  });

  rotateBtn.addEventListener('click', ()=>{
    rotation = (rotation + 90) % 360;
    if(autoApply) applyPreview();
  });

  flipHBtn.addEventListener('click', ()=>{ 
    flipH = !flipH; 
    if(autoApply) applyPreview();
  });
  
  flipVBtn.addEventListener('click', ()=>{ 
    flipV = !flipV; 
    if(autoApply) applyPreview();
  });

  applyBtn.addEventListener('click', ()=>{ applyPreview(); });

  downloadBtn.addEventListener('click', ()=>{
    if(!imgLoaded) return;
    const quality = parseFloat(qualitySelect.value);
    const format = quality < 1.0 ? 'image/jpeg' : 'image/png';
    const ext = quality < 1.0 ? 'jpg' : 'png';
    
    canvas.toBlob(function(blob){
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = `edited-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 2000);
    }, format, quality);
  });

  function applyPreview(){
    if(!imgLoaded){
      // clear canvas
      ctx.clearRect(0,0,canvas.width,canvas.height);
      downloadBtn.disabled = true;
      return;
    }

    let [tW,tH] = parsePreset(preset.value);
    
    // Apply resolution scale
    const scale = parseFloat(resolutionScaleSelect.value);
    tW = Math.round(tW * scale);
    tH = Math.round(tH * scale);

    // enforce orientation selection
    const orient = orientation.value;
    if(orient === 'portrait' && tW > tH) [tW,tH] = [tH,tW];
    if(orient === 'landscape' && tH > tW) [tW,tH] = [tH,tW];

    // set canvas size (CSS scales automatically)
    canvas.width = tW;
    canvas.height = tH;
    canvas.style.width = Math.min(tW, 800) + 'px';
    canvas.style.height = 'auto';

    // clear and fill white background for transparency-safe output
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0,0,canvas.width,canvas.height);

    // prepare transform: move to center
    ctx.translate(canvas.width/2, canvas.height/2);
    const rad = rotation * Math.PI / 180;
    ctx.rotate(rad);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

    // effective image dimensions after rotation by 90 or 270 swap
    const rot = rotation % 180 !== 0; // true when 90 or 270
    const effW = rot ? img.height : img.width;
    const effH = rot ? img.width : img.height;

    const mode = modeSelect.value;
    let destW, destH;
    if(mode === 'stretch'){
      destW = canvas.width;
      destH = canvas.height;
      // but since we've rotated the ctx, width/height relate to canvas dims; draw centered
      ctx.drawImage(img, 0,0, img.width, img.height, -destW/2, -destH/2, destW, destH);
    } else {
      const scaleRatio = mode === 'fit'
        ? Math.min(canvas.width / effW, canvas.height / effH)
        : Math.max(canvas.width / effW, canvas.height / effH); // cover
      destW = effW * scaleRatio;
      destH = effH * scaleRatio;
      // draw image centered. drawImage understands original img.width/height (not swapped)
      // When rotated by 90/270, drawImage still draws correctly because ctx rotation was applied.
      ctx.drawImage(img, 0,0, img.width, img.height, -destW/2, -destH/2, destW, destH);
    }

    ctx.restore();

    downloadBtn.disabled = false;
  }

  // initial preview
  applyPreview();

  // expose for debugging (optional)
  window._photoEditor = { applyPreview };

})();
