(() => {
  'use strict';

  const TWO_PI = Math.PI * 2;
  const DEG = Math.PI / 180;

  const elements = {
    canvas: document.getElementById('panoramaCanvas'),
    viewerFrame: document.getElementById('viewerFrame'),
    viewerArea: document.querySelector('.viewer-area'),
    emptyState: document.getElementById('emptyState'),
    loadingState: document.getElementById('loadingState'),
    fileInput: document.getElementById('fileInput'),
    horizontalBtn: document.getElementById('horizontalBtn'),
    verticalBtn: document.getElementById('verticalBtn'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    fullscreenExitBtn: document.getElementById('fullscreenExitBtn'),
    captureBtn: document.getElementById('captureBtn'),
    zoomOutBtn: document.getElementById('zoomOutBtn'),
    zoomInBtn: document.getElementById('zoomInBtn'),
    resetBtn: document.getElementById('resetBtn'),
    autoRotateBtn: document.getElementById('autoRotateBtn'),
    galleryList: document.getElementById('galleryList'),
    galleryEmpty: document.getElementById('galleryEmpty'),
    photoCount: document.getElementById('photoCount'),
    clearGalleryBtn: document.getElementById('clearGalleryBtn'),
    currentPhotoName: document.getElementById('currentPhotoName'),
    exportDescription: document.getElementById('exportDescription'),
    toast: document.getElementById('toast')
  };

  const state = {
    photos: [],
    activePhotoId: null,
    loadSequence: 0,
    format: 'horizontal',
    outputWidth: 1920,
    outputHeight: 1080,
    autoRotate: false,
    dragging: false,
    lastAnimationTime: performance.now(),
    toastTimer: null,
    appFullscreen: false,
    layoutRefreshToken: 0
  };

  class PanoramaRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: true,
        preserveDrawingBuffer: true,
        premultipliedAlpha: false,
        powerPreference: 'high-performance'
      });

      if (!this.gl) {
        throw new Error('Este navegador não oferece suporte a WebGL.');
      }

      this.yaw = 0;
      this.pitch = 0;
      this.fov = 72 * DEG;
      this.hasTexture = false;
      this.textureWidth = 1;
      this.textureHeight = 1;
      this.enhancementEnabled = false;
      this.maxTextureSize = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE);
      this.maxRenderbufferSize = this.gl.getParameter(this.gl.MAX_RENDERBUFFER_SIZE);
      this._initializeProgram();
      this._initializeTexture();
      this.clear();
    }

    _compileShader(type, source) {
      const shader = this.gl.createShader(type);
      this.gl.shaderSource(shader, source);
      this.gl.compileShader(shader);

      if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
        const message = this.gl.getShaderInfoLog(shader) || 'Falha ao compilar shader.';
        this.gl.deleteShader(shader);
        throw new Error(message);
      }
      return shader;
    }

    _initializeProgram() {
      const vertexSource = `
        attribute vec2 aPosition;
        varying vec2 vUv;
        void main() {
          vUv = aPosition * 0.5 + 0.5;
          gl_Position = vec4(aPosition, 0.0, 1.0);
        }
      `;

      const fragmentSource = `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D uTexture;
        uniform float uAspect;
        uniform float uFov;
        uniform float uYaw;
        uniform float uPitch;
        uniform float uHasTexture;
        uniform float uTextureWidth;
        uniform float uTextureHeight;
        uniform float uEnhancement;
        const float PI = 3.14159265358979323846264;

        vec3 samplePanorama(float u, float v) {
          return texture2D(uTexture, vec2(fract(u), clamp(v, 0.0, 1.0))).rgb;
        }

        vec3 applySmartEnhancement(float u, float v, vec3 center) {
          if (uEnhancement < 0.01) return center;

          vec2 texel = vec2(
            1.0 / max(uTextureWidth, 1.0),
            1.0 / max(uTextureHeight, 1.0)
          );

          vec3 left = samplePanorama(u - texel.x, v);
          vec3 right = samplePanorama(u + texel.x, v);
          vec3 up = samplePanorama(u, v - texel.y);
          vec3 down = samplePanorama(u, v + texel.y);
          vec3 localAverage = (left + right + up + down) * 0.25;

          // Realce de nitidez e microcontraste sem alterar a geometria do panorama.
          vec3 sharpened = center + (center - localAverage) * 0.52;
          sharpened = (sharpened - 0.5) * 1.045 + 0.5;

          float luma = dot(sharpened, vec3(0.2126, 0.7152, 0.0722));
          vec3 saturated = mix(vec3(luma), sharpened, 1.045);
          return clamp(mix(center, saturated, uEnhancement), 0.0, 1.0);
        }

        void main() {
          if (uHasTexture < 0.5) {
            gl_FragColor = vec4(0.025, 0.075, 0.09, 1.0);
            return;
          }

          vec2 screen = vUv * 2.0 - 1.0;
          float tanHalfFov = tan(uFov * 0.5);
          vec3 direction = normalize(vec3(
            screen.x * uAspect * tanHalfFov,
            screen.y * tanHalfFov,
            -1.0
          ));

          float cp = cos(uPitch);
          float sp = sin(uPitch);
          direction = vec3(
            direction.x,
            cp * direction.y - sp * direction.z,
            sp * direction.y + cp * direction.z
          );

          float cy = cos(uYaw);
          float sy = sin(uYaw);
          direction = vec3(
            cy * direction.x + sy * direction.z,
            direction.y,
            -sy * direction.x + cy * direction.z
          );

          float longitude = atan(direction.x, -direction.z);
          float latitude = asin(clamp(direction.y, -1.0, 1.0));
          float u = fract(0.5 + longitude / (2.0 * PI));
          float v = clamp(0.5 - latitude / PI, 0.0, 1.0);

          vec3 color = samplePanorama(u, v);
          color = applySmartEnhancement(u, v, color);
          gl_FragColor = vec4(color, 1.0);
        }
      `;

      const vertexShader = this._compileShader(this.gl.VERTEX_SHADER, vertexSource);
      const fragmentShader = this._compileShader(this.gl.FRAGMENT_SHADER, fragmentSource);
      this.program = this.gl.createProgram();
      this.gl.attachShader(this.program, vertexShader);
      this.gl.attachShader(this.program, fragmentShader);
      this.gl.linkProgram(this.program);

      if (!this.gl.getProgramParameter(this.program, this.gl.LINK_STATUS)) {
        throw new Error(this.gl.getProgramInfoLog(this.program) || 'Falha ao iniciar o visualizador.');
      }

      this.gl.deleteShader(vertexShader);
      this.gl.deleteShader(fragmentShader);
      this.gl.useProgram(this.program);

      const vertices = new Float32Array([
        -1, -1,
         1, -1,
        -1,  1,
        -1,  1,
         1, -1,
         1,  1
      ]);

      const buffer = this.gl.createBuffer();
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
      this.gl.bufferData(this.gl.ARRAY_BUFFER, vertices, this.gl.STATIC_DRAW);

      const positionLocation = this.gl.getAttribLocation(this.program, 'aPosition');
      this.gl.enableVertexAttribArray(positionLocation);
      this.gl.vertexAttribPointer(positionLocation, 2, this.gl.FLOAT, false, 0, 0);

      this.uniforms = {
        texture: this.gl.getUniformLocation(this.program, 'uTexture'),
        aspect: this.gl.getUniformLocation(this.program, 'uAspect'),
        fov: this.gl.getUniformLocation(this.program, 'uFov'),
        yaw: this.gl.getUniformLocation(this.program, 'uYaw'),
        pitch: this.gl.getUniformLocation(this.program, 'uPitch'),
        hasTexture: this.gl.getUniformLocation(this.program, 'uHasTexture'),
        textureWidth: this.gl.getUniformLocation(this.program, 'uTextureWidth'),
        textureHeight: this.gl.getUniformLocation(this.program, 'uTextureHeight'),
        enhancement: this.gl.getUniformLocation(this.program, 'uEnhancement')
      };

      this.gl.uniform1i(this.uniforms.texture, 0);
    }

    _initializeTexture() {
      this.texture = this.gl.createTexture();
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.texture);
      this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
      this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
      this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
      this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
      this.gl.texImage2D(
        this.gl.TEXTURE_2D,
        0,
        this.gl.RGBA,
        1,
        1,
        0,
        this.gl.RGBA,
        this.gl.UNSIGNED_BYTE,
        new Uint8Array([7, 21, 25, 255])
      );
    }

    _fitTextureSource(image) {
      if (image.naturalWidth <= this.maxTextureSize && image.naturalHeight <= this.maxTextureSize) {
        return image;
      }

      const scale = Math.min(
        this.maxTextureSize / image.naturalWidth,
        this.maxTextureSize / image.naturalHeight
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.floor(image.naturalHeight * scale));
      const context = canvas.getContext('2d', { alpha: false });
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    }

    setImage(image, enhancementEnabled = false) {
      const source = this._fitTextureSource(image);
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.texture);
      this.gl.pixelStorei(this.gl.UNPACK_FLIP_Y_WEBGL, false);
      this.gl.pixelStorei(this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      this.gl.texImage2D(
        this.gl.TEXTURE_2D,
        0,
        this.gl.RGBA,
        this.gl.RGBA,
        this.gl.UNSIGNED_BYTE,
        source
      );
      this.textureWidth = source.naturalWidth || source.width || 1;
      this.textureHeight = source.naturalHeight || source.height || 1;
      this.enhancementEnabled = Boolean(enhancementEnabled);
      this.hasTexture = true;
      this.resetView();
      this.render();
    }

    setEnhancement(enabled) {
      this.enhancementEnabled = Boolean(enabled);
      this.render();
    }

    clear() {
      this.hasTexture = false;
      this.textureWidth = 1;
      this.textureHeight = 1;
      this.enhancementEnabled = false;
      this.resetView();
      this.render();
    }

    resetView() {
      this.yaw = 0;
      this.pitch = 0;
      this.fov = 72 * DEG;
    }

    setFovDegrees(value) {
      this.fov = clamp(value, 28, 100) * DEG;
    }

    getFovDegrees() {
      return this.fov / DEG;
    }

    resizeToDisplaySize() {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2.5);
      const width = Math.max(1, Math.round(rect.width * pixelRatio));
      const height = Math.max(1, Math.round(rect.height * pixelRatio));

      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width;
        this.canvas.height = height;
      }
      this.render();
    }

    render(width = this.canvas.width, height = this.canvas.height) {
      if (!width || !height) return;
      this.gl.viewport(0, 0, width, height);
      this.gl.useProgram(this.program);
      this.gl.uniform1f(this.uniforms.aspect, width / height);
      this.gl.uniform1f(this.uniforms.fov, this.fov);
      this.gl.uniform1f(this.uniforms.yaw, this.yaw);
      this.gl.uniform1f(this.uniforms.pitch, this.pitch);
      this.gl.uniform1f(this.uniforms.hasTexture, this.hasTexture ? 1 : 0);
      this.gl.uniform1f(this.uniforms.textureWidth, this.textureWidth || 1);
      this.gl.uniform1f(this.uniforms.textureHeight, this.textureHeight || 1);
      this.gl.uniform1f(this.uniforms.enhancement, this.enhancementEnabled ? 1 : 0);
      this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
    }

    async exportBlob(width, height) {
      if (!this.hasTexture) {
        throw new Error('Nenhuma imagem está carregada.');
      }

      const originalWidth = this.canvas.width;
      const originalHeight = this.canvas.height;
      this.canvas.width = width;
      this.canvas.height = height;
      this.render(width, height);

      const blob = await new Promise((resolve, reject) => {
        this.canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error('Não foi possível gerar o arquivo da imagem.'));
        }, 'image/jpeg', 0.95);
      });

      this.canvas.width = originalWidth;
      this.canvas.height = originalHeight;
      this.render(originalWidth, originalHeight);
      return blob;
    }
  }

  let renderer;

  try {
    renderer = new PanoramaRenderer(elements.canvas);
  } catch (error) {
    elements.emptyState.innerHTML = `
      <strong>Não foi possível abrir o visualizador 360°</strong>
      <span>${escapeHtml(error.message)}</span>
    `;
    elements.captureBtn.disabled = true;
    elements.fileInput.disabled = true;
    showToast(error.message, true);
    return;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function makeId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return `foto-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return 'Imagem local';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function showToast(message, isError = false) {
    window.clearTimeout(state.toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.toggle('is-error', isError);
    elements.toast.classList.add('is-visible');
    state.toastTimer = window.setTimeout(() => {
      elements.toast.classList.remove('is-visible');
    }, 3400);
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('O navegador não conseguiu ler esta imagem.'));
      image.src = url;
    });
  }

  function isEquirectangular(width, height) {
    if (!width || !height) return false;
    const ratio = width / height;
    return ratio >= 1.85 && ratio <= 2.15;
  }

  function setLoading(isLoading) {
    elements.loadingState.hidden = !isLoading;
  }

  async function addPhotoFromUrl({ name, url, size = 0, objectUrl = false, select = true }) {
    const image = await loadImage(url);
    const photo = {
      id: makeId(),
      name,
      url,
      size,
      width: image.naturalWidth,
      height: image.naturalHeight,
      objectUrl,
      image
    };
    state.photos.push(photo);
    renderGallery();
    if (select) await selectPhoto(photo.id);
    return photo;
  }

  async function selectPhoto(photoId) {
    const photo = state.photos.find((item) => item.id === photoId);
    if (!photo) return;

    const sequence = ++state.loadSequence;
    setLoading(true);

    try {
      const image = photo.image || await loadImage(photo.url);
      if (sequence !== state.loadSequence) return;
      photo.image = image;
      renderer.setImage(image, false);
      state.activePhotoId = photo.id;
      state.autoRotate = false;
      updateAutoRotateButton();
      elements.emptyState.hidden = true;
      elements.captureBtn.disabled = false;
      elements.currentPhotoName.textContent = photo.name;
      updateExportDescription(photo);
      renderGallery();
      renderer.resizeToDisplaySize();

      if (!isEquirectangular(photo.width, photo.height)) {
        showToast('A imagem foi aberta, mas não possui a proporção 2:1 recomendada para panoramas 360°.', true);
      }
    } catch (error) {
      showToast(error.message, true);
    } finally {
      if (sequence === state.loadSequence) setLoading(false);
    }
  }

  function removePhoto(photoId) {
    const index = state.photos.findIndex((item) => item.id === photoId);
    if (index < 0) return;

    const [removed] = state.photos.splice(index, 1);
    if (removed.objectUrl) URL.revokeObjectURL(removed.url);

    if (state.activePhotoId === photoId) {
      state.activePhotoId = null;
      const next = state.photos[index] || state.photos[index - 1] || state.photos[0];
      if (next) {
        selectPhoto(next.id);
      } else {
        clearViewer();
      }
    }

    renderGallery();
  }

  function clearViewer() {
    ++state.loadSequence;
    renderer.clear();
    state.activePhotoId = null;
    state.autoRotate = false;
    updateAutoRotateButton();
    elements.emptyState.hidden = false;
    elements.loadingState.hidden = true;
    elements.captureBtn.disabled = true;
    elements.currentPhotoName.textContent = 'Nenhuma imagem selecionada';
    updateExportDescription(null);
  }

  function clearGallery() {
    state.photos.forEach((photo) => {
      if (photo.objectUrl) URL.revokeObjectURL(photo.url);
    });
    state.photos = [];
    clearViewer();
    renderGallery();
    showToast('As imagens desta sessão foram removidas.');
  }

  function renderGallery() {
    elements.galleryList.replaceChildren();
    elements.photoCount.textContent = String(state.photos.length);
    elements.galleryEmpty.hidden = state.photos.length !== 0;
    elements.galleryList.hidden = state.photos.length === 0;
    elements.clearGalleryBtn.disabled = state.photos.length === 0;

    state.photos.forEach((photo) => {
      const item = document.createElement('div');
      item.className = `gallery-item${photo.id === state.activePhotoId ? ' is-active' : ''}`;
      item.tabIndex = 0;
      item.setAttribute('role', 'button');
      item.setAttribute('aria-label', `Visualizar ${photo.name}`);

      const thumb = document.createElement('img');
      thumb.className = 'gallery-thumb';
      thumb.src = photo.url;
      thumb.alt = '';

      const meta = document.createElement('div');
      meta.className = 'gallery-meta';
      const name = document.createElement('strong');
      name.textContent = photo.name;
      const details = document.createElement('span');
      details.textContent = `${photo.width} × ${photo.height} px • ${formatBytes(photo.size)}`;
      meta.append(name, details);

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'delete-photo';
      deleteButton.title = 'Remover da sessão';
      deleteButton.setAttribute('aria-label', `Remover ${photo.name}`);
      deleteButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13"/></svg>';
      deleteButton.addEventListener('click', (event) => {
        event.stopPropagation();
        removePhoto(photo.id);
      });

      const activate = () => selectPhoto(photo.id);
      item.addEventListener('click', activate);
      item.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      });

      item.append(thumb, meta, deleteButton);
      elements.galleryList.appendChild(item);
    });
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []).filter((file) => file.type.startsWith('image/'));
    if (!files.length) {
      showToast('Selecione pelo menos uma imagem JPG, PNG ou WebP.', true);
      return;
    }

    let firstNewId = null;
    let failures = 0;
    setLoading(true);

    for (const file of files) {
      const url = URL.createObjectURL(file);
      try {
        const photo = await addPhotoFromUrl({
          name: file.name,
          url,
          size: file.size,
          objectUrl: true,
          select: false
        });
        if (!firstNewId) firstNewId = photo.id;
      } catch (error) {
        failures += 1;
        URL.revokeObjectURL(url);
      }
    }

    setLoading(false);
    elements.fileInput.value = '';

    if (firstNewId) await selectPhoto(firstNewId);
    if (failures) showToast(`${failures} arquivo(s) não puderam ser carregados.`, true);
    else showToast(`${files.length} imagem(ns) adicionada(s) à sessão.`);
  }

  let rendererResizeTimer = null;

  function isAppFullscreen() {
    return state.appFullscreen && elements.viewerFrame.classList.contains('is-app-fullscreen');
  }

  function syncViewportHeight() {
    if (window.matchMedia('(max-width: 900px)').matches) return;
    const viewportHeight = Math.round(
      window.visualViewport?.height ||
      window.innerHeight ||
      document.documentElement.clientHeight ||
      0
    );
    if (viewportHeight > 0) {
      document.documentElement.style.setProperty('--app-height', `${viewportHeight}px`);
    }
  }

  function resizeRendererNow() {
    void elements.viewerFrame.getBoundingClientRect();
    renderer.resizeToDisplaySize();
  }

  function scheduleRendererResize(delay = 0) {
    window.clearTimeout(rendererResizeTimer);
    const run = () => {
      resizeRendererNow();
      requestAnimationFrame(() => {
        resizeRendererNow();
        requestAnimationFrame(resizeRendererNow);
      });
    };
    if (delay > 0) rendererResizeTimer = window.setTimeout(run, delay);
    else {
      run();
      rendererResizeTimer = window.setTimeout(run, 90);
    }
  }

  function fitViewerFrame() {
    if (isAppFullscreen()) {
      elements.viewerFrame.style.removeProperty('width');
      elements.viewerFrame.style.removeProperty('height');
      scheduleRendererResize();
      return;
    }

    const areaWidth = elements.viewerArea.clientWidth;
    const areaHeight = elements.viewerArea.clientHeight;
    if (areaWidth < 1 || areaHeight < 1) return;

    const areaStyle = window.getComputedStyle(elements.viewerArea);
    const horizontalPadding = parseFloat(areaStyle.paddingLeft || '0') + parseFloat(areaStyle.paddingRight || '0');
    const verticalPadding = parseFloat(areaStyle.paddingTop || '0') + parseFloat(areaStyle.paddingBottom || '0');
    const availableWidth = Math.max(1, areaWidth - horizontalPadding);
    const availableHeight = Math.max(1, areaHeight - verticalPadding);
    const ratio = state.format === 'horizontal' ? 16 / 9 : 9 / 16;

    let width;
    let height;
    if (availableWidth / availableHeight > ratio) {
      height = availableHeight;
      width = height * ratio;
    } else {
      width = availableWidth;
      height = width / ratio;
    }

    elements.viewerFrame.style.width = `${Math.max(1, width).toFixed(2)}px`;
    elements.viewerFrame.style.height = `${Math.max(1, height).toFixed(2)}px`;
    scheduleRendererResize();
  }

  function updateExportDescription() {
    elements.exportDescription.textContent = `Saída selecionada: ${state.outputWidth} × ${state.outputHeight} px`;
  }

  function setFormat(format) {
    state.format = format;
    const isHorizontal = format === 'horizontal';
    state.outputWidth = isHorizontal ? 1920 : 1080;
    state.outputHeight = isHorizontal ? 1080 : 1920;

    elements.horizontalBtn.classList.toggle('is-active', isHorizontal);
    elements.verticalBtn.classList.toggle('is-active', !isHorizontal);
    elements.horizontalBtn.setAttribute('aria-pressed', String(isHorizontal));
    elements.verticalBtn.setAttribute('aria-pressed', String(!isHorizontal));
    elements.viewerFrame.classList.toggle('is-horizontal', isHorizontal);
    elements.viewerFrame.classList.toggle('is-vertical', !isHorizontal);
    updateExportDescription();

    fitViewerFrame();
    scheduleRendererResize();
    window.setTimeout(() => {
      fitViewerFrame();
      scheduleRendererResize();
    }, 80);
  }

  function updateAutoRotateButton() {
    elements.autoRotateBtn.classList.toggle('is-active', state.autoRotate);
    elements.autoRotateBtn.title = state.autoRotate ? 'Pausar giro automático' : 'Ativar giro automático';
    elements.autoRotateBtn.setAttribute('aria-label', elements.autoRotateBtn.title);
  }

  function updateFullscreenButton() {
    elements.fullscreenBtn.lastChild.textContent = state.appFullscreen ? ' Sair da tela cheia' : ' Tela cheia';
  }

  function toggleFullscreen() {
    state.appFullscreen = !state.appFullscreen;
    document.body.classList.toggle('is-viewer-fullscreen', state.appFullscreen);
    elements.viewerFrame.classList.toggle('is-app-fullscreen', state.appFullscreen);
    elements.viewerFrame.style.removeProperty('width');
    elements.viewerFrame.style.removeProperty('height');
    updateFullscreenButton();
    scheduleRendererResize();
    window.setTimeout(() => {
      fitViewerFrame();
      scheduleRendererResize();
    }, 120);
  }

  function sanitizeFilename(value) {
    return String(value || 'imagem-360')
      .replace(/\.[^.]+$/, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'imagem-360';
  }

  function downloadBlob(blob, filename) {
    if (!(blob instanceof Blob)) {
      throw new Error('O arquivo gerado é inválido. Tente novamente.');
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || 'imagem-360.jpg';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function captureCurrentView() {
    const photo = state.photos.find((item) => item.id === state.activePhotoId);
    if (!photo || !renderer.hasTexture) {
      showToast('Carregue uma imagem antes de salvar o print.', true);
      return;
    }

    const originalText = elements.captureBtn.lastChild.textContent;
    elements.captureBtn.disabled = true;
    elements.captureBtn.lastChild.textContent = ' Gerando imagem…';

    try {
      let width = state.outputWidth;
      let height = state.outputHeight;
      const maxSide = Math.min(renderer.maxRenderbufferSize || 8192, 8192);
      if (Math.max(width, height) > maxSide) {
        const factor = maxSide / Math.max(width, height);
        width = Math.round(width * factor);
        height = Math.round(height * factor);
      }

      const blob = await renderer.exportBlob(width, height);
      const formatLabel = state.format === 'horizontal' ? 'horizontal' : 'vertical';
      downloadBlob(blob, `${sanitizeFilename(photo.name)}-${formatLabel}-${width}x${height}.jpg`);
      showToast(`Print salvo em ${width} × ${height} px.`);
    } catch (error) {
      showToast(error.message, true);
    } finally {
      elements.captureBtn.disabled = false;
      elements.captureBtn.lastChild.textContent = originalText;
      renderer.resizeToDisplaySize();
    }
  }

  function bindViewerInteraction() {
    const pointers = new Map();
    let lastPoint = null;
    let lastPinchDistance = null;

    const pointerDistance = () => {
      const values = Array.from(pointers.values());
      if (values.length < 2) return null;
      return Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
    };

    elements.canvas.addEventListener('pointerdown', (event) => {
      if (!renderer.hasTexture) return;
      elements.canvas.setPointerCapture?.(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      state.dragging = true;
      elements.canvas.classList.add('is-dragging');
      state.autoRotate = false;
      updateAutoRotateButton();

      if (pointers.size === 1) {
        lastPoint = { x: event.clientX, y: event.clientY };
        lastPinchDistance = null;
      } else if (pointers.size === 2) {
        lastPinchDistance = pointerDistance();
        lastPoint = null;
      }
    });

    elements.canvas.addEventListener('pointermove', (event) => {
      if (!pointers.has(event.pointerId) || !renderer.hasTexture) return;
      event.preventDefault();
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pointers.size === 1 && lastPoint) {
        const dx = event.clientX - lastPoint.x;
        const dy = event.clientY - lastPoint.y;
        const sensitivity = 0.0028 * (renderer.getFovDegrees() / 72);
        renderer.yaw += dx * sensitivity;
        renderer.pitch = clamp(renderer.pitch + dy * sensitivity, -89 * DEG, 89 * DEG);
        renderer.yaw %= TWO_PI;
        lastPoint = { x: event.clientX, y: event.clientY };
      } else if (pointers.size >= 2) {
        const distance = pointerDistance();
        if (distance && lastPinchDistance) {
          const nextFov = renderer.getFovDegrees() * (lastPinchDistance / distance);
          renderer.setFovDegrees(nextFov);
        }
        lastPinchDistance = distance;
      }
    }, { passive: false });

    const releasePointer = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size === 0) {
        state.dragging = false;
        elements.canvas.classList.remove('is-dragging');
        lastPoint = null;
        lastPinchDistance = null;
      } else if (pointers.size === 1) {
        const remaining = Array.from(pointers.values())[0];
        lastPoint = { ...remaining };
        lastPinchDistance = null;
      }
    };

    elements.canvas.addEventListener('pointerup', releasePointer);
    elements.canvas.addEventListener('pointercancel', releasePointer);
    elements.canvas.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse' && pointers.has(event.pointerId)) releasePointer(event);
    });

    elements.canvas.addEventListener('wheel', (event) => {
      if (!renderer.hasTexture) return;
      event.preventDefault();
      renderer.setFovDegrees(renderer.getFovDegrees() + event.deltaY * 0.035);
    }, { passive: false });

    elements.viewerFrame.addEventListener('keydown', (event) => {
      if (!renderer.hasTexture) return;
      const angleStep = 5 * DEG;
      let handled = true;
      switch (event.key) {
        case 'ArrowLeft': renderer.yaw += angleStep; break;
        case 'ArrowRight': renderer.yaw -= angleStep; break;
        case 'ArrowUp': renderer.pitch = clamp(renderer.pitch - angleStep, -89 * DEG, 89 * DEG); break;
        case 'ArrowDown': renderer.pitch = clamp(renderer.pitch + angleStep, -89 * DEG, 89 * DEG); break;
        case '+':
        case '=': renderer.setFovDegrees(renderer.getFovDegrees() - 6); break;
        case '-': renderer.setFovDegrees(renderer.getFovDegrees() + 6); break;
        case '0': renderer.resetView(); break;
        default: handled = false;
      }
      if (handled) event.preventDefault();
    });
  }

  function animate(time) {
    const delta = Math.min(50, time - state.lastAnimationTime);
    state.lastAnimationTime = time;
    if (state.autoRotate && renderer.hasTexture && !state.dragging) {
      renderer.yaw -= delta * 0.00008;
    }
    renderer.render();
    requestAnimationFrame(animate);
  }

  elements.fileInput.addEventListener('change', (event) => handleFiles(event.target.files));
  elements.horizontalBtn.addEventListener('click', () => setFormat('horizontal'));
  elements.verticalBtn.addEventListener('click', () => setFormat('vertical'));
  elements.fullscreenBtn.addEventListener('click', toggleFullscreen);
  elements.fullscreenExitBtn.addEventListener('click', toggleFullscreen);
  elements.captureBtn.addEventListener('click', captureCurrentView);
  elements.clearGalleryBtn.addEventListener('click', clearGallery);
  elements.zoomOutBtn.addEventListener('click', () => renderer.setFovDegrees(renderer.getFovDegrees() + 8));
  elements.zoomInBtn.addEventListener('click', () => renderer.setFovDegrees(renderer.getFovDegrees() - 8));
  elements.resetBtn.addEventListener('click', () => {
    renderer.resetView();
    state.autoRotate = false;
    updateAutoRotateButton();
  });
  elements.autoRotateBtn.addEventListener('click', () => {
    if (!renderer.hasTexture) return;
    state.autoRotate = !state.autoRotate;
    updateAutoRotateButton();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.appFullscreen) toggleFullscreen();
  });

  if ('ResizeObserver' in window) {
    const areaResizeObserver = new ResizeObserver(() => fitViewerFrame());
    areaResizeObserver.observe(elements.viewerArea);

    // O canvas precisa acompanhar diretamente cada mudança real do quadro,
    // inclusive ao alternar horizontal/vertical e ao entrar/sair da tela cheia.
    const frameResizeObserver = new ResizeObserver(() => scheduleRendererResize());
    frameResizeObserver.observe(elements.viewerFrame);
  }

  const handleViewportChange = () => {
    syncViewportHeight();
    fitViewerFrame();
    scheduleRendererResize();
  };

  window.addEventListener('resize', handleViewportChange);
  window.visualViewport?.addEventListener('resize', handleViewportChange);
  window.visualViewport?.addEventListener('scroll', handleViewportChange);
  window.addEventListener('orientationchange', () => window.setTimeout(handleViewportChange, 180));
  window.addEventListener('beforeunload', () => {
    state.photos.forEach((photo) => {
      if (photo.objectUrl) URL.revokeObjectURL(photo.url);
    });
  });

  syncViewportHeight();
  bindViewerInteraction();
  renderGallery();
  setFormat('horizontal');
  updateAutoRotateButton();
  elements.captureBtn.disabled = true;
  requestAnimationFrame(animate);

})();
