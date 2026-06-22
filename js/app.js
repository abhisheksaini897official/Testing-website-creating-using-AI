(() => {
  const FRAME_COUNT = 180;
  const FRAME_PATH = (i) => `frames/frame_${String(i).padStart(4, "0")}.webp`;
  const IMAGE_SCALE = 0.86;
  const FRAME_SPEED = 2.0;

  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const canvasWrap = document.getElementById("canvas-wrap");
  const heroSection = document.getElementById("hero");
  const darkOverlay = document.getElementById("dark-overlay");
  const scrollContainer = document.getElementById("scroll-container");
  const loader = document.getElementById("loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPercent = document.getElementById("loader-percent");

  const frames = new Array(FRAME_COUNT);
  let currentFrame = -1;
  let bgColor = "#ECE3D4";
  let sampleCounter = 0;

  /* ---------- Frame preloading ---------- */
  let loadedCount = 0;
  function loadFrame(i) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        frames[i - 1] = img;
        loadedCount++;
        const pct = Math.round((loadedCount / FRAME_COUNT) * 100);
        loaderBar.style.width = pct + "%";
        loaderPercent.textContent = pct + "%";
        resolve();
      };
      img.onerror = resolve;
      img.src = FRAME_PATH(i);
    });
  }

  async function preloadFrames() {
    const fastBatch = [];
    for (let i = 1; i <= Math.min(10, FRAME_COUNT); i++) fastBatch.push(loadFrame(i));
    await Promise.all(fastBatch);
    const rest = [];
    for (let i = 11; i <= FRAME_COUNT; i++) rest.push(loadFrame(i));
    await Promise.all(rest);
  }

  /* ---------- Canvas rendering ---------- */
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (currentFrame >= 0) drawFrame(currentFrame);
  }

  function sampleBgColor(img) {
    const sw = 6, sh = 6;
    const off = document.createElement("canvas");
    off.width = sw; off.height = sh;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0, sw, sh);
    const data = octx.getImageData(0, 0, sw, sh).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    }
    r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function drawFrame(index) {
    const img = frames[index];
    if (!img) return;
    const cw = window.innerWidth, ch = window.innerHeight;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih) * IMAGE_SCALE;
    const dw = iw * scale, dh = ih * scale;
    const dx = (cw - dw) / 2, dy = (ch - dh) / 2;

    if (sampleCounter % 20 === 0) bgColor = sampleBgColor(img);
    sampleCounter++;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  /* ---------- Lenis + GSAP ---------- */
  function clamp01(v) { return Math.min(1, Math.max(0, v)); }

  function initExperience() {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    setupSectionAnimations();
    setupCounters();

    const sections = Array.from(document.querySelectorAll(".scroll-section[data-animation]"));
    const marquee = document.getElementById("marquee-1");
    const marqueeTrack = marquee.querySelector(".marquee-track");
    const marqueeEnter = 0.12, marqueeLeave = 0.26, fadeRange = 0.03;

    const statsSection = document.querySelector(".section-stats");
    const statsEnter = parseFloat(statsSection.dataset.enter) / 100;
    const statsLeave = parseFloat(statsSection.dataset.leave) / 100;
    const overlayFade = 0.03;

    const brandsSection = document.querySelector(".section-brands-pin");
    const brandsEnter = parseFloat(brandsSection.dataset.enter) / 100;
    const brandsLeave = parseFloat(brandsSection.dataset.leave) / 100;
    const brandsOverlay = document.getElementById("brands-overlay");

    const clientsSection = document.querySelector(".section-clients");
    const clientsEnter = parseFloat(clientsSection.dataset.enter) / 100;
    const clientsLeave = parseFloat(clientsSection.dataset.leave) / 100;

    function washOpacity(p, enter, leave, fade, max) {
      if (p >= enter - fade && p <= enter) return max * (p - (enter - fade)) / fade;
      if (p > enter && p < leave) return max;
      if (p >= leave && p <= leave + fade) return max * (1 - (p - leave) / fade);
      return 0;
    }

    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;

        // Frame scrub
        const accelerated = Math.min(p * FRAME_SPEED, 1);
        const index = Math.min(Math.floor(accelerated * FRAME_COUNT), FRAME_COUNT - 1);
        if (index !== currentFrame) {
          currentFrame = index;
          drawFrame(currentFrame);
        }

        // Hero fade + circle wipe
        heroSection.style.opacity = Math.max(0, 1 - p * 15);
        heroSection.style.pointerEvents = p > 0.05 ? "none" : "auto";
        const wipeProgress = clamp01((p - 0.01) / 0.06);
        canvasWrap.style.clipPath = `circle(${wipeProgress * 75}% at 50% 50%)`;

        // Dark overlay over stats section, lighter wash over the brands reveal + client grid
        darkOverlay.style.opacity = washOpacity(p, statsEnter, statsLeave, overlayFade, 0.9);
        brandsOverlay.style.opacity = Math.max(
          washOpacity(p, brandsEnter, brandsLeave, overlayFade, 0.45),
          washOpacity(p, clientsEnter, clientsLeave, overlayFade, 0.3)
        );

        // Marquee visibility + continuous drift
        let marqueeOpacity = 0;
        if (p >= marqueeEnter - fadeRange && p <= marqueeEnter) {
          marqueeOpacity = (p - (marqueeEnter - fadeRange)) / fadeRange;
        } else if (p > marqueeEnter && p < marqueeLeave) {
          marqueeOpacity = 1;
        } else if (p >= marqueeLeave && p <= marqueeLeave + fadeRange) {
          marqueeOpacity = 1 - (p - marqueeLeave) / fadeRange;
        }
        marquee.classList.toggle("visible", marqueeOpacity > 0.01);
        marqueeTrack.style.transform = `translateX(${-(p * 40)}%)`;

        // Section reveals — triangular window: fade in, hold, fade out (unless persist)
        sections.forEach((section) => {
          const enter = parseFloat(section.dataset.enter) / 100;
          const leave = parseFloat(section.dataset.leave) / 100;
          const persist = section.dataset.persist === "true";
          const tl = section._tl;
          if (!tl) return;
          if (persist && section._locked) return;

          const range = leave - enter;
          const fadeEdge = range * 0.3;
          let fraction;
          if (p < enter) fraction = 0;
          else if (p < enter + fadeEdge) fraction = (p - enter) / fadeEdge;
          else if (p < leave - fadeEdge) fraction = 1;
          else if (p < leave) fraction = 1 - (p - (leave - fadeEdge)) / fadeEdge;
          else fraction = persist ? 1 : 0;

          tl.progress(clamp01(fraction));
          if (persist && fraction >= 1) section._locked = true;
        });

        checkCounters(p);
      },
    });

    ScrollTrigger.refresh();
  }

  function positionSections() {
    document.querySelectorAll(".scroll-section").forEach((section) => {
      const enter = parseFloat(section.dataset.enter) / 100;
      const leave = parseFloat(section.dataset.leave) / 100;
      const mid = ((enter + leave) / 2) * 100;
      section.style.top = mid + "%";
      section.style.transform = "translateY(-50%)";
    });
  }

  function setupSectionAnimations() {
    document.querySelectorAll(".scroll-section[data-animation]").forEach((section) => {
      const type = section.dataset.animation;
      const isPin = section.dataset.pin === "true";
      const children = isPin
        ? section.querySelectorAll(".section-label, .section-heading, .brand-word")
        : section.querySelectorAll(".section-label, .section-heading, .section-body, .stat, .area-list li, .client-grid span, .cta-button, .cta-secondary");

      const tl = gsap.timeline({ paused: true });
      const staggerAmt = isPin ? 0.22 : 0.12;

      switch (type) {
        case "fade-up":
          tl.from(children, { y: 50, opacity: 0, stagger: staggerAmt, duration: 0.9, ease: "power3.out" });
          break;
        case "slide-left":
          tl.from(children, { x: -80, opacity: 0, stagger: staggerAmt, duration: 0.9, ease: "power3.out" });
          break;
        case "slide-right":
          tl.from(children, { x: 80, opacity: 0, stagger: staggerAmt, duration: 0.9, ease: "power3.out" });
          break;
        case "scale-up":
          tl.from(children, { scale: 0.85, opacity: 0, stagger: staggerAmt, duration: 1.0, ease: "power2.out" });
          break;
        case "rotate-in":
          tl.from(children, { y: 40, rotation: 3, opacity: 0, stagger: staggerAmt, duration: 0.9, ease: "power3.out" });
          break;
        case "stagger-up":
          tl.from(children, { y: 60, opacity: 0, stagger: staggerAmt, duration: 0.8, ease: "power3.out" });
          break;
        case "clip-reveal":
          tl.from(children, { clipPath: "inset(100% 0 0 0)", opacity: 0, stagger: staggerAmt, duration: 1.2, ease: "power4.inOut" });
          break;
      }

      section._tl = tl;
    });
    positionSections();
  }

  /* ---------- Stats counters ---------- */
  let statsCounted = false;
  function setupCounters() {
    document.querySelectorAll(".stat-number").forEach((el) => {
      el._target = parseFloat(el.dataset.value);
      el._decimals = parseInt(el.dataset.decimals || "0");
    });
  }
  function checkCounters(progress) {
    if (statsCounted) return;
    const statsSection = document.querySelector(".section-stats");
    const enter = parseFloat(statsSection.dataset.enter) / 100;
    if (progress < enter + 0.02) return;
    statsCounted = true;
    document.querySelectorAll(".stat-number").forEach((el) => {
      gsap.to(el, {
        textContent: el._target,
        duration: 1.6,
        ease: "power1.out",
        snap: { textContent: el._decimals === 0 ? 1 : 0.01 },
      });
    });
  }

  /* ---------- Hero role-word cycler ---------- */
  function initRoleCycler() {
    const words = ["Manager", "Strategist", "Visionary"];
    const el = document.getElementById("role-word");
    let idx = 0;
    let interval = null;

    function swap() {
      idx = (idx + 1) % words.length;
      gsap.fromTo(
        el,
        { opacity: 0, y: 8 },
        {
          opacity: 1, y: 0, duration: 0.22, ease: "power2.out",
          onStart: () => { el.textContent = words[idx]; },
        }
      );
    }

    function start() { if (!interval) interval = setInterval(swap, 400); }
    function stop() { clearInterval(interval); interval = null; }

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => entries.forEach((e) => (e.isIntersecting ? start() : stop())),
        { threshold: 0.1 }
      );
      observer.observe(heroSection);
    } else {
      start();
    }
  }

  /* ---------- Header word/char hero entrance ---------- */
  function initHeroEntrance() {
    gsap.from(".hero-heading .char", {
      y: 60, opacity: 0, stagger: 0.04, duration: 0.9, ease: "power3.out", delay: 0.3,
    });
    gsap.from(".hero-label", { y: 20, opacity: 0, duration: 0.7, ease: "power3.out", delay: 0.1 });
    gsap.from(".hero-tagline, .hero-subtag", { y: 20, opacity: 0, duration: 0.8, stagger: 0.1, ease: "power3.out", delay: 1.0 });
    gsap.from(".scroll-indicator", { opacity: 0, duration: 0.8, delay: 1.6 });
  }

  /* ---------- Boot ---------- */
  async function boot() {
    gsap.registerPlugin(ScrollTrigger);
    await preloadFrames();
    currentFrame = 0;
    resizeCanvas();
    drawFrame(0);
    loader.classList.add("loaded");
    initExperience();
    initRoleCycler();
    initHeroEntrance();
  }

  boot();
})();
