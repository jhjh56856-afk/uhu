/**
 * THE GRAND JAIL — Interactive Frontend Controller (Matched to ui.mp4)
 * Pure vanilla JS driving opening splash, rotating table + inline spice callouts,
 * table builder, kitchen embers, dining strips, 2-page 3D menu book, dark booking card,
 * pinned mocktail reel + SVG jelly ribbon, offers slider, mood marquee, and fire/steam wipe.
 */
(() => {
  "use strict";

  const DATA = window.JAIL_KITCHEN_DATA;
  if (!DATA) return;

  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const state = {
    heroIndex: 0,
    heroInspecting: false,
    heroFlyId: "matka-biryani",
    heroFlyDelivered: false,
    activeCategory: DATA.tableCategories[0].id,
    order: {}, // dishId -> qty
    selectedZone: DATA.bookingZones[0].id,
    selectedDayIndex: 0,
    selectedTime: DATA.bookingTimeSlots[4] || DATA.bookingTimeSlots[0],
    guests: 2,
    offerIndex: 0,
  };

  const tableItemsById = Object.fromEntries(DATA.tableItems.map((item) => [item.id, item]));
  const zonesById = Object.fromEntries(DATA.bookingZones.map((z) => [z.id, z]));

  let refreshTableUI = () => { };
  let syncBookingZoneUI = () => { };
  let syncPreorderTicket = () => { };
  let syncScrollFlyPlate = () => { };

  function showToast(msg) {
    let toast = document.getElementById("jk-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "jk-toast";
      Object.assign(toast.style, {
        position: "fixed",
        bottom: "48px",
        left: "50%",
        transform: "translateX(-50%) translateY(20px)",
        background: "#1e1412",
        color: "#ffd028",
        padding: "10px 20px",
        borderRadius: "999px",
        fontFamily: "Archivo, sans-serif",
        fontWeight: "800",
        fontSize: "0.75rem",
        letterSpacing: "0.08em",
        boxShadow: "0 14px 30px rgba(0,0,0,0.3)",
        zIndex: "300",
        opacity: "0",
        pointerEvents: "none",
        transition: "opacity 0.25s ease, transform 0.25s ease",
      });
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.opacity = "1";
    toast.style.transform = "translateX(-50%) translateY(0)";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(-50%) translateY(20px)";
    }, 2200);
  }

  function addItemToTable(itemId, sourceBtn = null) {
    if (!tableItemsById[itemId]) return;
    let srcRect = null;
    if (sourceBtn) {
      const thumbImg =
        sourceBtn.closest(".table-dish-row")?.querySelector(".table-row-thumb img") ||
        sourceBtn.closest(".combo-card")?.querySelector(".combo-media img") ||
        sourceBtn;
      srcRect = thumbImg.getBoundingClientRect();
    }
    const prevQty = state.order[itemId] || 0;
    state.order[itemId] = prevQty + 1;
    refreshTableUI(itemId, {
      flyFromRect: srcRect,
      isNewPlate: prevQty === 0,
      flashBtnId: sourceBtn ? itemId : null,
    });
    syncPreorderTicket();
    showToast(`ADDED ${tableItemsById[itemId].name.toUpperCase()} TO YOUR TABLE`);
  }

  function removeItemFromTable(itemId) {
    if (!state.order[itemId]) return;
    state.order[itemId] -= 1;
    if (state.order[itemId] <= 0) delete state.order[itemId];
    refreshTableUI();
    syncPreorderTicket();
  }

  /* =========================================================================
     0. OPENING PRELOADER SPLASH & SEAMLESS LOGO FLIGHT TO NAVBAR
     ========================================================================= */
  function initPreloader(onRevealStart) {
    const splash = document.getElementById("site-preloader");
    const flyingLogo = document.getElementById("flying-logo");
    const navLogo = document.getElementById("nav-brand-badge") || document.querySelector(".brand-badge");
    const canvas = document.getElementById("splash-embers");
    const metaEl = document.getElementById("preloader-meta");
    const pctEl = document.getElementById("preloader-pct");
    if (!splash) {
      if (navLogo) navLogo.classList.add("is-landed");
      if (onRevealStart) onRevealStart();
      return;
    }

    splash.classList.add("is-intro-active");
    if (flyingLogo) flyingLogo.classList.add("is-intro-active");
    const introStart = performance.now();
    let running = true;

    const getFlameOrigin = () => {
      const box = flyingLogo && flyingLogo.querySelector(".crest-stroke");
      if (box && !flyingLogo.classList.contains("is-flying")) {
        const r = box.getBoundingClientRect();
        if (r.width > 0) {
          return {
            x: (r.left + r.width * 0.5) / Math.max(1, window.innerWidth),
            y: (r.top + r.height * 0.28) / Math.max(1, window.innerHeight),
          };
        }
      }
      return { x: 0.44, y: 0.48 };
    };

    if (canvas && canvas.getContext) {
      const ctx = canvas.getContext("2d");
      const sprite = document.createElement("canvas");
      sprite.width = 16;
      sprite.height = 16;
      const sctx = sprite.getContext("2d");
      const g = sctx.createRadialGradient(8, 8, 0, 8, 8, 8);
      g.addColorStop(0, "rgba(255, 240, 180, 1)");
      g.addColorStop(0.4, "rgba(255, 130, 35, 0.85)");
      g.addColorStop(1, "rgba(255, 70, 0, 0)");
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 16, 16);

      const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      };
      resize();
      window.addEventListener("resize", resize, { passive: true });

      const origin = getFlameOrigin();
      const sparks = Array.from({ length: 34 }, () => ({
        x: origin.x + (Math.random() - 0.5) * 0.04,
        y: origin.y - Math.random() * 0.28,
        vy: 0.002 + Math.random() * 0.003,
        vx: (Math.random() - 0.5) * 0.001,
        size: 3 + Math.random() * 6.5,
        alpha: 0.35 + Math.random() * 0.6,
      }));

      const drawSparks = () => {
        if (!running) return;
        const elapsed = performance.now() - introStart;
        const emberGain = Math.min(1, Math.max(0.18, (elapsed - 280) / 360));
        const orig = getFlameOrigin();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const s of sparks) {
          s.y -= s.vy;
          s.x += s.vx + Math.sin(s.y * 22) * 0.00045;
          if (s.y < Math.max(0.06, orig.y - 0.32)) {
            s.y = orig.y;
            s.x = orig.x + (Math.random() - 0.5) * 0.032;
          }
          ctx.globalAlpha = s.alpha * emberGain;
          ctx.drawImage(sprite, s.x * canvas.width, s.y * canvas.height, s.size, s.size);
        }
        ctx.globalAlpha = 1;
        requestAnimationFrame(drawSparks);
      };
      requestAnimationFrame(drawSparks);
    }

    // Smooth 00 -> 100 numeric counter during 0.88s -> 1.52s
    let revealed = false;
    if (pctEl) {
      const tickPct = () => {
        if (revealed) return;
        const elapsed = performance.now() - introStart;
        if (elapsed >= 860 && elapsed <= 1600) {
          const t = Math.min(1, Math.max(0, (elapsed - 880) / 640));
          const eased = 1 - Math.pow(1 - t, 3);
          const val = Math.round(eased * 100);
          pctEl.textContent = val === 100 ? "100" : String(val).padStart(2, "0");
        }
        if (elapsed < 1600) requestAnimationFrame(tickPct);
      };
      requestAnimationFrame(tickPct);
    }

    let autoTimer = 0;
    const wipeTimer = setTimeout(() => {
      if (!revealed && metaEl) metaEl.classList.add("is-wiping");
    }, 1560);

    const triggerReveal = () => {
      if (revealed) return;
      revealed = true;
      clearTimeout(wipeTimer);
      clearTimeout(autoTimer);
      if (metaEl) metaEl.classList.add("is-wiping");

      if (navLogo && flyingLogo) {
        const nr = navLogo.getBoundingClientRect();
        const targetX = nr.left + nr.width / 2;
        const targetY = nr.top + nr.height / 2;
        const startX = window.innerWidth / 2;
        const startY = window.innerHeight / 2;
        const baseW = flyingLogo.offsetWidth || nr.width;
        const scale = nr.width / Math.max(1, baseW);
        const startRadius = Math.ceil(
          Math.hypot(Math.max(targetX, window.innerWidth - targetX), Math.max(targetY, window.innerHeight - targetY))
        ) + 12;

        splash.style.setProperty("--reveal-x", `${targetX.toFixed(1)}px`);
        splash.style.setProperty("--reveal-y", `${targetY.toFixed(1)}px`);
        splash.style.setProperty("--reveal-r", `${startRadius}px`);

        flyingLogo.style.setProperty("--fly-dx", `${(targetX - startX).toFixed(1)}px`);
        flyingLogo.style.setProperty("--fly-dy", `${(targetY - startY).toFixed(1)}px`);
        flyingLogo.style.setProperty("--fly-scale", scale.toFixed(4));
      }

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          splash.classList.add("is-revealing");
          if (flyingLogo) flyingLogo.classList.add("is-flying");
          if (onRevealStart) onRevealStart();

          // Stop splash embers right as the corner dissolve completes
          setTimeout(() => {
            running = false;
          }, 900);

          // Instant zero-flicker handoff from flying logo to navbar logo right at landing
          setTimeout(() => {
            if (navLogo) navLogo.classList.add("is-landed");
            if (flyingLogo) flyingLogo.classList.add("is-landed");
          }, 920);
        });
      });
    };

    autoTimer = setTimeout(triggerReveal, 1860);
    splash.addEventListener("click", triggerReveal, { once: true });
  }

  /* =========================================================================
     1. NAV, FIXED BOTTOM TICKER, LIVE HOURS & CRIMSON FOOTER
     ========================================================================= */
  function initChromeAndHours() {
    const tickerTrack = document.getElementById("ticker-track");
    const midTickerTrack = document.getElementById("mid-ticker-track");
    const itemsHTML = DATA.tickerItems
      .map((txt) => `<span class="ticker-item">${txt} <span class="ticker-diamond">✦</span></span>`)
      .join("");
    if (tickerTrack) tickerTrack.innerHTML = itemsHTML + itemsHTML;
    if (midTickerTrack) midTickerTrack.innerHTML = itemsHTML + itemsHTML;

    const now = new Date();
    const todayRule = DATA.hours[now.getDay()];
    const statusPill = document.getElementById("live-status-pill");
    const statusText = document.getElementById("live-status-text");
    if (todayRule && statusPill && statusText) {
      const [oh, om] = todayRule.open.split(":").map(Number);
      const [ch, cm] = todayRule.close.split(":").map(Number);
      const minsNow = now.getHours() * 60 + now.getMinutes();
      const openMins = oh * 60 + om;
      const closeMins = ch * 60 + cm;

      const openText = todayRule.displayOpen || todayRule.open;
      const closeText = todayRule.displayClose || todayRule.close;

      if (!todayRule.closed && minsNow >= openMins && minsNow < closeMins) {
        statusText.textContent = `OPEN NOW · UNTIL ${closeText}`;
        statusPill.classList.remove("is-closed");
      } else if (!todayRule.closed && minsNow < openMins) {
        statusText.textContent = `OPENS TODAY · AT ${openText}`;
        statusPill.classList.add("is-closed");
      } else {
        statusText.textContent = `CLOSED NOW · OPENS ${openText} TOMORROW`;
        statusPill.classList.add("is-closed");
      }
    }

    const bizNameEl = document.getElementById("footer-biz-name");
    const addrEl = document.getElementById("footer-address");
    const regionEl = document.getElementById("footer-region");
    const hoursEl = document.getElementById("footer-hours");
    const categoryEl = document.getElementById("footer-category");
    const phoneEl = document.getElementById("footer-phone");
    const emailEl = document.getElementById("footer-email");
    const ratingValEl = document.getElementById("footer-rating-val");
    const ratingSubEl = document.getElementById("footer-rating-sub");
    const bookingPhoneEl = document.getElementById("booking-phone-link");
    const copyEl = document.getElementById("footer-copy");
    const taglineEl = document.getElementById("footer-tagline");

    if (bizNameEl) bizNameEl.textContent = `${DATA.brand.name} · ${DATA.brand.category}`;
    if (addrEl) addrEl.textContent = DATA.brand.address;
    if (regionEl) regionEl.textContent = `Dist. ${DATA.brand.district}, ${DATA.brand.state} - ${DATA.brand.pinCode}, ${DATA.brand.country}`;
    if (hoursEl) {
      const dayOrder = [1, 2, 3, 4, 5, 6, 0];
      hoursEl.innerHTML = `<ul class="footer-hours-list">${dayOrder
        .map((d) => {
          const r = DATA.hours[d];
          const range = r.closed ? "Closed" : `${r.displayOpen || r.open} – ${r.displayClose || r.close}`;
          return `<li><span>${r.label}</span><strong>${range}</strong></li>`;
        })
        .join("")}</ul>`;
    }
    if (categoryEl) {
      categoryEl.textContent = `${DATA.brand.category} · ${DATA.brand.googleRating}★ (${DATA.brand.googleReviews} Google Reviews)`;
    }
    if (phoneEl) {
      phoneEl.textContent = DATA.brand.phone;
      if (phoneEl.tagName === "A") phoneEl.href = `tel:${DATA.brand.phone.replace(/\s+/g, "")}`;
    }
    if (bookingPhoneEl) {
      bookingPhoneEl.textContent = DATA.brand.phone;
      bookingPhoneEl.href = `tel:${DATA.brand.phone.replace(/\s+/g, "")}`;
    }
    if (emailEl) emailEl.textContent = DATA.brand.email;
    if (ratingValEl) ratingValEl.textContent = DATA.brand.googleRating;
    if (ratingSubEl) ratingSubEl.textContent = `${DATA.brand.googleReviews} Reviews · ${DATA.brand.category}`;
    if (copyEl) copyEl.textContent = DATA.brand.copyright;
    if (taglineEl) taglineEl.textContent = DATA.brand.tagline;

    const toggleBtn = document.getElementById("nav-menu-toggle");
    const drawer = document.getElementById("mobile-nav-drawer");
    if (toggleBtn && drawer) {
      function setMobileDrawer(open) {
        drawer.classList.toggle("is-open", open);
        toggleBtn.classList.toggle("is-open", open);
        toggleBtn.setAttribute("aria-expanded", String(open));
        drawer.setAttribute("aria-hidden", String(!open));
      }

      toggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        setMobileDrawer(!drawer.classList.contains("is-open"));
      });
      drawer.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => setMobileDrawer(false));
      });
      document.addEventListener("click", (e) => {
        if (!drawer.classList.contains("is-open")) return;
        if (!e.target.closest("#site-nav-wrap")) setMobileDrawer(false);
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && drawer.classList.contains("is-open")) setMobileDrawer(false);
      });
    }

    const progressBar = document.getElementById("nav-progress-bar");
    const navLinks = Array.from(document.querySelectorAll(".nav-pill"));
    const trackedIds = ["hero", "kitchen", "menu-book", "mocktail-reel"];
    let sectionTops = [];
    let maxScroll = 1;

    function measureNav() {
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      sectionTops = trackedIds
        .map((id) => {
          const el = document.getElementById(id);
          return el ? { id, top: el.getBoundingClientRect().top + window.scrollY } : null;
        })
        .filter(Boolean)
        .sort((a, b) => a.top - b.top);
    }

    measureNav();
    window.addEventListener("resize", measureNav, { passive: true });
    window.addEventListener("load", measureNav, { passive: true });

    let lastY = -1;
    function updateNavScroll() {
      const y = window.scrollY;
      if (y !== lastY) {
        lastY = y;
        document.body.classList.toggle("is-scrolled", y > 40);
        if (progressBar) {
          const pct = clamp((y / maxScroll) * 100, 0, 100);
          progressBar.style.width = `${pct.toFixed(2)}%`;
        }
        let activeId = "hero";
        const trigger = y + window.innerHeight * 0.35;
        for (const s of sectionTops) {
          if (trigger >= s.top) activeId = s.id;
        }
        navLinks.forEach((pill) => {
          pill.classList.toggle("is-active", pill.dataset.section === activeId);
        });
      }
      requestAnimationFrame(updateNavScroll);
    }
    requestAnimationFrame(updateNavScroll);
  }

  /* =========================================================================
     2. HERO CHOREOGRAPHY (Frames 3-8: Centered Assembly -> Zoom Arc -> Tasting)
     ========================================================================= */
  function initHeroTable() {
    const dishes = DATA.signatureDishes;
    const heroSection = document.getElementById("hero");
    const dishRing = document.getElementById("dish-ring");
    const linen = document.getElementById("linen-surface");
    const ringText = document.querySelector(".table-ring-text");
    const turntable = document.getElementById("table-turntable");
    const dotsWrap = document.getElementById("hero-dots");
    const brushSvg = document.getElementById("brush-halo-svg");
    const spicesLayer = document.getElementById("table-spices-layer");

    const indexEl = document.getElementById("hero-index");
    const catEl = document.getElementById("hero-category");
    const titleTopEl = document.getElementById("hero-title-top");
    const titleBotEl = document.getElementById("hero-title-bottom");
    const descEl = document.getElementById("hero-dish-desc");
    const vegEl = document.getElementById("hero-veg-mark");
    const priceEl = document.getElementById("hero-price");
    const overviewPanel = document.getElementById("hero-overview-panel");
    const tastingPanel = document.getElementById("hero-tasting-panel");
    const viewBtn = document.getElementById("btn-view-dish");
    const backBtn = document.getElementById("btn-back-table");

    if (!dishRing || !turntable || !heroSection) return;

    const heroCopy = heroSection.querySelector(".hero-copy");
    const heroStage = heroSection.querySelector(".hero-stage");
    const slots = [];
    const plateButtons = [];
    let currentAngle = 0;
    let heroQty = 1;
    let userInteracted = false;
    let zoomTimer = null;
    let scrambleRaf = 0;

    function getSpotlightBaseDeg() {
      return window.innerWidth <= 820 ? 0 : -90;
    }

    function updateHeroCenterMetrics() {
      if (!heroStage) return;
      const r = heroStage.getBoundingClientRect();
      if (r.width <= 0) return;
      const dx = window.innerWidth / 2 - (r.left + r.width / 2);
      const dy = Math.round(window.innerHeight * 0.52 - (r.top + r.height / 2));
      heroSection.style.setProperty("--hero-center-dx", `${dx.toFixed(1)}px`);
      heroSection.style.setProperty("--hero-mobile-center-dy", `${dy}px`);
    }

    window.addEventListener("resize", () => {
      updateHeroCenterMetrics();
      if (!heroSection.classList.contains("phase-intro")) {
        currentAngle = getSpotlightBaseDeg() - state.heroIndex * 45;
        applyTableAngle(currentAngle, true);
      }
      if (state.heroInspecting) {
        renderTableSpicesArc(dishes[state.heroIndex], true);
      }
    }, { passive: true });

    dishes.forEach((dish, i) => {
      const rad = ((-90 + i * 45) * Math.PI) / 180;
      const radiusPct = 35.5;
      const x = 50 + radiusPct * Math.cos(rad);
      const y = 50 + radiusPct * Math.sin(rad);

      const slot = document.createElement("div");
      slot.className = `hero-plate-slot${dish.veg ? "" : " is-nonveg"}`;
      slot.dataset.dishId = dish.id;
      slot.style.left = `${x.toFixed(3)}%`;
      slot.style.top = `${y.toFixed(3)}%`;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hero-plate-btn";
      btn.setAttribute("aria-label", `Inspect ${dish.shortTitle}`);

      const img = document.createElement("img");
      img.src = dish.smallImg;
      img.alt = dish.shortTitle;
      img.draggable = false;

      const hiRes = new Image();
      hiRes.src = dish.largeImg;
      hiRes.decode().then(() => {
        img.src = dish.largeImg;
      }).catch(() => { });

      btn.appendChild(img);
      slot.appendChild(btn);
      dishRing.appendChild(slot);
      slots.push(slot);
      plateButtons.push(btn);

      btn.addEventListener("click", (ev) => {
        if (turntable._movedTooMuch) {
          ev.preventDefault();
          return;
        }
        userInteracted = true;
        if (heroSection.classList.contains("phase-intro") || heroSection.classList.contains("phase-centered")) {
          enterZoomPhase();
        }
        if (state.heroIndex === i) {
          toggleInspect(true);
        } else {
          goToDish(i);
        }
      });

      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "hero-dot";
      dot.setAttribute("aria-label", dish.shortTitle);
      dot.addEventListener("click", () => {
        userInteracted = true;
        if (state.heroInspecting) toggleInspect(false);
        enterZoomPhase();
        goToDish(i);
      });
      dotsWrap.appendChild(dot);
    });

    const dots = Array.from(dotsWrap.querySelectorAll(".hero-dot"));

    function retriggerBrushStroke() {
      if (!brushSvg) return;
      brushSvg.classList.remove("is-painted");
      void brushSvg.offsetWidth; // restart CSS stroke-dashoffset clockwise draw (Frames 6-7)
      brushSvg.classList.add("is-painted");
    }

    function enterZoomPhase() {
      clearTimeout(zoomTimer);
      heroSection.classList.remove("phase-intro", "phase-centered");
      if (!heroSection.classList.contains("phase-inspect")) {
        heroSection.classList.add("phase-zoom");
      }
      retriggerBrushStroke();
    }

    // Sequence Frames 3 -> 4 -> 5-7 automatically after splash wipe reveals Hero!
    function runIntroChoreography() {
      updateHeroCenterMetrics();

      // Frames 3-4 centered table: mount dishes clockwise from 12 o'clock
      slots.forEach((slot, i) => {
        setTimeout(() => {
          slot.classList.add("is-mounted");
        }, 210 + i * 95);
      });

      // Reveal hero title while keeping table centered + rotate toward spotlight slot
      setTimeout(() => {
        if (userInteracted || state.heroInspecting) return;
        updateHeroCenterMetrics();
        heroSection.classList.remove("phase-intro");
        heroSection.classList.add("phase-centered");
        currentAngle = getSpotlightBaseDeg() - state.heroIndex * 45;
        applyTableAngle(currentAngle, false);
      }, 1480);

      // Zoom arc + green painterly halo pulse around active spotlight dish
      zoomTimer = setTimeout(() => {
        if (!userInteracted && !state.heroInspecting) {
          currentAngle = getSpotlightBaseDeg() - state.heroIndex * 45;
          applyTableAngle(currentAngle, false);
          enterZoomPhase();
        }
      }, 2480);
    }

    function renderTastingPanel(dish) {
      document.getElementById("tasting-desc").textContent = dish.description;
      document.getElementById("tasting-flavour-note").textContent = dish.flavourNote;
      document.getElementById("tasting-allergens").textContent = dish.allergens;
      document.getElementById("tasting-bestwith").textContent = dish.bestWith;

      const metersWrap = document.getElementById("flavour-meters");
      const meterKeys = [
        ["HEAT", dish.flavours.heat],
        ["UMAMI", dish.flavours.umami],
        ["SWEET", dish.flavours.sweet],
        ["TANG", dish.flavours.tang],
        ["SMOKE", dish.flavours.smoke],
      ];
      metersWrap.classList.remove("is-animated");
      metersWrap.innerHTML = meterKeys
        .map(
          ([label, score], colIdx) => `
          <div class="flavour-meter-col">
            <span>${label}</span>
            <div class="meter-bars">
              ${[1, 2, 3, 4, 5]
              .map(
                (n) =>
                  `<span class="meter-seg ${n <= score ? "is-on" : ""}" style="--seg-delay: ${colIdx * 115 + (n - 1) * 46}ms"></span>`
              )
              .join("")}
            </div>
          </div>`
        )
        .join("");
      void metersWrap.offsetWidth;
      requestAnimationFrame(() => metersWrap.classList.add("is-animated"));

      document.getElementById("tasting-ingredients").innerHTML = dish.ingredients
        .map((ing) => `<span>· ${ing}</span>`)
        .join("");

      heroQty = 1;
      syncHeroAddCta(dish);
    }

    const addHeroBtn = document.getElementById("btn-add-hero-table");
    let addFeedbackTimer = 0;

    function syncHeroAddCta(dish) {
      document.getElementById("hero-qty-val").textContent = String(heroQty);
      if (addHeroBtn) {
        clearTimeout(addFeedbackTimer);
        addHeroBtn.classList.remove("is-added");
        addHeroBtn.textContent = `ADD TO YOUR TABLE · ₹${dish.price * heroQty}`;
      }
    }

    let spicesRaf = 0;

    function renderTableSpicesArc(dish, immediate = false) {
      if (!spicesLayer) return;
      cancelAnimationFrame(spicesRaf);
      spicesLayer.innerHTML = "";
      const isMobile = window.innerWidth <= 820;
      const originX = isMobile ? 50 : 14.5;
      const originY = isMobile ? 14.5 : 50;
      // Desktop: right semicircle outside 9 o'clock dish; Mobile: 4+1 fan arc below 12 o'clock dish
      const arcPositions = isMobile
        ? [
          { x: 30, y: 37.5, r: -16 },
          { x: 43, y: 38.5, r: 12 },
          { x: 57, y: 38.5, r: -12 },
          { x: 70, y: 37.5, r: 16 },
          { x: 50, y: 46, r: -10 },
        ]
        : [
          { x: 31, y: 23, r: -18 },
          { x: 40, y: 34, r: 14 },
          { x: 43, y: 47, r: -8 },
          { x: 40, y: 60, r: 18 },
          { x: 31, y: 71, r: -14 },
        ];
      const nodes = dish.props.slice(0, 5).map((slug, idx) => {
        const pos = arcPositions[idx];
        const info = (DATA.propLabels && DATA.propLabels[slug]) || { title: slug, sub: "Fresh spice" };
        const node = document.createElement("div");
        const delayMs = immediate ? 0 : 80 + idx * 145;
        node.className = "spice-callout-node";
        node.style.left = `${immediate ? pos.x : originX}%`;
        node.style.top = `${immediate ? pos.y : originY}%`;
        node.style.transitionDelay = `${delayMs}ms`;
        node.style.setProperty("--badge-delay", `${immediate ? 0 : delayMs + 95}ms`);
        if (immediate) node.classList.add("is-fanned");
        node.innerHTML = `
          <img src="assets/props/${slug}.webp" alt="${info.title}" style="transform: rotate(${pos.r}deg);" />
          <div class="spice-espresso-badge">
            <strong>${info.title}</strong>
            <small>${info.sub}</small>
          </div>
        `;
        spicesLayer.appendChild(node);
        return { node, pos };
      });

      if (!immediate) {
        void spicesLayer.offsetWidth;
        spicesRaf = requestAnimationFrame(() => {
          spicesRaf = requestAnimationFrame(() => {
            nodes.forEach(({ node, pos }) => {
              node.style.left = `${pos.x}%`;
              node.style.top = `${pos.y}%`;
              node.classList.add("is-fanned");
            });
          });
        });
      }
    }

    function toggleInspect(forceState) {
      userInteracted = true;
      state.heroInspecting = typeof forceState === "boolean" ? forceState : !state.heroInspecting;

      if (state.heroInspecting) {
        clearTimeout(zoomTimer);
        heroSection.classList.remove("phase-intro", "phase-centered", "phase-zoom");
        heroSection.classList.add("phase-inspect");
        overviewPanel.hidden = true;
        tastingPanel.hidden = false;
        const dish = dishes[state.heroIndex];
        renderTastingPanel(dish);
        renderTableSpicesArc(dish);
        retriggerBrushStroke();
      } else {
        heroSection.classList.remove("phase-inspect");
        heroSection.classList.add("phase-zoom");
        tastingPanel.hidden = true;
        overviewPanel.hidden = false;
        if (spicesLayer) spicesLayer.innerHTML = "";
        retriggerBrushStroke();
      }
    }

    function applyTableAngle(angleDeg, immediate = false) {
      const toggleInstant = immediate ? "add" : "remove";
      dishRing.classList[toggleInstant]("is-dragging");
      linen.classList[toggleInstant]("is-dragging");
      if (ringText) ringText.classList[toggleInstant]("is-dragging");

      dishRing.style.transform = `rotate(${angleDeg}deg)`;
      linen.style.transform = `rotate(${angleDeg}deg)`;
      if (ringText) ringText.style.transform = `rotate(${angleDeg}deg)`;

      plateButtons.forEach((btn) => {
        btn.style.transition = immediate ? "none" : "";
        btn.style.transform = `rotate(${-angleDeg}deg)`;
      });
      syncScrollFlyPlate();
    }

    function animateTitleDecode(topText, botText) {
      cancelAnimationFrame(scrambleRaf);
      const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      const start = performance.now();
      const dur = 260;

      const step = () => {
        const p = Math.min(1, (performance.now() - start) / dur);
        const resolveStr = (target, offset) =>
          target
            .split("")
            .map((ch, idx) => {
              if (ch === " " || ch === "&" || ch === "'") return ch;
              const charProg = p * target.length - idx * offset;
              if (charProg >= 1) return ch;
              if (charProg < -0.5) return glyphs[(idx * 7 + Math.floor(p * 19)) % glyphs.length];
              return glyphs[Math.floor(Math.random() * glyphs.length)];
            })
            .join("");

        if (p >= 1) {
          titleTopEl.textContent = topText;
          titleBotEl.textContent = botText;
          return;
        }
        titleTopEl.textContent = resolveStr(topText, 0.8);
        titleBotEl.textContent = resolveStr(botText, 0.8);
        scrambleRaf = requestAnimationFrame(step);
      };
      scrambleRaf = requestAnimationFrame(step);
    }

    function updateHeroCopy(idx, animate = false) {
      const d = dishes[idx];
      indexEl.textContent = `0${idx + 1} / 0${dishes.length}`;
      catEl.textContent = d.category;
      if (animate) {
        if (heroCopy) {
          heroCopy.classList.add("is-switching");
          setTimeout(() => heroCopy.classList.remove("is-switching"), 180);
        }
        animateTitleDecode(d.titleTop, d.titleBottom);
      } else {
        titleTopEl.textContent = d.titleTop;
        titleBotEl.textContent = d.titleBottom;
      }
      descEl.textContent = d.description;
      priceEl.textContent = `₹${d.price}`;
      vegEl.classList.toggle("is-nonveg", !d.veg);
      vegEl.setAttribute("aria-label", d.veg ? "Vegetarian" : "Non-vegetarian");

      slots.forEach((s, k) => s.classList.toggle("is-active", k === idx));
      dots.forEach((dot, k) => dot.classList.toggle("is-active", k === idx));
      if (brushSvg) brushSvg.classList.toggle("is-nonveg", !d.veg);

      if (state.heroInspecting) {
        renderTastingPanel(d);
        renderTableSpicesArc(d);
      }
    }

    function goToDish(targetIdx) {
      userInteracted = true;
      const n = dishes.length;
      const wrapped = ((targetIdx % n) + n) % n;
      const targetAngle = getSpotlightBaseDeg() - wrapped * 45;
      // Rotate smoothly along shortest arc relative to currentAngle
      let diff = ((targetAngle - currentAngle) % 360 + 540) % 360 - 180;
      currentAngle += diff;
      state.heroIndex = wrapped;
      applyTableAngle(currentAngle, false);
      updateHeroCopy(state.heroIndex, true);
      enterZoomPhase();
    }

    document.getElementById("hero-prev").addEventListener("click", () => goToDish(state.heroIndex - 1));
    document.getElementById("hero-next").addEventListener("click", () => goToDish(state.heroIndex + 1));
    viewBtn.addEventListener("click", () => toggleInspect(true));
    backBtn.addEventListener("click", () => toggleInspect(false));

    document.getElementById("hero-qty-minus").addEventListener("click", () => {
      heroQty = clamp(heroQty - 1, 1, 12);
      syncHeroAddCta(dishes[state.heroIndex]);
    });
    document.getElementById("hero-qty-plus").addEventListener("click", () => {
      heroQty = clamp(heroQty + 1, 1, 12);
      syncHeroAddCta(dishes[state.heroIndex]);
    });
    addHeroBtn.addEventListener("click", () => {
      const dish = dishes[state.heroIndex];
      state.heroFlyId = dish.id;
      state.heroFlyDelivered = false;
      for (let q = 0; q < heroQty; q++) addItemToTable(dish.id);
      syncScrollFlyPlate();
      addHeroBtn.classList.add("is-added");
      addHeroBtn.textContent = "ADDED TO YOUR TABLE ✓";
      clearTimeout(addFeedbackTimer);
      addFeedbackTimer = setTimeout(() => {
        syncHeroAddCta(dishes[state.heroIndex]);
      }, 1700);
    });

    // Pointer drag rotation
    let dragging = false;
    let startPointerAngle = 0;
    let startTableAngle = 0;

    function pointerAngleDeg(clientX, clientY) {
      const rect = turntable.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
    }

    turntable.addEventListener("pointerdown", (e) => {
      if (state.heroInspecting) return;
      userInteracted = true;
      dragging = true;
      turntable._movedTooMuch = false;
      startPointerAngle = pointerAngleDeg(e.clientX, e.clientY);
      startTableAngle = currentAngle;
      turntable.setPointerCapture(e.pointerId);
    });

    turntable.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      let diff = pointerAngleDeg(e.clientX, e.clientY) - startPointerAngle;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      if (Math.abs(diff) > 3) turntable._movedTooMuch = true;
      currentAngle = startTableAngle + diff;
      applyTableAngle(currentAngle, true);
    });

    function finishDrag() {
      if (!dragging) return;
      dragging = false;
      const base = getSpotlightBaseDeg();
      const snappedSteps = Math.round((base - currentAngle) / 45);
      currentAngle = base - snappedSteps * 45;
      const n = dishes.length;
      state.heroIndex = ((snappedSteps % n) + n) % n;
      applyTableAngle(currentAngle, false);
      updateHeroCopy(state.heroIndex, true);
      enterZoomPhase();
    }

    turntable.addEventListener("pointerup", finishDrag);
    turntable.addEventListener("pointercancel", finishDrag);

    updateHeroCenterMetrics();
    applyTableAngle(0, true);
    updateHeroCopy(0, false);

    return runIntroChoreography;
  }

  /* =========================================================================
     3. SET YOUR OWN TABLE
     ========================================================================= */
  function initSetYourOwnTable() {
    const tabsEl = document.getElementById("table-tabs");
    const listEl = document.getElementById("table-dish-list");
    const platesStage = document.getElementById("custom-table-plates");
    const emptyHint = document.getElementById("custom-table-empty");
    const countEl = document.getElementById("ticket-item-count");
    const linesEl = document.getElementById("ticket-lines");
    const totalEl = document.getElementById("ticket-total");

    function getTablePlateLayout(count) {
      if (count <= 1) return { size: 33, coords: [{ x: 50, y: 50 }] };
      if (count === 2) return { size: 30, coords: [{ x: 31, y: 51 }, { x: 69, y: 51 }] };
      if (count === 3) return { size: 29, coords: [{ x: 31, y: 55 }, { x: 69, y: 55 }, { x: 50, y: 27 }] };
      if (count === 4) {
        return {
          size: 26,
          coords: [
            { x: 33, y: 34 },
            { x: 67, y: 34 },
            { x: 33, y: 66 },
            { x: 67, y: 66 },
          ],
        };
      }
      const makeRing = (n, radius, angleOffsetDeg = -90) =>
        Array.from({ length: n }, (_, i) => {
          const rad = ((angleOffsetDeg + (360 / n) * i) * Math.PI) / 180;
          return {
            x: +(50 + radius * Math.cos(rad)).toFixed(2),
            y: +(50 + radius * Math.sin(rad)).toFixed(2),
          };
        });
      if (count === 5) return { size: 24, coords: makeRing(5, 25.5) };
      if (count <= 9) {
        const sizeByN = { 6: 23, 7: 22, 8: 20.5, 9: 19 };
        const radByN = { 6: 28, 7: 29.5, 8: 31, 9: 32 };
        return {
          size: sizeByN[count],
          coords: [{ x: 50, y: 50 }, ...makeRing(count - 1, radByN[count])],
        };
      }
      if (count <= 12) {
        return {
          size: 17.5,
          coords: [...makeRing(3, 13.5, -90), ...makeRing(count - 3, 33.5, -70)],
        };
      }
      const outerCount = count - 6;
      const size = Math.max(13, +(18.5 - (count - 12) * 0.85).toFixed(1));
      return {
        size,
        coords: [{ x: 50, y: 50 }, ...makeRing(5, 17.5, -90), ...makeRing(outerCount, 34.5, -75)],
      };
    }

    function renderTabs() {
      tabsEl.innerHTML = DATA.tableCategories
        .map(
          (cat) => `
          <button
            type="button"
            class="table-tab-btn ${cat.id === state.activeCategory ? "is-active" : ""}"
            data-cat="${cat.id}"
            role="tab"
          >${cat.label}</button>`
        )
        .join("");

      tabsEl.querySelectorAll(".table-tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.activeCategory = btn.dataset.cat;
          renderTabs();
          renderDishRows();
        });
      });
    }

    platesStage.addEventListener("click", (e) => {
      const remBtn = e.target.closest(".placed-remove-btn");
      if (!remBtn) return;
      e.stopPropagation();
      removeItemFromTable(remBtn.dataset.remId);
    });

    function launchTableAddFlight(destWrap, item, srcRect, isNewPlate) {
      if (!destWrap || !srcRect || srcRect.width <= 0) return;
      const destRect = destWrap.getBoundingClientRect();
      const dw = Math.max(40, destRect.width);
      const dx = destRect.left + dw / 2;
      const dy = destRect.top + dw / 2;
      const sw = Math.max(32, srcRect.width);
      const sx = srcRect.left + srcRect.width / 2;
      const sy = srcRect.top + srcRect.height / 2;
      const startScale = clamp(sw / dw, 0.36, 0.85);
      const midScale = startScale * 0.35 + 0.65;
      const isVertical = sy - dy > Math.abs(sx - dx);
      const mx = sx * 0.42 + dx * 0.58 + (isVertical ? (sx > dx ? 12 : -12) : 0);
      const my = sy * 0.42 + dy * 0.58 - (isVertical ? 0 : 28);

      const flyer = document.createElement("div");
      flyer.className = `table-add-flyer ${item.isPlate ? "" : "is-photo-coaster"}`;
      flyer.style.width = `${dw.toFixed(1)}px`;
      flyer.style.height = `${dw.toFixed(1)}px`;
      flyer.innerHTML = `<img src="${item.img}" alt="" />`;
      document.body.appendChild(flyer);

      const finish = () => {
        if (flyer.parentNode) flyer.remove();
        destWrap.classList.remove("is-table-flying");
        destWrap.classList.add("is-fly-settled");
        if (!isNewPlate) {
          destWrap.classList.remove("is-pulse");
          void destWrap.offsetWidth;
          destWrap.classList.add("is-pulse");
        }
      };

      if (typeof flyer.animate === "function") {
        const anim = flyer.animate(
          [
            {
              transform: `translate3d(${(sx - dw / 2).toFixed(1)}px, ${(sy - dw / 2).toFixed(1)}px, 0) scale(${startScale.toFixed(3)}) rotate(-20deg)`,
              opacity: 0.94,
            },
            {
              transform: `translate3d(${(mx - dw / 2).toFixed(1)}px, ${(my - dw / 2).toFixed(1)}px, 0) scale(${midScale.toFixed(3)}) rotate(-7deg)`,
              opacity: 1,
              offset: 0.5,
            },
            {
              transform: `translate3d(${(dx - dw / 2).toFixed(1)}px, ${(dy - dw / 2).toFixed(1)}px, 0) scale(1) rotate(0deg)`,
              opacity: 1,
            },
          ],
          { duration: 560, easing: "cubic-bezier(0.28, 0.88, 0.36, 1)", fill: "forwards" }
        );
        anim.onfinish = finish;
        anim.oncancel = finish;
      } else {
        finish();
      }
    }

    function renderDishRows(flashBtnId = null) {
      const prevScrollTop = listEl.scrollTop;
      const prevScrollLeft = listEl.scrollLeft;
      const items = DATA.tableItems.filter((item) => item.category === state.activeCategory);
      listEl.innerHTML = items
        .map((item) => {
          const qty = state.order[item.id] || 0;
          const clicking = flashBtnId && flashBtnId === item.id ? " is-clicking" : "";
          return `
            <div class="table-dish-row">
              <div class="table-row-thumb">
                <img src="${item.img}" alt="${item.name}" loading="lazy" />
                ${qty > 0 ? `<span class="row-qty-dot">${qty}</span>` : ""}
              </div>
              <div class="table-row-info">
                <div class="table-row-head">
                  <h4>${item.name}</h4>
                  <span class="veg-mark ${item.veg ? "" : "is-nonveg"}" title="${item.veg ? "Veg" : "Non-veg"}">
                    <span class="veg-dot"></span>
                  </span>
                </div>
                <p>${item.desc}</p>
              </div>
              <div class="table-row-action">
                <span class="table-row-price">₹${item.price}</span>
                <button type="button" class="btn-add-dish${clicking}" data-add-id="${item.id}" aria-label="Add ${item.name}">+</button>
              </div>
            </div>
          `;
        })
        .join("");
      listEl.scrollTop = prevScrollTop;
      listEl.scrollLeft = prevScrollLeft;

      listEl.querySelectorAll(".btn-add-dish").forEach((btn) => {
        if (btn.classList.contains("is-clicking")) {
          setTimeout(() => btn.classList.remove("is-clicking"), 240);
        }
        btn.addEventListener("click", () => addItemToTable(btn.dataset.addId, btn));
      });
    }

    refreshTableUI = function (justAddedId, opts = {}) {
      renderDishRows(opts.flashBtnId || null);

      const entries = Object.entries(state.order);
      const totalQty = entries.reduce((sum, [, qty]) => sum + qty, 0);
      const totalAmt = entries.reduce((sum, [id, qty]) => sum + (tableItemsById[id]?.price || 0) * qty, 0);

      emptyHint.classList.toggle("is-hidden", entries.length > 0);
      countEl.textContent = `— ${totalQty} ${totalQty === 1 ? "ITEM" : "ITEMS"}`;
      totalEl.textContent = `₹${totalAmt.toLocaleString("en-IN")}`;
      if (justAddedId) {
        totalEl.classList.remove("is-pop");
        void totalEl.offsetWidth;
        totalEl.classList.add("is-pop");
        setTimeout(() => totalEl.classList.remove("is-pop"), 380);
      }

      const existingById = new Map(
        Array.from(platesStage.querySelectorAll(".table-placed-dish[data-dish-id]")).map((el) => [
          el.dataset.dishId,
          el,
        ])
      );
      const tableLayout = getTablePlateLayout(entries.length);
      const isDenseTable = entries.length >= 6;
      const keepIds = new Set(entries.slice(0, tableLayout.coords.length).map(([id]) => id));
      existingById.forEach((el, id) => {
        if (!keepIds.has(id)) el.remove();
      });

      let flyTarget = null;
      entries.forEach(([id, qty], idx) => {
        const item = tableItemsById[id];
        if (!item) return;
        const pos = tableLayout.coords[idx];
        if (!pos) return;
        let wrap = existingById.get(id);
        const isExisting = Boolean(wrap);

        if (!wrap) {
          wrap = document.createElement("div");
          wrap.className = `table-placed-dish ${item.isPlate ? "" : "is-photo-coaster"}${isDenseTable ? " is-dense" : ""}`;
          wrap.dataset.dishId = id;
          wrap.innerHTML = `
            <img src="${item.img}" alt="${item.name}" />
            <button type="button" class="placed-remove-btn" data-rem-id="${id}" aria-label="Remove one ${item.name}">−</button>
          `;
          platesStage.appendChild(wrap);
        } else {
          wrap.classList.toggle("is-dense", isDenseTable);
        }

        wrap.style.left = `${pos.x}%`;
        wrap.style.top = `${pos.y}%`;
        wrap.style.width = `${tableLayout.size}%`;

        let badge = wrap.querySelector(".placed-qty-badge");
        if (qty > 1) {
          if (!badge) {
            badge = document.createElement("span");
            badge.className = "placed-qty-badge";
            wrap.appendChild(badge);
          }
          badge.textContent = `× ${qty}`;
        } else if (badge) {
          badge.remove();
        }

        if (opts.flyFromRect && justAddedId === id) {
          if (opts.isNewPlate) {
            wrap.classList.add("is-table-flying");
          } else {
            wrap.classList.add("is-fly-settled");
          }
          flyTarget = { wrap, item };
        } else if (!isExisting && justAddedId && justAddedId !== id) {
          wrap.classList.add("is-fly-settled");
        }
      });

      if (flyTarget) {
        launchTableAddFlight(flyTarget.wrap, flyTarget.item, opts.flyFromRect, opts.isNewPlate);
      }

      syncScrollFlyPlate();

      if (entries.length === 0) {
        linesEl.innerHTML = `<p class="ticket-empty-msg">Tap + next to any dish or mocktail to build your table pre-order.</p>`;
      } else {
        linesEl.innerHTML = entries
          .map(([id, qty]) => {
            const item = tableItemsById[id];
            const lineCost = item.price * qty;
            return `
              <div class="ticket-line">
                <span class="ticket-line-name">
                  ${qty > 1 ? `<strong>${qty}×</strong>` : ""}${item.name}
                </span>
                <span class="ticket-line-right">
                  <span>₹${lineCost.toLocaleString("en-IN")}</span>
                  <button type="button" class="btn-dec-item" data-dec-id="${id}" aria-label="Remove one ${item.name}">−</button>
                </span>
              </div>
            `;
          })
          .join("");

        linesEl.querySelectorAll(".btn-dec-item").forEach((btn) => {
          btn.addEventListener("click", () => removeItemFromTable(btn.dataset.decId));
        });
      }
    };

    document.getElementById("ticket-clear-btn").addEventListener("click", () => {
      state.order = {};
      state.heroFlyId = null;
      state.heroFlyDelivered = false;
      refreshTableUI();
      syncPreorderTicket();
    });

    document.getElementById("ticket-order-btn").addEventListener("click", () => {
      syncPreorderTicket();
      document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
    });

    state.order = { "paneer-tikka": 2, "matka-biryani": 1 };
    renderTabs();
    refreshTableUI();
  }

  /* =========================================================================
     SCROLL-LINKED HERO -> SET YOUR OWN TABLE SPINNING DISH FLIGHT
     ========================================================================= */
  function initHeroToTableScrollFlight() {
    const flyEl = document.getElementById("scroll-fly-plate");
    const flyImg = document.getElementById("scroll-fly-plate-img");
    const tableFrame = document.getElementById("custom-table-stage");
    const platesStage = document.getElementById("custom-table-plates");
    if (!flyEl || !flyImg || !tableFrame || !platesStage) return () => { };

    const heroSection = document.getElementById("hero");
    const turntable = document.getElementById("table-turntable");
    const sigById = Object.fromEntries(DATA.signatureDishes.map((d) => [d.id, d]));
    const dishRing = document.getElementById("dish-ring");

    const clearHeroDetached = (exceptEl = null) => {
      if (!dishRing) return;
      dishRing.querySelectorAll(".hero-plate-slot.is-fly-detached").forEach((el) => {
        if (el !== exceptEl) el.classList.remove("is-fly-detached");
      });
    };

    const clearTableHidden = (exceptEl = null) => {
      platesStage.querySelectorAll(".table-placed-dish.is-fly-hidden").forEach((el) => {
        if (el !== exceptEl) el.classList.remove("is-fly-hidden");
      });
    };

    const update = () => {
      const targetId = state.heroFlyId;
      const destSlot = targetId
        ? platesStage.querySelector(`.table-placed-dish[data-dish-id="${targetId}"]`)
        : null;
      const heroSlot =
        targetId && dishRing
          ? dishRing.querySelector(`.hero-plate-slot[data-dish-id="${targetId}"]`)
          : null;

      if (!targetId || !destSlot || !heroSlot || state.heroFlyDelivered) {
        clearHeroDetached();
        clearTableHidden();
        if (destSlot && state.heroFlyDelivered) destSlot.classList.add("is-fly-settled");
        flyEl.style.opacity = "0";
        return;
      }

      const stageRect = tableFrame.getBoundingClientRect();
      const H = window.innerHeight;
      const isMobile = window.innerWidth <= 820;
      const introActive =
        heroSection &&
        (heroSection.classList.contains("phase-intro") ||
          heroSection.classList.contains("phase-centered"));
      const stageDocTop = window.scrollY + stageRect.top;
      const endTop = H * (isMobile ? 0.14 : 0.19);
      const maxScroll = Math.max(240, stageDocTop - endTop);
      const startScroll = Math.min(isMobile ? 48 : 84, maxScroll * 0.25);
      const rawP =
        introActive || window.scrollY <= startScroll
          ? 0
          : clamp((window.scrollY - startScroll) / Math.max(180, maxScroll - startScroll), 0, 1);

      if (rawP <= 0) {
        clearHeroDetached();
        clearTableHidden(destSlot);
        destSlot.classList.add("is-fly-hidden");
        destSlot.classList.remove("is-fly-settled");
        flyEl.style.opacity = "0";
        return;
      }

      if (rawP >= 0.97) {
        state.heroFlyDelivered = true;
        clearHeroDetached();
        clearTableHidden();
        destSlot.classList.add("is-fly-settled");
        flyEl.style.opacity = "0";
        return;
      }

      clearHeroDetached(heroSlot);
      clearTableHidden(destSlot);
      heroSlot.classList.add("is-fly-detached");
      destSlot.classList.add("is-fly-hidden");
      destSlot.classList.remove("is-fly-settled");

      const sig = sigById[targetId];
      const targetSrc = (sig && sig.largeImg) || (tableItemsById[targetId] && tableItemsById[targetId].img);
      if (targetSrc && flyImg.dataset.src !== targetSrc) {
        flyImg.src = targetSrc;
        flyImg.dataset.src = targetSrc;
      }

      const heroImg = heroSlot.querySelector("img") || heroSlot;
      const heroRect = heroImg.getBoundingClientRect();
      const hw = Math.max(48, heroRect.width);
      const hx = heroRect.left + heroRect.width / 2;
      const hy = heroRect.top + heroRect.height / 2;

      const destRect = destSlot.getBoundingClientRect();
      const dw = Math.max(48, destRect.width);
      const dh = Math.max(48, destRect.height);
      const dx = destRect.left + dw / 2;
      const dy = destRect.top + dh / 2;

      const t = clamp(rawP / 0.97, 0, 1);
      const xProg = Math.pow(t, 1.32);
      const yProg = t;
      const xRemain = 1 - xProg;
      const yRemain = 1 - yProg;
      const arcBowX = Math.sin(t * Math.PI) * (isMobile ? 64 : 38);
      const arcDropY = Math.sin(t * Math.PI) * (isMobile ? 14 : 26);
      const curX = hx * xRemain + dx * xProg + arcBowX;
      const curY = hy * yRemain + dy * yProg + arcDropY;
      const curSize = hw * yRemain + dw * yProg;
      const curRot = yProg * 360;
      const airGlow = Math.sin(t * Math.PI);

      flyEl.style.width = `${curSize.toFixed(1)}px`;
      flyEl.style.height = `${curSize.toFixed(1)}px`;
      flyEl.style.opacity = "1";
      flyEl.style.filter = `drop-shadow(0 ${(12 + airGlow * 18).toFixed(0)}px ${(16 + airGlow * 22).toFixed(0)}px rgba(34, 14, 6, ${(0.34 + airGlow * 0.16).toFixed(2)}))`;
      flyEl.style.transform = `translate3d(${(curX - curSize / 2).toFixed(1)}px, ${(curY - curSize / 2).toFixed(1)}px, 0) rotate(${curRot.toFixed(1)}deg)`;
    };

    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        update();
      });
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    if (turntable) turntable.addEventListener("transitionend", scheduleUpdate);
    update();
    return update;
  }

  /* =========================================================================
     4. THE KITCHEN: LAZY VIDEOS, EMBER SPRITE & 4 COMBO CARDS
     ========================================================================= */
  function initKitchenAndVideos() {
    const combosGrid = document.getElementById("combos-grid");
    if (combosGrid) {
      combosGrid.innerHTML = DATA.combos
        .map((c) => {
          const saving = c.oldPrice - c.price;
          return `
            <article class="combo-card">
              <div class="combo-media">
                <img src="${c.img}" alt="${c.title}" loading="lazy" />
                <span class="combo-tag">${c.badge}</span>
                <span class="combo-kind">${c.kind}</span>
                <span class="combo-rating"><span class="star">★</span> ${c.rating} · ${c.reviews}</span>
              </div>
              <div class="combo-body">
                <h3>${c.title}</h3>
                <p>${c.subtitle}</p>
                <div class="combo-price-bar">
                  <div class="combo-prices">
                    <span class="combo-old">₹${c.oldPrice}</span>
                    <span class="combo-new">₹${c.price}</span>
                  </div>
                  <span class="combo-save">Save ₹${saving}</span>
                </div>
                <button type="button" class="combo-add-btn" data-add-combo="${c.tableItemId}">+ Add to my booking</button>
              </div>
            </article>
          `;
        })
        .join("");

      combosGrid.querySelectorAll("[data-add-combo]").forEach((btn) => {
        btn.addEventListener("click", () => {
          addItemToTable(btn.dataset.addCombo, btn);
          const orig = btn.dataset.origLabel || btn.textContent;
          btn.dataset.origLabel = orig;
          btn.textContent = "ADDED TO TABLE ✓";
          btn.classList.add("is-added");
          clearTimeout(btn._addTimer);
          btn._addTimer = setTimeout(() => {
            btn.classList.remove("is-added");
            btn.textContent = orig;
          }, 1150);
        });
      });
    }

    const videos = Array.from(document.querySelectorAll("video.lazy-video"));
    const isSmallOrSaver =
      window.innerWidth <= 768 ||
      (navigator.connection && navigator.connection.saveData);

    const loadObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const v = entry.target;
          if (!v.dataset.loaded) {
            v.dataset.loaded = "1";
            const src = isSmallOrSaver && v.dataset.mobileSrc ? v.dataset.mobileSrc : v.dataset.src;
            v.src = src;
            v.addEventListener("canplay", () => v.classList.add("is-ready"), { once: true });
            v.addEventListener("error", () => v.classList.remove("is-ready"), { once: true });
          }
          loadObserver.unobserve(v);
        });
      },
      { rootMargin: "600px 0px" }
    );

    const playObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const v = entry.target;
          if (entry.isIntersecting) {
            if (v.classList.contains("is-ready")) v.play().catch(() => { });
          } else {
            v.pause();
          }
        });
      },
      { threshold: 0.15 }
    );

    videos.forEach((v) => {
      loadObserver.observe(v);
      playObserver.observe(v);
    });

    const canvas = document.getElementById("ember-canvas");
    if (canvas && canvas.getContext) {
      const ctx = canvas.getContext("2d");
      const sprite = document.createElement("canvas");
      sprite.width = 24;
      sprite.height = 24;
      const sctx = sprite.getContext("2d");
      const grad = sctx.createRadialGradient(12, 12, 0, 12, 12, 12);
      grad.addColorStop(0, "rgba(255, 240, 165, 1)");
      grad.addColorStop(0.35, "rgba(255, 130, 30, 0.8)");
      grad.addColorStop(1, "rgba(255, 80, 0, 0)");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 24, 24);

      const particles = Array.from({ length: 28 }, () => ({
        x: Math.random(),
        y: Math.random(),
        vy: 0.0012 + Math.random() * 0.0022,
        vx: (Math.random() - 0.5) * 0.0008,
        size: 6 + Math.random() * 14,
        alpha: 0.35 + Math.random() * 0.55,
      }));

      let emberVisible = false;
      function resizeCanvas() {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
      }
      resizeCanvas();
      window.addEventListener("resize", resizeCanvas, { passive: true });

      const visObs = new IntersectionObserver(
        (entries) => { emberVisible = entries[0].isIntersecting; },
        { threshold: 0.05 }
      );
      visObs.observe(canvas);

      function stepEmbers() {
        if (emberVisible && canvas.width > 0) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          for (const p of particles) {
            p.y -= p.vy;
            p.x += p.vx + Math.sin(p.y * 12) * 0.0003;
            if (p.y < -0.05) {
              p.y = 1.05;
              p.x = Math.random();
            }
            ctx.globalAlpha = p.alpha;
            ctx.drawImage(sprite, p.x * canvas.width, p.y * canvas.height, p.size, p.size);
          }
          ctx.globalAlpha = 1;
        }
        requestAnimationFrame(stepEmbers);
      }
      requestAnimationFrame(stepEmbers);
    }
  }

  /* =========================================================================
     5. DINING AT THE GRAND JAIL
     ========================================================================= */
  function initDiningStrips() {
    const container = document.getElementById("dining-strips");
    if (!container) return;

    container.innerHTML = DATA.diningStrips
      .map(
        (s, idx) => `
        <button type="button" class="dining-strip ${idx === 0 ? "is-open" : ""}" data-idx="${idx}">
          <img src="${s.img}" alt="${s.title}" loading="eager" decoding="async" />
          <div class="strip-scrim"></div>
          <span class="strip-vertical-label">${s.label}</span>
          <div class="strip-open-info">
            <span>${s.kicker}</span>
            <strong>${s.title}</strong>
          </div>
        </button>
      `
      )
      .join("");

    const stripEls = Array.from(container.querySelectorAll(".dining-strip"));
    let activeStripIdx = 0;
    let tapLockScrollY = null;

    function openStrip(idx) {
      if (idx < 0 || idx >= stripEls.length || idx === activeStripIdx) return;
      activeStripIdx = idx;
      stripEls.forEach((el, k) => el.classList.toggle("is-open", k === idx));
    }

    stripEls.forEach((el, idx) => {
      el.addEventListener("mouseenter", () => {
        if (window.innerWidth > 820) openStrip(idx);
      });
      el.addEventListener("focus", () => openStrip(idx));
      el.addEventListener("click", () => {
        openStrip(idx);
        tapLockScrollY = window.scrollY;
      });
    });

    function syncMobileDiningScroll() {
      if (window.innerWidth > 820) return;
      if (tapLockScrollY !== null) {
        if (Math.abs(window.scrollY - tapLockScrollY) < window.innerHeight * 0.28) return;
        tapLockScrollY = null;
      }
      const rect = container.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      if (rect.top > vh || rect.bottom < 0) return;

      const span = Math.max(220, rect.height - 150);
      const prog = clamp((vh * 0.54 - rect.top) / span, 0, 1);
      const targetIdx = Math.round(prog * (stripEls.length - 1));
      openStrip(targetIdx);
    }

    let ticking = false;
    window.addEventListener(
      "scroll",
      () => {
        if (window.innerWidth > 820 || ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          syncMobileDiningScroll();
        });
      },
      { passive: true }
    );
    syncMobileDiningScroll();
  }

  /* =========================================================================
     6. THE MENU BOOK (ui.mp4 00:25 - 00:32 — Two-Page Spread on Desktop & Mobile!)
     ========================================================================= */
  function initMenuBook() {
    const section = document.getElementById("menu-book");
    const book = document.getElementById("book-container");
    const chipsWrap = document.getElementById("chapter-chips");
    const floorShadow = document.getElementById("book-floor-shadow");
    const watermarkEl = section ? section.querySelector(".menubook-watermark") : null;
    if (!section || !book || !chipsWrap) return;

    const chapters = DATA.menuBook.chapters;
    const leaves = [];
    const stickyEl = section.querySelector(".menubook-sticky");
    const bookSpine = document.getElementById("book-spine");

    const cornerBracketSvg = `
      <svg viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M2 26V2H26" stroke="#d9aa52" stroke-width="1.35"/>
        <path d="M7 22V7H22" stroke="#d9aa52" stroke-width="0.95" opacity="0.75"/>
        <rect x="7" y="7" width="6" height="6" stroke="#d9aa52" stroke-width="0.95"/>
      </svg>`;

    const tocRowsHtml = chapters
      .map(
        (chap, idx) => `
        <button type="button" class="welcome-toc-row" data-toc-spread="${idx + 1}" style="--row-i:${idx + 2}">
          <span class="toc-stamp">${chap.stamp}</span>
          <span class="toc-title">${chap.title}</span>
          <span class="toc-dots"></span>
          <span class="toc-pg">0${idx * 2 + 3}</span>
        </button>`
      )
      .join("");

    const coverLeaf = document.createElement("div");
    coverLeaf.className = "book-leaf is-cover-leaf";
    coverLeaf.innerHTML = `
      <div class="book-face front book-cover-face">
        <img class="cover-leather-tex" src="${DATA.menuBook.coverImg}" alt="${DATA.brand.name} Leather Menu" />
        <div class="cover-leather-vignette" aria-hidden="true"></div>
        <div class="cover-spine-groove" aria-hidden="true"></div>
        <div class="cover-gold-frame" aria-hidden="true">
          <span class="cover-corner tl">${cornerBracketSvg}</span>
          <span class="cover-corner tr">${cornerBracketSvg}</span>
          <span class="cover-corner bl">${cornerBracketSvg}</span>
          <span class="cover-corner br">${cornerBracketSvg}</span>
        </div>
        <div class="book-cover-emblem">
          <svg class="cover-crest-svg" viewBox="0 0 156 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="2" y="5" width="32" height="32" rx="8" fill="#4e0c18" stroke="#f0c869" stroke-width="1.5" />
            <path d="M10 8V34M18 8V34M26 8V34" stroke="#f0c869" stroke-width="1.7" stroke-linecap="round" opacity="0.9" />
            <path d="M18 11C18 11 23 16 23 20.5C23 23.5 20.8 25.8 18 25.8C15.2 25.8 13 23.5 13 20.5C13 18.2 14.4 16 15.6 14.5C15.8 16.5 16.9 17.5 18 17.5C19.3 17.5 18.7 13.7 18 11Z" fill="#ff732c" stroke="#f0c869" stroke-width="1" />
            <text x="42" y="15" fill="#f0c869" font-family="Archivo, sans-serif" font-weight="900" font-size="9.5" letter-spacing="0.2em">THE</text>
            <text x="42" y="34" fill="#fff3d6" font-family="Anton, sans-serif" font-size="16" letter-spacing="0.05em">GRAND JAIL</text>
          </svg>
          <span class="cover-script-title">The Menu</span>
          <span class="cover-crimson-stamp">रसोई</span>
          <span class="cover-sub-tag">CELLBLOCK SPICE · TANDOOR &amp; WOK</span>
        </div>
        <div class="leaf-shade front-shade" aria-hidden="true"></div>
      </div>
      <div class="book-face back book-paper-face book-welcome-face">
        <div class="welcome-photo-wrap reveal-step" style="--row-i:0">
          <img src="${chapters[0].leftImg}" alt="${DATA.brand.name}" loading="lazy" />
        </div>
        <span class="welcome-accent reveal-step" style="--row-i:1">तंदूर · आग</span>
        <h3 class="welcome-title reveal-step" style="--row-i:1">WELCOME TO <span>${DATA.brand.shortName}</span></h3>
        <p class="welcome-copy reveal-step" style="--row-i:1">
          Live 420° charcoal embers and blazing woks roast every plate behind the wrought-iron cells — bold spice, honest flame, served to order.
        </p>
        <div class="welcome-toc-list">${tocRowsHtml}</div>
        <div class="page-footer-note">
          <span>02</span>
          <span>CELLBLOCK INDEX</span>
        </div>
        <div class="leaf-shade back-shade" aria-hidden="true"></div>
      </div>
    `;
    book.appendChild(coverLeaf);
    leaves.push(coverLeaf);

    chapters.forEach((chap, idx) => {
      const nextChap = chapters[idx + 1];
      const leaf = document.createElement("div");
      leaf.className = "book-leaf";

      const itemsHtml = chap.items
        .map(
          (item, itemIdx) => `
          <div class="page-dish-item" style="--row-i:${itemIdx}">
            <div class="page-dish-top">
              <span class="veg-mark ${item.veg ? "" : "is-nonveg"}"><span class="veg-dot"></span></span>
              <span class="page-dish-name">${item.name}</span>
              <span class="page-dish-leader"></span>
              <span class="page-dish-price">₹${item.price}</span>
              <button type="button" class="page-dish-add" data-book-add="${item.tableId}" aria-label="Add ${item.name} to table">+</button>
            </div>
            <p class="page-dish-desc">${item.desc}</p>
          </div>
        `
        )
        .join("");

      const backChap = nextChap || chap;
      const backPhoto = backChap.leftImg;
      const backTitle = nextChap ? nextChap.title : "RESERVE YOUR CELL";
      const backSub = nextChap ? nextChap.subtitle : "Experience live flame dining inside The Grand Jail";
      const pageNoRight = String(idx * 2 + 3).padStart(2, "0");
      const pageNoLeft = String(idx * 2 + 4).padStart(2, "0");

      leaf.innerHTML = `
        <div class="book-face front book-paper-face">
          <div class="page-top-head">
            <div class="page-chap-left">
              <div>
                <span class="page-chap-no">${chap.chapterNo}</span>
                <h3 class="page-chap-title">${chap.title}</h3>
              </div>
            </div>
            <span class="page-red-seal">${chap.stamp}</span>
          </div>
          <div class="page-wavy-divider"></div>
          <p class="page-subtitle">${chap.subtitle}</p>
          <div class="page-items-list">${itemsHtml}</div>
          <div class="page-footer-note">
            <span>● Veg ● Non-veg · Prices in ₹</span>
            <span>${pageNoRight}</span>
          </div>
          <div class="leaf-shade front-shade" aria-hidden="true"></div>
        </div>
        <div class="book-face back book-photo-face is-fullbleed">
          <img class="photo-bleed-img" src="${backPhoto}" alt="${backTitle}" loading="lazy" />
          <div class="photo-page-scrim" aria-hidden="true"></div>
          <div class="photo-spine-gutter" aria-hidden="true"></div>
          <div class="book-photo-meta">
            <h4 class="photo-meta-title">${backTitle}</h4>
            <p class="photo-meta-sub">${backSub}</p>
            <span class="photo-meta-pg">${pageNoLeft}</span>
          </div>
          <div class="leaf-shade back-shade" aria-hidden="true"></div>
        </div>
      `;
      book.appendChild(leaf);
      leaves.push(leaf);
    });

    book.querySelectorAll("[data-book-add]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        addItemToTable(btn.dataset.bookAdd);
      });
    });

    const leafFaces = leaves.map((leaf) => ({
      front: leaf.querySelector(".book-face.front"),
      back: leaf.querySelector(".book-face.back"),
      frontShade: leaf.querySelector(".front-shade"),
      backShade: leaf.querySelector(".back-shade"),
    }));

    const chipMeta = [
      { label: "COVER", stamp: "GJ" },
      ...chapters.map((c) => ({ label: c.chip, stamp: c.stamp })),
    ];
    chipsWrap.innerHTML = chipMeta
      .map(
        (m, idx) => `
        <button type="button" class="chapter-chip ${idx === 0 ? "is-active" : ""}" data-spread="${idx}" aria-label="${m.label}">
          <span class="chip-label">${m.label}</span>
          <span class="chip-stamp" aria-hidden="true">${m.stamp}</span>
        </button>`
      )
      .join("");
    const chipEls = Array.from(chipsWrap.querySelectorAll(".chapter-chip"));

    let secTop = 0;
    let secSpan = 1;
    let p = 0;
    let lastDrawnP = -1;
    let bookVisible = false;
    let activeSpread = 0;
    const totalPages = chapters.length;
    const revealedSpreads = new Array(totalPages + 1).fill(false);

    const isMobileBook = () => window.innerWidth <= 820;
    let manualMobileTarget = null;

    function measureBook() {
      const stickyTop = stickyEl ? parseFloat(getComputedStyle(stickyEl).top) || 0 : 0;
      const stickyH = stickyEl ? stickyEl.offsetHeight : window.innerHeight;
      secTop = section.getBoundingClientRect().top + window.scrollY - stickyTop;
      secSpan = Math.max(1, section.offsetHeight - stickyH);
      if (!isMobileBook()) manualMobileTarget = null;
    }
    measureBook();
    window.addEventListener("resize", measureBook, { passive: true });
    window.addEventListener("load", measureBook, { passive: true });

    function scrollToSpread(spreadIdx) {
      const clamped = clamp(spreadIdx, 0, totalPages);
      if (isMobileBook()) {
        manualMobileTarget = clamped;
        return;
      }
      const targetProgress = clamped / totalPages;
      const targetY = secTop + targetProgress * secSpan;
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }

    chipEls.forEach((chip, idx) => chip.addEventListener("click", () => scrollToSpread(idx)));
    book.querySelectorAll("[data-toc-spread]").forEach((row) => {
      row.addEventListener("click", (e) => {
        e.stopPropagation();
        scrollToSpread(Number(row.dataset.tocSpread));
      });
    });
    document.getElementById("book-prev-btn").addEventListener("click", () => scrollToSpread(activeSpread - 1));
    document.getElementById("book-next-btn").addEventListener("click", () => scrollToSpread(activeSpread + 1));

    // Mobile swipe & page-tap flip without jumping page scroll
    let bookTouchX = null;
    let bookTouchY = null;
    book.addEventListener("touchstart", (e) => {
      if (!isMobileBook() || !e.touches[0]) return;
      bookTouchX = e.touches[0].clientX;
      bookTouchY = e.touches[0].clientY;
    }, { passive: true });
    book.addEventListener("touchend", (e) => {
      if (!isMobileBook() || bookTouchX === null || !e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - bookTouchX;
      const dy = e.changedTouches[0].clientY - bookTouchY;
      bookTouchX = null;
      bookTouchY = null;
      if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        scrollToSpread(activeSpread + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });
    book.addEventListener("click", (e) => {
      if (!isMobileBook() || e.target.closest("button, a")) return;
      if (activeSpread === 0) {
        scrollToSpread(1);
        return;
      }
      const rect = book.getBoundingClientRect();
      const tapRight = e.clientX - rect.left > rect.width * 0.5;
      scrollToSpread(activeSpread + (tapRight ? 1 : -1));
    });

    const visObs = new IntersectionObserver(
      (entries) => { bookVisible = entries[0].isIntersecting; },
      { rootMargin: "200px 0px" }
    );
    visObs.observe(section);

    function setSpreadReveal(spreadIdx, on) {
      if (spreadIdx < 1 || spreadIdx > totalPages) return;
      if (revealedSpreads[spreadIdx] === on) return;
      revealedSpreads[spreadIdx] = on;
      const leftFace = leafFaces[spreadIdx - 1]?.back;
      const rightFace = leafFaces[spreadIdx]?.front;
      if (leftFace) leftFace.classList.toggle("is-revealed", on);
      if (rightFace) rightFace.classList.toggle("is-revealed", on);
    }

    function stepBook() {
      let target;
      if (isMobileBook()) {
        const rect = section.getBoundingClientRect();
        if (rect.top > window.innerHeight * 0.92) {
          manualMobileTarget = null;
        }
        if (manualMobileTarget !== null) {
          target = manualMobileTarget;
        } else {
          target = clamp((window.innerHeight * 0.56 - rect.top) / (window.innerHeight * 0.24), 0, 1);
        }
      } else {
        target = clamp((window.scrollY - secTop) / secSpan, 0, 1) * totalPages;
      }
      p += (target - p) * 0.095;
      if (Math.abs(target - p) < 0.0008) p = target;

      if (Math.abs(p - lastDrawnP) > 0.0004 || (bookVisible && lastDrawnP < 0)) {
        lastDrawnP = p;

        const leafStates = leaves.map((_, i) => easeInOutCubic(clamp((p - i - 0.08) / 0.84, 0, 1)));
        let topRightIdx = -1;
        let topLeftIdx = -1;
        let activeFlipT = 0;
        for (let i = 0; i < leafStates.length; i++) {
          if (leafStates[i] === 0 && topRightIdx === -1) topRightIdx = i;
          if (leafStates[i] === 1) topLeftIdx = i;
          if (leafStates[i] > 0 && leafStates[i] < 1) {
            activeFlipT = leafStates[i];
          }
        }

        const anyTurning = activeFlipT > 0;
        const restZ = anyTurning ? -22 : 0;

        leaves.forEach((leaf, i) => {
          const t = leafStates[i];
          const faces = leafFaces[i];
          if (t === 0) {
            leaf.style.visibility = i === topRightIdx ? "visible" : "hidden";
            leaf.style.transform = `translateZ(${restZ}px) rotateY(0deg)`;
            leaf.style.zIndex = String(20 - i);
            if (faces.front) faces.front.style.visibility = "visible";
            if (faces.back) faces.back.style.visibility = "hidden";
            if (faces.frontShade) faces.frontShade.style.opacity = "0";
            if (faces.backShade) faces.backShade.style.opacity = "0.26";
          } else if (t === 1) {
            leaf.style.visibility = i === topLeftIdx ? "visible" : "hidden";
            leaf.style.transform = `translateZ(${restZ}px) rotateY(-180deg)`;
            leaf.style.zIndex = String(20 + i);
            if (faces.front) faces.front.style.visibility = "hidden";
            if (faces.back) faces.back.style.visibility = "visible";
            if (faces.frontShade) faces.frontShade.style.opacity = "0.24";
            if (faces.backShade) faces.backShade.style.opacity = "0";
          } else {
            const lift = Math.sin(Math.PI * t);
            leaf.style.visibility = "visible";
            // Apply translateZ BEFORE rotateY so spine hinge stays anchored at x=50% with zero gap
            leaf.style.transform = `translateZ(${(lift * 14 + 12).toFixed(1)}px) rotateY(${(-180 * t).toFixed(2)}deg)`;
            leaf.style.zIndex = "45";
            if (faces.front) faces.front.style.visibility = t < 0.52 ? "visible" : "hidden";
            if (faces.back) faces.back.style.visibility = t > 0.48 ? "visible" : "hidden";
            if (faces.frontShade) faces.frontShade.style.opacity = (t < 0.5 ? lift * 0.24 : 0.24).toFixed(3);
            if (faces.backShade) faces.backShade.style.opacity = (t < 0.5 ? 0.26 : lift * 0.26).toFixed(3);
          }
        });

        for (let k = 1; k <= totalPages; k++) {
          const prevOpen = leafStates[k - 1] >= 0.55;
          const nextClosed = (leafStates[k] ?? 0) <= 0.45;
          setSpreadReveal(k, prevOpen && nextClosed);
        }

        const coverFrac = 1 - clamp(p, 0, 1);
        const shiftX = Math.round(-(book.offsetWidth * 0.25) * coverFrac);
        book.style.transform = `translate3d(${shiftX}px, 0, 0)`;

        if (bookSpine) {
          bookSpine.style.opacity = String(clamp(1 - coverFrac * 1.15, 0, 1).toFixed(3));
        }

        if (floorShadow) {
          const openAmt = 1 - coverFrac;
          const shScale = 0.56 + 0.44 * openAmt;
          const shX = -18 * coverFrac;
          floorShadow.style.transform = `translate3d(${shX.toFixed(1)}%, 0, 0) scaleX(${shScale.toFixed(3)})`;
          floorShadow.style.opacity = (0.7 + 0.2 * Math.sin(Math.PI * activeFlipT)).toFixed(3);
        }

        if (watermarkEl) {
          const rot = ((p / totalPages) * 7 - 3.5).toFixed(2);
          watermarkEl.style.transform = `rotate(${rot}deg) scale(1.02)`;
        }

        const nextSpread = clamp(Math.round(p), 0, totalPages);
        if (nextSpread !== activeSpread) {
          activeSpread = nextSpread;
          chipEls.forEach((c, k) => c.classList.toggle("is-active", k === activeSpread));
        }
      }

      requestAnimationFrame(stepBook);
    }
    requestAnimationFrame(stepBook);
  }

  /* =========================================================================
     7. MOCKTAIL REEL + SVG JELLY RIBBON
     ========================================================================= */
  function initMocktailReel() {
    const section = document.getElementById("mocktail-reel");
    const track = document.getElementById("reel-track");
    const barFill = document.getElementById("reel-bar-fill");
    const countEl = document.getElementById("reel-count");
    const typedEl = document.getElementById("reel-typed-word");
    const svgPath = document.getElementById("jelly-ribbon-path");
    const svgBg = document.getElementById("jelly-ribbon-bg");
    const textPath = document.getElementById("jelly-text-path");
    const ribbonWrap = document.getElementById("jelly-ribbon-wrap");

    if (!section || !track) return;

    track.innerHTML = DATA.mocktailReel
      .map(
        (m) => `
        <article class="reel-card">
          <span class="reel-num">${m.num}</span>
          <div class="reel-card-frame">
            <img src="${m.img}" alt="${m.name}" loading="lazy" />
            <div class="reel-name">${m.name}</div>
          </div>
        </article>
      `
      )
      .join("");

    const cards = Array.from(track.querySelectorAll(".reel-card"));

    const words = ["SERIOUSLY", "DANGEROUSLY", "MUCH TOO", "WILDLY"];
    let wordIdx = 0;
    let charLen = words[0].length;
    let deleting = true;

    function tickTyping() {
      const currentWord = words[wordIdx];
      if (deleting) {
        charLen -= 1;
        typedEl.textContent = currentWord.slice(0, Math.max(0, charLen));
        if (charLen <= 0) {
          deleting = false;
          wordIdx = (wordIdx + 1) % words.length;
          setTimeout(tickTyping, 220);
          return;
        }
        setTimeout(tickTyping, 60);
      } else {
        charLen += 1;
        typedEl.textContent = currentWord.slice(0, charLen);
        if (charLen >= currentWord.length) {
          deleting = true;
          setTimeout(tickTyping, 1650);
          return;
        }
        setTimeout(tickTyping, 90);
      }
    }
    setTimeout(tickTyping, 1500);

    let reelTop = 0;
    let reelSpan = 1;
    let maxX = 0;
    let currentX = 0;
    let lastCountText = "";
    let reelVisible = false;

    const reelStickyEl = section.querySelector(".reel-sticky");
    function measureReel() {
      const stickyTop = reelStickyEl ? parseFloat(getComputedStyle(reelStickyEl).top) || 0 : 0;
      const stickyH = reelStickyEl ? reelStickyEl.offsetHeight : window.innerHeight;
      reelTop = section.getBoundingClientRect().top + window.scrollY - stickyTop;
      reelSpan = Math.max(1, section.offsetHeight - stickyH);
      maxX = Math.max(0, track.scrollWidth - window.innerWidth + 40);
    }

    measureReel();
    window.addEventListener("resize", measureReel, { passive: true });
    window.addEventListener("load", measureReel, { passive: true });

    let mouseNormX = 0.5;
    let mousePullY = 0;
    let ribbonOffset = 0;

    if (ribbonWrap) {
      ribbonWrap.addEventListener("pointermove", (e) => {
        const rect = ribbonWrap.getBoundingClientRect();
        mouseNormX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
        mousePullY = clamp(((e.clientY - rect.top) / rect.height - 0.5) * 34, -18, 18);
      });
      ribbonWrap.addEventListener("pointerleave", () => { mousePullY = 0; });
    }

    const visObs = new IntersectionObserver(
      (entries) => { reelVisible = entries[0].isIntersecting; },
      { rootMargin: "120px 0px" }
    );
    visObs.observe(section);

    function stepReel(now) {
      const hold = reelSpan * 0.08;
      const p = clamp((window.scrollY - reelTop - hold) / Math.max(1, reelSpan - 2 * hold), 0, 1);
      const targetX = -p * maxX;

      if (reelVisible || Math.abs(targetX - currentX) > 0.3) {
        const diff = targetX - currentX;
        currentX += diff * 0.1;

        if (Math.abs(diff) > 0.05 || reelVisible) {
          track.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
          const wobble = clamp(diff * 0.03, -6, 6);
          for (let i = 0; i < cards.length; i++) {
            const baseTilt = i % 2 === 0 ? -1.2 : 1.2;
            cards[i].style.setProperty("--wobble", `${(baseTilt + wobble).toFixed(2)}deg`);
          }

          const cardIdx = clamp(Math.round(p * (cards.length - 1)) + 1, 1, cards.length);
          const nextCount = `0${cardIdx} / 0${cards.length}`;
          if (nextCount !== lastCountText) {
            lastCountText = nextCount;
            countEl.textContent = nextCount;
          }
          barFill.style.width = `${Math.max(12, p * 100).toFixed(1)}%`;
        }

        if (reelVisible && svgPath && svgBg && textPath) {
          const t = now * 0.0018;
          const y1 = 45 + Math.sin(t) * 12 + (mouseNormX < 0.5 ? mousePullY : 0);
          const y2 = 45 - Math.sin(t + 1.4) * 12 + (mouseNormX >= 0.5 ? mousePullY : 0);
          const d = `M-40,45 C400,${y1.toFixed(1)} 1200,${y2.toFixed(1)} 1640,45`;
          svgPath.setAttribute("d", d);
          svgBg.setAttribute("d", d);
          ribbonOffset = (ribbonOffset - 0.12) % 50;
          textPath.setAttribute("startOffset", `${ribbonOffset.toFixed(2)}%`);
        }
      }
      requestAnimationFrame(stepReel);
    }
    requestAnimationFrame(stepReel);
  }

  /* =========================================================================
     8. OFFERS SLIDER (Diagonal Ribbon Wipe + Starburst + % Count-Up)
     ========================================================================= */
  function initOffersSlider() {
    const section = document.getElementById("offers");
    const cardEl = document.getElementById("offers-card");
    const slidesEl = document.getElementById("offers-slides");
    const dotsEl = document.getElementById("offers-dots");
    if (!section || !cardEl || !slidesEl || !dotsEl) return;

    const propMap = [
      ["assets/props/red-chilli.webp", "assets/props/curry-leaves.webp", "assets/props/cloves.webp", "assets/props/cardamom.webp"],
      ["assets/props/bay-leaf.webp", "assets/props/green-chilli.webp", "assets/props/coriander.webp", "assets/props/cardamom.webp"],
      ["assets/props/mint.webp", "assets/props/curry-leaves.webp", "assets/props/red-chilli.webp", "assets/props/cinnamon.webp"],
    ];

    function buildKineticHeadline(text) {
      const words = String(text || "").trim().split(/\s+/);
      let charIdx = 0;
      const totalChars = words.join("").length;
      return words
        .map((word) => {
          const letters = Array.from(word)
            .map((ch) => {
              const isLast = charIdx === totalChars - 1;
              const html = `<span class="offer-ch ${isLast ? "is-last" : ""}" style="--ci:${charIdx}">${ch}</span>`;
              charIdx += 1;
              return html;
            })
            .join("");
          return `<span class="offer-word">${letters}</span>`;
        })
        .join(" ");
    }

    const stage = document.createElement("div");
    stage.className = "offers-stage";

    stage.innerHTML = `
      <div class="offer-sunburst" aria-hidden="true"></div>
      <div class="offer-sparkles" aria-hidden="true">
        <span></span><span></span><span></span><span></span><span></span><span></span>
      </div>
      ${DATA.offers
        .map((o, idx) => {
          const props = propMap[idx % propMap.length];
          const pctMatch = String(o.sealNum || "25%").match(/(\d+)/);
          const pctTarget = pctMatch ? Number(pctMatch[1]) : 25;
          const pctSuffix = String(o.sealNum || "%").replace(/\d+/g, "") || "%";
          return `
            <article class="offer-slide ${idx === 0 ? "is-active" : ""}" data-offer-idx="${idx}" aria-hidden="${idx === 0 ? "false" : "true"}">
              <div class="offer-copy">
                <div class="offer-brand-top">${DATA.brand.shortName} <small>${DATA.brand.subName}</small></div>
                <span class="offer-kicker">${o.kicker}</span>
                <h3 class="offer-headline">
                  <span class="offer-hl-white">${buildKineticHeadline(o.headlineWhite)}</span>
                  <span class="offer-hl-yellow">${o.headlineYellow}</span>
                </h3>
                <div class="offer-sub-wrap">
                  <span class="offer-sub-script">${o.subScript}</span>
                  <span class="offer-sub-line" aria-hidden="true"></span>
                </div>
                <div class="offer-actions">
                  <button type="button" class="btn-yellow-pill offer-cta-btn" data-offer-item="${o.addItemId}">${o.cta} →</button>
                  <div class="offer-stamp"><strong>${o.stampTop}</strong>${o.stampBottom}</div>
                </div>
              </div>
              <div class="offer-visual">
                <div class="offer-orbit-ring" aria-hidden="true"></div>
                <div class="offer-circle-frame">
                  <img class="offer-plate-img" src="${o.img}" alt="${o.headlineWhite} ${o.headlineYellow}" loading="eager" decoding="async" />
                  <img class="offer-prop op-1" src="${props[0]}" alt="" aria-hidden="true" loading="eager" decoding="async" />
                  <img class="offer-prop op-2" src="${props[1]}" alt="" aria-hidden="true" loading="eager" decoding="async" />
                  <img class="offer-prop op-3" src="${props[2]}" alt="" aria-hidden="true" loading="eager" decoding="async" />
                  <img class="offer-prop op-4" src="${props[3]}" alt="" aria-hidden="true" loading="eager" decoding="async" />
                </div>
                <div class="offer-seal" data-pct="${pctTarget}" data-suffix="${pctSuffix}">
                  <span class="seal-top">${String(o.sealTop).trim().toUpperCase() === "SAVE" ? "SPECIAL" : o.sealTop}</span>
                  <div class="seal-mid">
                    <small>SAVE</small>
                    <strong class="offer-seal-num">0${pctSuffix}</strong>
                  </div>
                  <span class="seal-bot">${o.sealBottom}</span>
                </div>
              </div>
              <span class="offer-url-foot" aria-hidden="true">${o.urlLabel}</span>
            </article>
          `;
        })
        .join("")}
      <div class="offer-wipe-curtain" id="offer-wipe-curtain" aria-hidden="true">
        <span class="wipe-dark-lead"></span>
        <span class="wipe-gold-band"></span>
        <span class="wipe-crimson-gap"></span>
        <span class="wipe-white-band"></span>
        <span class="wipe-dark-trail"></span>
      </div>
    `;

    slidesEl.innerHTML = "";
    slidesEl.appendChild(stage);

    const slideEls = Array.from(stage.querySelectorAll(".offer-slide"));
    const wipeEl = document.getElementById("offer-wipe-curtain");
    stage.querySelectorAll("img").forEach((img) => {
      if (typeof img.decode === "function") img.decode().catch(() => { });
    });
    dotsEl.innerHTML = DATA.offers
      .map((_, i) => `<button type="button" class="offer-dot ${i === 0 ? "is-active" : ""}" data-idx="${i}" aria-label="Offer ${i + 1}"></button>`)
      .join("");
    const dots = Array.from(dotsEl.querySelectorAll(".offer-dot"));

    let pctRaf = null;
    let swapTimer = null;
    let wipeTimer = null;
    let enterRaf = null;
    let wipeRaf = null;
    let autoTimer = null;
    let hasPlayedIntro = false;
    let isTransitioning = false;

    function animateDiscountCount(slide) {
      if (pctRaf) cancelAnimationFrame(pctRaf);
      const seal = slide ? slide.querySelector(".offer-seal") : null;
      const numEl = slide ? slide.querySelector(".offer-seal-num") : null;
      if (!seal || !numEl) return;
      const target = Number(seal.dataset.pct) || 25;
      const suffix = seal.dataset.suffix || "%";
      const startTs = performance.now() + 180;
      const duration = 500;

      numEl.textContent = `0${suffix}`;
      function tick(now) {
        if (now < startTs) {
          pctRaf = requestAnimationFrame(tick);
          return;
        }
        const prog = clamp((now - startTs) / duration, 0, 1);
        const eased = 1 - Math.pow(1 - prog, 3);
        const val = Math.round(eased * target);
        numEl.textContent = `${val}${suffix}`;
        if (prog < 1) {
          pctRaf = requestAnimationFrame(tick);
        }
      }
      pctRaf = requestAnimationFrame(tick);
    }

    function playDiagonalWipe(direction = 1) {
      if (!wipeEl) return;
      if (wipeRaf) cancelAnimationFrame(wipeRaf);
      wipeEl.classList.remove("is-wiping", "is-wiping-rev");
      wipeRaf = requestAnimationFrame(() => {
        wipeRaf = null;
        wipeEl.classList.add(direction < 0 ? "is-wiping-rev" : "is-wiping");
      });
      clearTimeout(wipeTimer);
      wipeTimer = setTimeout(() => {
        wipeEl.classList.remove("is-wiping", "is-wiping-rev");
      }, 720);
    }

    function activateSlide(nextIdx) {
      if (enterRaf) cancelAnimationFrame(enterRaf);
      let activeSlide = null;
      slideEls.forEach((s, k) => {
        const active = k === nextIdx;
        s.classList.remove("is-entering");
        s.classList.toggle("is-active", active);
        s.setAttribute("aria-hidden", active ? "false" : "true");
        if (active) activeSlide = s;
      });
      if (activeSlide) {
        enterRaf = requestAnimationFrame(() => {
          enterRaf = null;
          activeSlide.classList.add("is-entering");
          animateDiscountCount(activeSlide);
        });
      }
      dots.forEach((d, k) => d.classList.toggle("is-active", k === nextIdx));
    }

    function goOffer(idx, withWipe = true, dirHint = 0) {
      const n = DATA.offers.length;
      const next = ((idx % n) + n) % n;
      if (isTransitioning && withWipe) return;
      if (withWipe && next === state.offerIndex && hasPlayedIntro) return;

      const direction = dirHint || (next >= state.offerIndex ? 1 : -1);
      state.offerIndex = next;

      if (!withWipe) {
        activateSlide(next);
        return;
      }

      isTransitioning = true;
      stage.classList.add("is-switching");
      playDiagonalWipe(direction);
      clearTimeout(swapTimer);
      swapTimer = setTimeout(() => {
        activateSlide(next);
        stage.classList.remove("is-switching");
        isTransitioning = false;
      }, 175);
    }

    function resetAutoTimer() {
      clearInterval(autoTimer);
      autoTimer = setInterval(() => {
        if (!hasPlayedIntro || document.hidden) return;
        const r = cardEl.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        goOffer(state.offerIndex + 1, true, 1);
      }, 6800);
    }

    document.getElementById("offer-prev").addEventListener("click", () => {
      hasPlayedIntro = true;
      goOffer(state.offerIndex - 1, true, -1);
      resetAutoTimer();
    });
    document.getElementById("offer-next").addEventListener("click", () => {
      hasPlayedIntro = true;
      goOffer(state.offerIndex + 1, true, 1);
      resetAutoTimer();
    });
    dots.forEach((d, idx) =>
      d.addEventListener("click", () => {
        hasPlayedIntro = true;
        goOffer(idx, true, idx >= state.offerIndex ? 1 : -1);
        resetAutoTimer();
      })
    );

    let touchX = null;
    slidesEl.addEventListener("touchstart", (e) => {
      if (e.touches[0]) touchX = e.touches[0].clientX;
    }, { passive: true });
    slidesEl.addEventListener("touchend", (e) => {
      if (touchX === null || !e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 36) {
        hasPlayedIntro = true;
        goOffer(state.offerIndex + (dx < 0 ? 1 : -1), true, dx < 0 ? 1 : -1);
        resetAutoTimer();
      }
    }, { passive: true });

    cardEl.addEventListener("mouseenter", () => clearInterval(autoTimer));
    cardEl.addEventListener("mouseleave", resetAutoTimer);

    stage.querySelectorAll("[data-offer-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        addItemToTable(btn.dataset.offerItem);
        document.getElementById("set-table").scrollIntoView({ behavior: "smooth" });
      });
    });

    const offerObs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !hasPlayedIntro) {
          hasPlayedIntro = true;
          playDiagonalWipe(1);
          activateSlide(state.offerIndex);
          resetAutoTimer();
        }
      },
      { threshold: 0.25 }
    );
    offerObs.observe(section);
  }

  /* =========================================================================
     9. EVERY NIGHT HAS A MOOD
     ========================================================================= */
  function initMoodMarquee() {
    const wrap = document.getElementById("mood-marquee-wrap");
    const track = document.getElementById("mood-track");
    if (!wrap || !track) return;

    const cardMarkup = (n, i) => `
      <article class="mood-card" data-mood-idx="${i}">
        <div class="mood-media">
          <img src="${n.img}" alt="${n.title}" loading="lazy" />
          <span class="mood-pill">${n.pill}</span>
        </div>
        <div class="mood-bar">
          <h3>${n.title}</h3>
          <span class="mood-arrow" aria-hidden="true">↗</span>
        </div>
        <div class="mood-details">
          <div class="mood-when-row">
            <span>When</span>
            <strong>${n.when}</strong>
          </div>
          <p>${n.description}</p>
        </div>
      </article>
    `;

    const allCards = DATA.moodNights.map(cardMarkup).join("");
    track.innerHTML = allCards + allCards;

    const cards = Array.from(track.querySelectorAll(".mood-card"));

    wrap.addEventListener("mouseenter", () => wrap.classList.add("is-paused"));
    wrap.addEventListener("mouseleave", () => {
      if (!track.querySelector(".mood-card.is-active")) wrap.classList.remove("is-paused");
    });

    cards.forEach((card) => {
      card.addEventListener("click", () => {
        const wasActive = card.classList.contains("is-active");
        cards.forEach((c) => c.classList.remove("is-active"));
        if (!wasActive) {
          card.classList.add("is-active");
          wrap.classList.add("is-paused");
        } else {
          wrap.classList.remove("is-paused");
        }
      });
    });
  }

  /* =========================================================================
     10. FIRE & STEAM WIPE
     ========================================================================= */
  function initFireAndSteam() {
    const stage = document.getElementById("wipe-stage");
    const handle = document.getElementById("wipe-handle");
    if (!stage || !handle) return;

    let userTouched = false;
    let dragging = false;
    let visible = false;

    function setWipePct(pct) {
      stage.style.setProperty("--wipe", `${clamp(pct, 10, 90).toFixed(2)}%`);
    }

    function updateFromPointer(clientX) {
      const rect = stage.getBoundingClientRect();
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setWipePct(pct);
    }

    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest("a, button:not(.wipe-handle)")) return;
      userTouched = true;
      dragging = true;
      updateFromPointer(e.clientX);
      stage.setPointerCapture(e.pointerId);
    });

    stage.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      updateFromPointer(e.clientX);
    });

    const endDrag = () => { dragging = false; };
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);

    const obs = new IntersectionObserver(
      (entries) => { visible = entries[0].isIntersecting; },
      { threshold: 0.1 }
    );
    obs.observe(stage);

    function autoSweep(t) {
      if (!userTouched && visible) {
        const pct = 50 + Math.sin(t * 0.0011) * 26;
        setWipePct(pct);
      }
      requestAnimationFrame(autoSweep);
    }
    requestAnimationFrame(autoSweep);
  }

  /* =========================================================================
     11. BOOKING CARD (DARK THEME) + 3D LOCKUP FLOORPLAN MODAL
     ========================================================================= */
  function initBookingAnd3DSeat() {
    const daysWrap = document.getElementById("booking-days");
    const timesWrap = document.getElementById("booking-times");
    const zonesWrap = document.getElementById("booking-zones");
    const guestCountEl = document.getElementById("guest-count");
    const bookingPhoto = document.getElementById("booking-photo");
    const zoneBadge = document.getElementById("booking-zone-badge");
    const ticketEl = document.getElementById("live-booking-ticket");
    const feedbackEl = document.getElementById("booking-feedback");

    if (!daysWrap || !zonesWrap) return;

    const days = [];
    const baseDate = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      const rule = DATA.hours[d.getDay()];
      const label =
        i === 0
          ? "Today"
          : i === 1
            ? "Tomorrow"
            : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
      days.push({ label, closed: Boolean(rule?.closed) });
    }

    const firstOpenDay = days.findIndex((d) => !d.closed);
    state.selectedDayIndex = firstOpenDay >= 0 ? firstOpenDay : 0;

    function renderDays() {
      daysWrap.innerHTML = days
        .map(
          (d, i) => `
          <button
            type="button"
            class="choice-chip ${i === state.selectedDayIndex ? "is-active" : ""}"
            data-day="${i}"
            ${d.closed ? "disabled" : ""}
          >${d.label}${d.closed ? " (Closed)" : ""}</button>`
        )
        .join("");

      daysWrap.querySelectorAll(".choice-chip:not(:disabled)").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedDayIndex = Number(btn.dataset.day);
          renderDays();
          syncTicketDetails();
        });
      });
    }

    function renderTimes() {
      timesWrap.innerHTML = DATA.bookingTimeSlots
        .map(
          (slot) => `
          <button
            type="button"
            class="choice-chip ${slot === state.selectedTime ? "is-active" : ""}"
            data-time="${slot}"
          >${slot}</button>`
        )
        .join("");

      timesWrap.querySelectorAll(".choice-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedTime = btn.dataset.time;
          renderTimes();
          syncTicketDetails();
        });
      });
    }

    function renderZones() {
      zonesWrap.innerHTML = DATA.bookingZones
        .map(
          (z) => `
          <button type="button" class="zone-chip ${z.id === state.selectedZone ? "is-active" : ""}" data-zone="${z.id}">
            <img src="${z.img}" alt="${z.name}" loading="lazy" />
            <div>
              <strong>${z.name}</strong>
              <small>${z.capacity}</small>
            </div>
          </button>`
        )
        .join("");

      zonesWrap.querySelectorAll(".zone-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedZone = btn.dataset.zone;
          syncBookingZoneUI();
        });
      });
    }

    let lastZoneId = state.selectedZone;
    function bumpTicket(zoneChanged = false) {
      if (ticketEl) {
        ticketEl.classList.remove("is-bumping");
        void ticketEl.offsetWidth;
        ticketEl.classList.add("is-bumping");
        clearTimeout(ticketEl._bumpTimer);
        ticketEl._bumpTimer = setTimeout(() => ticketEl.classList.remove("is-bumping"), 380);
      }
      if (zoneChanged && zoneBadge) {
        zoneBadge.classList.remove("is-bumping");
        void zoneBadge.offsetWidth;
        zoneBadge.classList.add("is-bumping");
        clearTimeout(zoneBadge._bumpTimer);
        zoneBadge._bumpTimer = setTimeout(() => zoneBadge.classList.remove("is-bumping"), 380);
      }
      if (zoneChanged && bookingPhoto) {
        bookingPhoto.classList.add("is-swapping");
        clearTimeout(bookingPhoto._swapTimer);
        bookingPhoto._swapTimer = setTimeout(() => bookingPhoto.classList.remove("is-swapping"), 260);
      }
    }

    function syncTicketDetails() {
      const zone = zonesById[state.selectedZone];
      const zoneChanged = lastZoneId !== state.selectedZone;
      lastZoneId = state.selectedZone;
      document.getElementById("bt-date").textContent = days[state.selectedDayIndex]?.label || "Today";
      document.getElementById("bt-time").textContent = state.selectedTime;
      document.getElementById("bt-zone").textContent = zone.name;
      document.getElementById("bt-guests").textContent = `${state.guests} ${state.guests === 1 ? "Guest" : "Guests"}`;
      if (zoneBadge) zoneBadge.textContent = zone.name.toUpperCase();
      guestCountEl.textContent = String(state.guests);
      bookingPhoto.style.backgroundImage = `url('${zone.img}')`;
      bumpTicket(zoneChanged);
    }

    syncBookingZoneUI = function () {
      renderZones();
      syncTicketDetails();
      sync3DModalSelection();
    };

    syncPreorderTicket = function () {
      const entries = Object.entries(state.order);
      const preEl = document.getElementById("bt-preorder");
      const textEl = document.getElementById("bt-preorder-text");
      if (!preEl || !textEl) return;
      if (entries.length === 0) {
        preEl.hidden = true;
        return;
      }
      const totalQty = entries.reduce((sum, [, q]) => sum + q, 0);
      const totalAmt = entries.reduce((sum, [id, q]) => sum + (tableItemsById[id]?.price || 0) * q, 0);
      preEl.hidden = false;
      textEl.textContent = `Pre-order · ₹${totalAmt.toLocaleString("en-IN")} · ${totalQty} ${totalQty === 1 ? "item" : "items"}`;
    };

    document.getElementById("guest-minus").addEventListener("click", () => {
      state.guests = clamp(state.guests - 1, 1, 20);
      syncTicketDetails();
    });
    document.getElementById("guest-plus").addEventListener("click", () => {
      state.guests = clamp(state.guests + 1, 1, 20);
      syncTicketDetails();
    });

    document.getElementById("booking-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const nameVal = document.getElementById("guest-name").value.trim();
      const phoneVal = document.getElementById("guest-phone").value.trim();
      if (nameVal.length < 2) {
        feedbackEl.classList.remove("is-success");
        feedbackEl.textContent = "Please enter your name to hold the cell.";
        return;
      }
      if (phoneVal.replace(/\D/g, "").length < 8) {
        feedbackEl.classList.remove("is-success");
        feedbackEl.textContent = "Please enter a valid contact phone number.";
        return;
      }

      const code = `#GJ-${Math.floor(1000 + Math.random() * 9000)}`;
      document.getElementById("bt-code").textContent = `${code} · ${nameVal.toUpperCase()}`;
      ticketEl.classList.add("is-confirmed");
      feedbackEl.classList.add("is-success");
      feedbackEl.textContent = `Table requested (${code}) for ${state.guests} guests in ${zonesById[state.selectedZone].name}.`;
    });

    renderDays();
    renderTimes();
    renderZones();
    syncTicketDetails();
    syncPreorderTicket();

    const s3dModal = document.getElementById("seat-3d-modal");
    const s3dStage = document.getElementById("s3d-stage");
    const s3dZones = Array.from(s3dModal.querySelectorAll(".s3d-zone"));

    function sync3DModalSelection() {
      const z = zonesById[state.selectedZone];
      s3dZones.forEach((btn) => btn.classList.toggle("is-selected", btn.dataset.zone === state.selectedZone));
      document.getElementById("s3d-preview-img").src = z.img;
      document.getElementById("s3d-zone-name").textContent = z.name;
      document.getElementById("s3d-zone-sub").textContent = z.subtitle;
      document.getElementById("s3d-zone-perk").textContent = `✦ ${z.perk}`;
    }

    function open3DModal() {
      sync3DModalSelection();
      s3dModal.classList.add("is-open");
      s3dModal.setAttribute("aria-hidden", "false");
    }

    function close3DModal() {
      s3dModal.classList.remove("is-open");
      s3dModal.setAttribute("aria-hidden", "true");
    }

    ["open-3d-wipe", "open-3d-booking", "open-3d-footer"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", open3DModal);
    });

    document.getElementById("s3d-close").addEventListener("click", close3DModal);
    s3dModal.addEventListener("click", (e) => {
      if (e.target === s3dModal) close3DModal();
    });

    s3dZones.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedZone = btn.dataset.zone;
        sync3DModalSelection();
      });
    });

    s3dModal.querySelectorAll("[data-tilt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s3dModal.querySelectorAll("[data-tilt]").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        s3dStage.classList.toggle("is-top", btn.dataset.tilt === "top");
      });
    });

    document.getElementById("s3d-confirm-btn").addEventListener("click", () => {
      syncBookingZoneUI();
      close3DModal();
      document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close3DModal();
    });
  }

  /* =========================================================================
     12. WHOLE-SITE SCROLL REVEAL CHOREOGRAPHY
     ========================================================================= */
  function initScrollAnimations() {
    const targets = [];

    function tagGroup(nodeList, variant = "up", baseDelay = 0, stepDelay = 65) {
      if (!nodeList) return;
      const arr = Array.isArray(nodeList) ? nodeList : Array.from(nodeList);
      arr.forEach((el, idx) => {
        if (!el || el.dataset.reveal) return;
        el.dataset.reveal = variant;
        const delay = baseDelay + idx * stepDelay;
        if (delay > 0) el.style.setProperty("--rev-delay", `${delay}ms`);
        targets.push(el);
      });
    }

    function tagOne(selector, variant = "up", delay = 0) {
      const el = typeof selector === "string" ? document.querySelector(selector) : selector;
      if (el) tagGroup([el], variant, delay, 0);
    }

    // 02. Set Your Own Table (sticky cols untouched — animate inner visual cards)
    tagOne("#custom-table-stage", "turntable", 0);
    tagGroup(
      document.querySelectorAll(
        "#set-table .table-picker-col > .table-menu-eyebrow, #set-table .table-picker-col > .section-heading-crimson, #set-table .table-tabs, #set-table .table-dish-list"
      ),
      "up",
      40,
      55
    );
    tagOne("#set-table .paper-ticket", "ticket", 90);

    // 03. Kitchen + Combos
    tagGroup(document.querySelectorAll("#kitchen .kitchen-copy > *"), "up", 0, 70);
    tagGroup(document.querySelectorAll("#combos-grid .combo-card"), "card", 0, 75);

    // 04. Dining At The Grand Jail (strips keep native accordion transition without reveal washout)
    tagGroup(
      document.querySelectorAll("#dining .eyebrow-center, #dining .section-heading-crimson, #dining .section-sub-center"),
      "up",
      0,
      55
    );

    // 05. Menu Book Header & Controls
    tagGroup(document.querySelectorAll("#menu-book .menubook-header > *, #menu-book .menubook-controls"), "up", 0, 65);

    // 06. Book A Table Dark Card
    tagOne("#booking-card", "scale", 0);
    tagGroup(document.querySelectorAll("#booking-zone-badge, #live-booking-ticket"), "up", 90, 80);
    tagGroup(
      document.querySelectorAll("#booking .booking-head, #booking-form .form-group, #booking .booking-submit-row"),
      "up",
      60,
      45
    );

    // 07. Mocktail Reel Header & Progress Pill
    tagGroup(document.querySelectorAll("#mocktail-reel .reel-header > *, #reel-progress-pill"), "up", 0, 65);

    // 08. Offers Wrapper (curtain wipe + kinetic copy run inside)
    tagOne("#offers .offers-outer", "scale", 0);

    // 09. Mood Nights
    tagOne("#mood-nights .mood-panel", "scale", 0);
    tagGroup(document.querySelectorAll("#mood-nights .mood-header > *"), "up", 60, 70);

    // 10. Fire & Steam Stage (leave .wipe-center-copy untouched so translate(-50%,-50%) holds)
    tagOne("#wipe-stage", "scale", 0);
    tagGroup(
      document.querySelectorAll("#wipe-stage .wipe-center-copy > *, #wipe-stage .seat-3d-float-card"),
      "up",
      90,
      70
    );

    // Footer
    tagOne(".site-footer-card", "scale", 0);
    tagGroup(
      document.querySelectorAll(".site-footer-card .footer-top-row, .site-footer-card .footer-grid > div, .site-footer-card .footer-bottom"),
      "up",
      45,
      55
    );

    function revealEl(el) {
      if (!el.classList.contains("is-revealed")) {
        el.classList.add("is-revealed");
      }
    }

    function sweepVisible() {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const nearBottom = window.scrollY + vh >= document.documentElement.scrollHeight - 48;
      const limitY = nearBottom ? vh + 400 : vh * 0.97;
      for (const el of targets) {
        if (el.classList.contains("is-revealed")) continue;
        const r = el.getBoundingClientRect();
        if ((r.width === 0 && r.height === 0) || r.top <= limitY) {
          revealEl(el);
        }
      }
    }

    if ("IntersectionObserver" in window) {
      const revObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              revealEl(entry.target);
              revObs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.04, rootMargin: "0px 0px -3% 0px" }
      );
      targets.forEach((el) => revObs.observe(el));
    } else {
      targets.forEach(revealEl);
    }

    let sweepRaf = 0;
    const scheduleSweep = () => {
      if (sweepRaf) return;
      sweepRaf = requestAnimationFrame(() => {
        sweepRaf = 0;
        sweepVisible();
      });
    };

    window.addEventListener("scroll", scheduleSweep, { passive: true });
    window.addEventListener("resize", scheduleSweep, { passive: true });
    requestAnimationFrame(sweepVisible);
  }

  initChromeAndHours();
  const runHeroIntro = initHeroTable();
  initPreloader(runHeroIntro);
  initSetYourOwnTable();
  syncScrollFlyPlate = initHeroToTableScrollFlight();
  syncScrollFlyPlate();
  initKitchenAndVideos();
  initDiningStrips();
  initMenuBook();
  initBookingAnd3DSeat();
  initMocktailReel();
  initOffersSlider();
  initMoodMarquee();
  initFireAndSteam();
  initScrollAnimations();
})();
