// Chocolate Landing Page Interactivity Engine

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const popupForgive = document.getElementById('popupForgive');
  const popupReject = document.getElementById('popupReject');
  const successCard = document.getElementById('successCard');
  const btnAccept = document.getElementById('btnAccept');
  const btnReject = document.getElementById('btnReject');
  const btnRestart = document.getElementById('btnRestart');
  const canvas = document.getElementById('chocolateCanvas');
  const ctx = canvas.getContext('2d');

  // Animation State
  let celebrate = false;
  let animationFrameId = null;
  const particles = [];
  const settledParticles = [];
  const maxParticles = 24; // Fewer active falling items because they compile at the bottom
  const maxCelebrateParticles = 55;
  const maxSettledParticles = 40; // Keeps pile height contained

  // Load Chocolate Images
  const rawChoc1 = new Image();
  rawChoc1.src = 'assets/dairy_milk.png';
  const rawChoc2 = new Image();
  rawChoc2.src = 'assets/five_star.png';

  let imgChoc1, imgChoc2;

  // Flood-fill background remover to make white backgrounds fully transparent
  function removeWhiteBackground(img) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    tempCanvas.width = w;
    tempCanvas.height = h;
    
    // Draw original image onto offscreen canvas
    tempCtx.drawImage(img, 0, 0);
    
    const imgData = tempCtx.getImageData(0, 0, w, h);
    const data = imgData.data;
    
    const visited = new Uint8Array(w * h);
    const queue = [];
    const threshold = 190; // Pixels with R,G,B values > 190 are considered background white/grey shadows
    
    function enqueue(idx) {
      if (!visited[idx]) {
        visited[idx] = 1;
        queue.push(idx);
      }
    }
    
    // Enqueue outer border pixels
    for (let x = 0; x < w; x++) {
      enqueue(x);
      enqueue(x + (h - 1) * w);
    }
    for (let y = 1; y < h - 1; y++) {
      enqueue(y * w);
      enqueue((w - 1) + y * w);
    }
    
    let head = 0;
    while (head < queue.length) {
      const idx = queue[head++];
      const pxIdx = idx * 4;
      const r = data[pxIdx];
      const g = data[pxIdx + 1];
      const b = data[pxIdx + 2];
      
      if (r > threshold && g > threshold && b > threshold) {
        data[pxIdx + 3] = 0; // Set Alpha to 0 (fully transparent)
        
        const x = idx % w;
        const y = (idx / w) | 0;
        
        // Push 4-way neighbors
        if (x + 1 < w) enqueue(idx + 1);
        if (x - 1 >= 0) enqueue(idx - 1);
        if (y + 1 < h) enqueue(idx + w);
        if (y - 1 >= 0) enqueue(idx - w);
      }
    }
    
    tempCtx.putImageData(imgData, 0, 0);
    return tempCanvas;
  }

  let imagesLoaded = 0;
  const onImageLoad = () => {
    imagesLoaded++;
    if (imagesLoaded === 2) {
      // Process images to strip white backgrounds
      imgChoc1 = removeWhiteBackground(rawChoc1);
      imgChoc2 = removeWhiteBackground(rawChoc2);
      
      initCanvas();
      animate();
    }
  };
  rawChoc1.onload = onImageLoad;
  rawChoc2.onload = onImageLoad;

  // Proximity Escape Configurations
  const proximityRadius = 150; // px around popup center
  let rejectX = null;
  let rejectY = null;
  
  // Track Mouse
  let mouseX = -9999;
  let mouseY = -9999;

  // Initial Popup Positions (Desktop layout)
  function resetPopupPositions() {
    if (window.innerWidth > 768) {
      // Set to defaults defined in CSS or calculated
      rejectX = window.innerWidth * 0.64;
      rejectY = window.innerHeight * 0.55;
      
      popupForgive.style.left = '36%';
      popupForgive.style.top = '45%';
      popupForgive.style.transform = 'translate(-50%, -50%) scale(1)';
      
      popupReject.style.left = `${rejectX}px`;
      popupReject.style.top = `${rejectY}px`;
      popupReject.style.transform = 'translate(-50%, -50%) scale(1)';
    } else {
      // Flex layout handles positioning on mobile
      popupReject.style.left = '';
      popupReject.style.top = '';
      popupReject.style.transform = '';
      popupForgive.style.left = '';
      popupForgive.style.top = '';
      popupForgive.style.transform = '';
    }
    
    // Reset classes
    popupForgive.classList.add('active');
    popupReject.classList.add('active');
    popupForgive.style.display = 'block';
    popupReject.style.display = 'block';
    successCard.classList.remove('active');
    setTimeout(() => {
      successCard.style.display = 'none';
    }, 800);
  }

  // ----------------------------------------------------
  // Canvas Chocolate Physics Engine
  // ----------------------------------------------------
  
  function initCanvas() {
    resizeCanvas();
    window.addEventListener('resize', () => {
      resizeCanvas();
      resetPopupPositions();
    });
    
    // Create initial particle pool
    for (let i = 0; i < maxParticles; i++) {
      particles.push(createParticle(true));
    }
  }

  function resizeCanvas() {
    const oldHeight = canvas.height;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    // Smoothly shift pile height if viewport resizes
    if (oldHeight > 0 && oldHeight !== canvas.height) {
      const diff = canvas.height - oldHeight;
      settledParticles.forEach(p => {
        p.y += diff;
        p.landingY += diff;
      });
    }
  }

  function createParticle(randomY = false) {
    const scale = 0.08 + Math.random() * 0.05; // Slightly larger scale for chocolate bars
    const y = randomY ? Math.random() * canvas.height : -130;
    
    // Choose a random landing y near the bottom pile
    const landingY = canvas.height - 25 - (Math.random() * 40);
    
    return {
      x: Math.random() * canvas.width,
      y: y,
      landingY: landingY,
      vy: 1.5 + Math.random() * 2.2, // speed
      vx: (Math.random() - 0.5) * 0.3,
      swayRange: 6 + Math.random() * 14,
      swaySpeed: 0.008 + Math.random() * 0.012,
      swayOffset: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.015,
      scale: scale,
      img: Math.random() > 0.5 ? imgChoc1 : imgChoc2,
      type: 'chocolate',
      opacity: 1
    };
  }

  function createHeartParticle() {
    const colors = [
      '#FF4B72', // deep pink
      '#FF6B8B', // light pink
      '#FF2D55', // strawberry red
      '#FF8E53', // golden peach
      '#FFD700'  // gold sparkles
    ];
    return {
      x: Math.random() * canvas.width,
      y: -50,
      vy: 2 + Math.random() * 4,
      vx: (Math.random() - 0.5) * 0.5,
      swayRange: 15 + Math.random() * 20,
      swaySpeed: 0.02 + Math.random() * 0.02,
      swayOffset: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.04,
      scale: 10 + Math.random() * 20, // size in pixels
      img: null,
      type: 'heart',
      color: colors[Math.floor(Math.random() * colors.length)]
    };
  }

  function drawHeart(c, x, y, size, color) {
    c.save();
    c.fillStyle = color;
    c.shadowColor = color;
    c.shadowBlur = 10;
    c.beginPath();
    c.moveTo(x, y + size / 4);
    c.quadraticCurveTo(x, y, x + size / 2, y);
    c.quadraticCurveTo(x + size, y, x + size, y + size / 3);
    c.quadraticCurveTo(x + size, y + (size * 2) / 3, x + size / 2, y + size);
    c.quadraticCurveTo(x, y + (size * 2) / 3, x, y + size / 3);
    c.quadraticCurveTo(x, y, x + size / 2, y);
    c.closePath();
    c.fill();
    c.restore();
  }

  function updateParticles() {
    // 1. Draw and Manage Settled Particles (accumulated at the bottom)
    const fadeCount = settledParticles.length - maxSettledParticles;
    for (let i = 0; i < settledParticles.length; i++) {
      const p = settledParticles[i];
      
      // Gradually fade out oldest accumulated particles to keep pile under control
      if (i < fadeCount) {
        p.opacity -= 0.01;
      }
      
      if (p.opacity <= 0) {
        settledParticles.splice(i, 1);
        i--;
        continue;
      }
      
      ctx.save();
      ctx.globalAlpha = p.opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      
      // Shadow for resting bars
      ctx.shadowColor = 'rgba(80, 20, 30, 0.16)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      
      const size = 1024 * p.scale;
      ctx.drawImage(p.img, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    // 2. Draw & Update Active Falling Particles
    const limit = celebrate ? maxCelebrateParticles : maxParticles;
    
    // Spawn celebration elements if active
    if (celebrate && particles.length < limit && Math.random() < 0.35) {
      if (Math.random() > 0.4) {
        particles.push(createHeartParticle());
      } else {
        particles.push(createParticle(false));
      }
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      if (p.type === 'chocolate') {
        // Update position
        p.y += celebrate ? p.vy * 1.4 : p.vy; // Speed up during celebration
        p.swayOffset += p.swaySpeed;
        
        const currentSway = Math.sin(p.swayOffset) * p.swayRange;
        const actualX = p.x + currentSway;
        
        p.rotation += p.rotSpeed;

        // Check if landed
        if (p.y >= p.landingY) {
          // Freeze position and transfer to settled array
          p.y = p.landingY;
          p.x = actualX; // Freeze at horizontal sway offset
          p.vy = 0;
          p.vx = 0;
          p.rotSpeed = 0;
          p.rotation = (Math.random() - 0.5) * 0.38; // Settle flat/slightly tilted
          p.opacity = 1;
          
          settledParticles.push(p);
          
          // Spawn new falling replacement chocolate at top
          particles[i] = createParticle(false);
          continue;
        }

        // Draw falling chocolate
        ctx.save();
        ctx.translate(actualX, p.y);
        ctx.rotate(p.rotation);
        
        ctx.shadowColor = 'rgba(80, 20, 30, 0.22)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 5;

        const size = 1024 * p.scale;
        ctx.drawImage(p.img, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else if (p.type === 'heart') {
        p.y += p.vy;
        p.swayOffset += p.swaySpeed;
        
        const currentSway = Math.sin(p.swayOffset) * p.swayRange;
        const actualX = p.x + currentSway;
        
        p.rotation += p.rotSpeed;

        ctx.save();
        ctx.translate(actualX, p.y);
        ctx.rotate(p.rotation);
        drawHeart(ctx, -p.scale / 2, -p.scale / 2, p.scale, p.color);
        ctx.restore();

        // Recycle if past screen
        if (p.y > canvas.height + 50) {
          if (celebrate) {
            particles[i] = createHeartParticle();
          } else {
            particles.splice(i, 1);
            i--;
          }
        }
      }
    }
  }

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    updateParticles();
    animationFrameId = requestAnimationFrame(animate);
  }

  // ----------------------------------------------------
  // Reject Popup Evasion (Escape Logic)
  // ----------------------------------------------------

  function escapePopup() {
    if (window.innerWidth <= 768) {
      // On mobile/flex layout, we can jump around by setting absolute styles
      // but let's temporarily force absolute positioning during evasion
      popupReject.style.position = 'absolute';
    }

    const padding = 40;
    const popupWidth = 350;
    const popupHeight = 220;

    // Viewport boundaries
    const minX = popupWidth / 2 + padding;
    const maxX = window.innerWidth - popupWidth / 2 - padding;
    const minY = popupHeight / 2 + padding;
    const maxY = window.innerHeight - popupHeight / 2 - padding;

    // Calculate dynamic vector away from the cursor
    let dx = rejectX - mouseX;
    let dy = rejectY - mouseY;
    let distance = Math.hypot(dx, dy);

    if (distance === 0) {
      dx = 1;
      dy = 1;
      distance = 1.414;
    }

    // Normalized direction vector
    const ndx = dx / distance;
    const ndy = dy / distance;

    // Calculate a jump distance of 200px - 320px
    const jumpDistance = 220 + Math.random() * 100;
    
    // New target centered coordinate
    let targetX = rejectX + ndx * jumpDistance + (Math.random() - 0.5) * 80;
    let targetY = rejectY + ndy * jumpDistance + (Math.random() - 0.5) * 80;

    // Check if target is out of screen bounds. If so, bounce/wrap inward
    if (targetX < minX || targetX > maxX) {
      // Choose random location on the opposite side of mouse x
      targetX = mouseX > window.innerWidth / 2 
        ? minX + Math.random() * (window.innerWidth * 0.4) 
        : maxX - Math.random() * (window.innerWidth * 0.4);
    }
    if (targetY < minY || targetY > maxY) {
      targetY = mouseY > window.innerHeight / 2 
        ? minY + Math.random() * (window.innerHeight * 0.4) 
        : maxY - Math.random() * (window.innerHeight * 0.4);
    }

    // Keep coordinates within absolute bounds
    rejectX = Math.max(minX, Math.min(maxX, targetX));
    rejectY = Math.max(minY, Math.min(maxY, targetY));

    // Apply styles to move the popup
    popupReject.style.left = `${rejectX}px`;
    popupReject.style.top = `${rejectY}px`;
    popupReject.style.transform = 'translate(-50%, -50%) scale(1.05)';
    
    // Return scale to normal shortly after jump
    setTimeout(() => {
      popupReject.style.transform = 'translate(-50%, -50%) scale(1)';
    }, 250);
  }

  // Monitor Mouse Movement
  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;

    if (window.innerWidth > 768 && rejectX !== null && rejectY !== null) {
      // Calculate distance to reject popup center
      const dist = Math.hypot(mouseX - rejectX, mouseY - rejectY);
      
      // If cursor gets inside the Proximity Radius, trigger escape!
      if (dist < proximityRadius) {
        escapePopup();
      }
    }
  });

  // Bulletproof triggers: directly entering the window or hovering the button triggers immediate escape
  popupReject.addEventListener('mouseenter', () => {
    escapePopup();
  });
  
  popupReject.addEventListener('mouseover', (e) => {
    escapePopup();
  });

  // Touch Evasion (Mobile & Tablets)
  popupReject.addEventListener('touchstart', (e) => {
    e.preventDefault(); // prevents click simulation
    if (e.touches && e.touches.length > 0) {
      mouseX = e.touches[0].clientX;
      mouseY = e.touches[0].clientY;
    }
    escapePopup();
  }, { passive: false });

  popupReject.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches && e.touches.length > 0) {
      mouseX = e.touches[0].clientX;
      mouseY = e.touches[0].clientY;
    }
    escapePopup();
  }, { passive: false });

  // Defend against keyboard tab-focus and activation
  btnReject.addEventListener('focus', (e) => {
    e.preventDefault();
    btnReject.blur();
    escapePopup();
  });

  btnReject.addEventListener('click', (e) => {
    e.preventDefault();
    escapePopup();
  });

  // ----------------------------------------------------
  // Success View Navigation & Transitions
  // ----------------------------------------------------
  
  btnAccept.addEventListener('click', () => {
    // Fade out popups
    popupForgive.classList.remove('active');
    popupReject.classList.remove('active');
    
    setTimeout(() => {
      popupForgive.style.display = 'none';
      popupReject.style.display = 'none';
      
      // Activate Success View
      successCard.style.display = 'flex';
      setTimeout(() => {
        successCard.classList.add('active');
      }, 50);
      
      // Trigger celebratory particle mode
      celebrate = true;
      spawnGoldSparkles();
    }, 500);
  });

  // Restart Flow
  btnRestart.addEventListener('click', () => {
    celebrate = false;
    // Clear extra particles
    while (particles.length > maxParticles) {
      particles.pop();
    }
    // Clear settled pile
    settledParticles.length = 0;
    
    successCard.classList.remove('active');
    setTimeout(() => {
      successCard.style.display = 'none';
      resetPopupPositions();
    }, 600);
  });

  // Gold Sparkles Generator on success card load
  function spawnGoldSparkles() {
    const container = document.querySelector('.sparkles-container');
    if (!container) return;
    container.innerHTML = '';
    
    for (let i = 0; i < 20; i++) {
      const sparkle = document.createElement('div');
      sparkle.classList.add('success-sparkle');
      sparkle.style.left = `${Math.random() * 100}%`;
      sparkle.style.top = `${Math.random() * 100}%`;
      sparkle.style.animationDelay = `${Math.random() * 2}s`;
      container.appendChild(sparkle);
    }
  }

  // Initialize page on load
  resetPopupPositions();
});
