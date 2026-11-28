(() => {
  const PASSWORD = "KLHSHM";

  const IMG_V = "v4"; // cache-bust when swapping photos

  // Images live next to index.html on GitHub (repo root), not in /assets
  function asset(file) {
    return new URL(`${file}?${IMG_V}`, document.baseURI).href;
  }

  // Baklava sits right before Mystery for the near-miss
  const PRIZES = [
    { label: "Nothing", color: "#e04545", text: "#ffffff", img: asset("user-nothing.jpg") },
    { label: "Movie", color: "#141414", text: "#ffffff", img: asset("user-movie.jpg") },
    { label: "Dinner out", color: "#e8913a", text: "#ffffff", img: asset("user-dinner.jpg") },
    { label: "Baklava", color: "#c47a4a", text: "#ffffff", img: asset("user-baklava.jpg") },
    { label: "Mystery", color: "#c9a046", text: "#2a1520", win: true },
    { label: "Ski goggles", color: "#5b7c99", text: "#ffffff", img: asset("user-goggles.jpg") },
    { label: "Lakeside bakery", color: "#2a9c9c", text: "#ffffff", img: asset("user-lakeside.jpg") },
  ];

  const LOOPS = 28;
  const winIndex = PRIZES.findIndex((p) => p.win);
  const safeStartIndex = PRIZES.findIndex((p) => p.label === "Dinner out");

  const gate = document.getElementById("gate");
  const gateForm = document.getElementById("gate-form");
  const codeBoxes = Array.from(document.querySelectorAll(".code-box"));
  const codeBoxesWrap = document.querySelector(".code-boxes");
  const gateError = document.getElementById("gate-error");
  const prankWrong = document.getElementById("prank-wrong");
  const prankJoke = document.getElementById("prank-joke");
  const readyBtn = document.getElementById("ready-btn");
  const unlockFlash = document.getElementById("unlock-flash");
  const main = document.getElementById("main");
  const reel = document.getElementById("reel");
  const reelWindow = document.getElementById("reel-window");
  const reelTrack = document.getElementById("reel-track");
  const reelMarker = document.getElementById("reel-marker");
  const spinBtn = document.getElementById("spin-btn");
  const spinStatus = document.getElementById("spin-status");
  const mysteryTease = document.getElementById("mystery-tease");
  const reveal = document.getElementById("reveal");
  const revealText = document.getElementById("reveal-text");
  const revealWin = document.getElementById("reveal-win");
  const giftStory = document.getElementById("gift-story");
  const storyStartBtn = document.getElementById("story-start-btn");
  const storyNextBtn = document.getElementById("story-next-btn");
  const storyBackBtn = document.getElementById("story-back-btn");
  const storyCount = document.getElementById("story-count");
  const storyBeats = Array.from(document.querySelectorAll(".story-beat"));
  const scratchHint = document.getElementById("scratch-hint");
  const scratchEl = document.getElementById("scratch");
  const scratchCanvas = document.getElementById("scratch-canvas");
  const kissPrizeText = document.getElementById("kiss-prize-text");
  const kissAfter = document.getElementById("kiss-after");
  const kissCute = document.getElementById("kiss-cute");
  const kissedBtn = document.getElementById("kissed-btn");
  const kissJoke = document.getElementById("kiss-joke");
  const kissJokeBtn = document.getElementById("kiss-joke-btn");
  const confettiCanvas = document.getElementById("confetti");
  const fxLayer = document.getElementById("fx-layer");
  const winPhoto = document.getElementById("win-photo");

  let spinning = false;
  let offsetX = 0;
  let cardStep = 0;
  let audioCtx = null;
  let lastTickIndex = -1;
  let scratchDone = false;
  let scratchPhase = "kiss"; // "kiss" | "real"
  let storyIndex = 0;
  const cards = [];

  if (winPhoto) {
    winPhoto.addEventListener("error", () => {
      winPhoto.style.background = "linear-gradient(145deg, #f5e2a3, #c9a046 40%, #8a6b1f)";
    });
  }

  /* —— Code boxes —— */
  function getCode() {
    return codeBoxes.map((box) => box.value).join("").toUpperCase();
  }

  function setCodeBoxesDisabled(disabled) {
    codeBoxes.forEach((box) => {
      box.disabled = disabled;
    });
  }

  function clearCodeBoxes() {
    codeBoxes.forEach((box) => {
      box.value = "";
    });
    codeBoxes[0]?.focus();
  }

  function fillCodeBoxes(chars) {
    const letters = chars.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, codeBoxes.length);
    codeBoxes.forEach((box, i) => {
      box.value = letters[i] || "";
    });
    const nextEmpty = codeBoxes.findIndex((box) => !box.value);
    const focusIndex = nextEmpty === -1 ? codeBoxes.length - 1 : nextEmpty;
    codeBoxes[focusIndex]?.focus();
  }

  codeBoxes.forEach((box, index) => {
    box.addEventListener("input", (e) => {
      const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (raw.length > 1) {
        fillCodeBoxes(
          codeBoxes.map((b, i) => (i < index ? b.value : "")).join("") + raw
        );
        return;
      }
      e.target.value = raw.slice(-1);
      if (e.target.value && index < codeBoxes.length - 1) {
        codeBoxes[index + 1].focus();
      }
    });

    box.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !box.value && index > 0) {
        e.preventDefault();
        codeBoxes[index - 1].value = "";
        codeBoxes[index - 1].focus();
      }
      if (e.key === "ArrowLeft" && index > 0) {
        e.preventDefault();
        codeBoxes[index - 1].focus();
      }
      if (e.key === "ArrowRight" && index < codeBoxes.length - 1) {
        e.preventDefault();
        codeBoxes[index + 1].focus();
      }
    });

    box.addEventListener("focus", () => box.select());

    box.addEventListener("paste", (e) => {
      e.preventDefault();
      fillCodeBoxes((e.clipboardData || window.clipboardData).getData("text") || "");
    });
  });

  function haptic(pattern = 12) {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
      }
    } catch (_) {
      /* ignore */
    }
  }

  /* —— Audio (lower pitched) —— */
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function tone({ freq = 440, dur = 0.15, type = "sine", gain = 0.2, delay = 0, slideTo = null }) {
    try {
      const ac = ensureAudio();
      if (ac.state === "suspended") ac.resume();
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1800;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo != null) {
        osc.frequency.linearRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (_) {
      /* ignore */
    }
  }

  function noiseBurst({ dur = 0.12, gain = 0.1, delay = 0 }) {
    try {
      const ac = ensureAudio();
      if (ac.state === "suspended") ac.resume();
      const t0 = ac.currentTime + delay;
      const frames = Math.floor(ac.sampleRate * dur);
      const buffer = ac.createBuffer(1, frames, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      const g = ac.createGain();
      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1200;
      src.buffer = buffer;
      g.gain.setValueAtTime(gain, t0);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      src.start(t0);
    } catch (_) {
      /* ignore */
    }
  }

  function playUnlockFanfare() {
    haptic([20, 40, 20, 40, 35]);
    tone({ freq: 196, dur: 0.25, type: "triangle", gain: 0.22 });
    tone({ freq: 247, dur: 0.3, type: "triangle", gain: 0.24, delay: 0.12 });
    tone({ freq: 311, dur: 0.5, type: "sine", gain: 0.26, delay: 0.28 });
    tone({ freq: 392, dur: 0.75, type: "sine", gain: 0.22, delay: 0.48 });
    noiseBurst({ dur: 0.22, gain: 0.08, delay: 0.05 });
  }

  function playWrong() {
    haptic([40, 30, 40]);
    tone({ freq: 120, dur: 0.32, type: "sawtooth", gain: 0.18, slideTo: 75 });
  }

  function playTick(fast = false) {
    const base = fast ? 180 : 220;
    tone({
      freq: base + Math.random() * 30,
      dur: fast ? 0.035 : 0.055,
      type: "square",
      gain: fast ? 0.12 : 0.2,
    });
    // Soft click layer under the tick
    noiseBurst({ dur: fast ? 0.025 : 0.04, gain: fast ? 0.05 : 0.08 });
  }

  // Continuous carousel rumble while spinning
  let rumbleNodes = null;
  function startCarouselRumble() {
    stopCarouselRumble();
    try {
      const ac = ensureAudio();
      if (ac.state === "suspended") ac.resume();
      const osc = ac.createOscillator();
      const lfo = ac.createOscillator();
      const lfoGain = ac.createGain();
      const g = ac.createGain();
      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      osc.type = "sawtooth";
      osc.frequency.value = 55;
      lfo.type = "sine";
      lfo.frequency.value = 18;
      lfoGain.gain.value = 12;
      g.gain.value = 0.0001;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      osc.start();
      lfo.start();
      g.gain.linearRampToValueAtTime(0.07, ac.currentTime + 0.08);
      rumbleNodes = { osc, lfo, g, ac };
    } catch (_) {
      rumbleNodes = null;
    }
  }

  function updateCarouselRumble(t) {
    if (!rumbleNodes) return;
    try {
      const { osc, lfo, g, ac } = rumbleNodes;
      // Fast early → slow crawl
      const speed = 1 - t;
      osc.frequency.setTargetAtTime(45 + speed * 55, ac.currentTime, 0.05);
      lfo.frequency.setTargetAtTime(6 + speed * 22, ac.currentTime, 0.05);
      g.gain.setTargetAtTime(0.025 + speed * 0.055, ac.currentTime, 0.08);
    } catch (_) {
      /* ignore */
    }
  }

  function stopCarouselRumble() {
    if (!rumbleNodes) return;
    try {
      const { osc, lfo, g, ac } = rumbleNodes;
      g.gain.cancelScheduledValues(ac.currentTime);
      g.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.2);
      window.setTimeout(() => {
        try {
          osc.stop();
          lfo.stop();
        } catch (_) {
          /* ignore */
        }
      }, 250);
    } catch (_) {
      /* ignore */
    }
    rumbleNodes = null;
  }

  function playLand() {
    haptic([25, 40, 45]);
    tone({ freq: 165, dur: 0.28, type: "triangle", gain: 0.24 });
    tone({ freq: 220, dur: 0.35, type: "sine", gain: 0.2, delay: 0.1 });
    noiseBurst({ dur: 0.14, gain: 0.1 });
  }

  function playMysteryTease() {
    tone({ freq: 185, dur: 0.6, type: "sine", gain: 0.2, slideTo: 247 });
    tone({ freq: 247, dur: 0.75, type: "triangle", gain: 0.18, delay: 0.35, slideTo: 311 });
  }

  function playWinFanfare() {
    haptic([30, 50, 30, 50, 30, 50, 80]);
    const notes = [262, 330, 392, 523];
    notes.forEach((f, i) => {
      tone({ freq: f, dur: 0.5, type: "triangle", gain: 0.22, delay: i * 0.16 });
      tone({ freq: f / 2, dur: 0.55, type: "sine", gain: 0.12, delay: i * 0.16 });
    });
    tone({ freq: 659, dur: 1.15, type: "sine", gain: 0.2, delay: 0.7 });
    noiseBurst({ dur: 0.4, gain: 0.12, delay: 0.65 });
  }

  function playWhoosh() {
    tone({ freq: 280, dur: 0.6, type: "sine", gain: 0.12, slideTo: 110 });
    noiseBurst({ dur: 0.4, gain: 0.08 });
  }

  function playScratch() {
    noiseBurst({ dur: 0.06, gain: 0.07 });
  }

  /* —— FX —— */
  function spawnPetals(container, count = 18) {
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      p.className = "petal";
      p.style.left = `${Math.random() * 100}%`;
      p.style.animationDuration = `${7 + Math.random() * 9}s`;
      p.style.animationDelay = `${Math.random() * 8}s`;
      p.style.width = `${8 + Math.random() * 10}px`;
      p.style.height = `${12 + Math.random() * 12}px`;
      p.style.opacity = `${0.35 + Math.random() * 0.45}`;
      p.style.background = Math.random() > 0.5
        ? "rgba(212, 165, 174, 0.6)"
        : "rgba(201, 164, 106, 0.45)";
      container.appendChild(p);
    }
  }

  function burstAt(x, y, n = 28) {
    for (let i = 0; i < n; i++) {
      const el = document.createElement("span");
      el.className = "fx-burst";
      const angle = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      const dist = 60 + Math.random() * 160;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
      el.style.setProperty("--ty", `${Math.sin(angle) * dist}px`);
      el.style.background = ["#c9a46a", "#e8b4bc", "#5c2433", "#fff8f6", "#8b3a4a", "#e04545"][i % 6];
      el.style.width = `${6 + Math.random() * 10}px`;
      el.style.height = el.style.width;
      fxLayer.appendChild(el);
      window.setTimeout(() => el.remove(), 1200);
    }
  }

  /* —— Carousel —— */
  function shade(hex, amt) {
    const num = parseInt(hex.replace("#", ""), 16);
    let r = (num >> 16) + amt;
    let g = ((num >> 8) & 0xff) + amt;
    let b = (num & 0xff) + amt;
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
  }

  function buildTrack() {
    reelTrack.innerHTML = "";
    cards.length = 0;

    for (let loop = 0; loop < LOOPS; loop++) {
      PRIZES.forEach((prize, prizeIndex) => {
        const card = document.createElement("div");
        card.className = `reel__card${prize.win ? " reel__card--mystery" : ""}`;
        card.style.background = prize.win
          ? undefined
          : `linear-gradient(180deg, ${prize.color} 0%, ${shade(prize.color, -18)} 100%)`;
        card.style.color = prize.text;
        card.dataset.prizeIndex = String(prizeIndex);
        card.dataset.win = prize.win ? "1" : "0";
        card.dataset.label = prize.label;

        if (prize.win) {
          card.innerHTML = `<span class="reel__q">?</span><span class="reel__card-label">Mystery</span>`;
        } else {
          card.innerHTML = `
            <div class="reel__photo">
              <img src="${prize.img}" alt="${prize.label}" draggable="false" loading="eager" onerror="this.style.opacity='0.25';this.alt='missing: ${prize.label}'" />
            </div>
            <span class="reel__card-label">${prize.label}</span>
          `;
        }

        reelTrack.appendChild(card);
        cards.push(card);
      });
    }
  }

  function measureStep() {
    if (!cards[0]) return 0;
    const style = getComputedStyle(cards[0]);
    return cards[0].offsetWidth + parseFloat(style.marginLeft) + parseFloat(style.marginRight);
  }

  function applyOffset(x) {
    offsetX = x;
    reelTrack.style.transform = `translate3d(${x}px, 0, 0)`;
  }

  function centerOffsetForIndex(index) {
    const windowCenter = reelWindow.clientWidth / 2;
    const cardCenter = cards[index].offsetLeft + cards[index].offsetWidth / 2;
    return windowCenter - cardCenter;
  }

  function indexAtCenter(x = offsetX) {
    const windowCenter = reelWindow.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    cards.forEach((card, i) => {
      const center = x + card.offsetLeft + card.offsetWidth / 2;
      const dist = Math.abs(center - windowCenter);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    return best;
  }

  function setupReel() {
    buildTrack();
    // Wait for layout (and images) so offsets aren't zero / broken
    const place = () => {
      if (!cards[0] || cards[0].offsetWidth < 8) {
        requestAnimationFrame(place);
        return;
      }
      cardStep = measureStep();
      const startLoop = Math.floor(LOOPS / 3);
      const startIndex = startLoop * PRIZES.length + safeStartIndex;
      applyOffset(centerOffsetForIndex(startIndex));
      lastTickIndex = startIndex;
    };
    requestAnimationFrame(() => requestAnimationFrame(place));
  }

  function targetWinIndex() {
    return (LOOPS - 3) * PRIZES.length + winIndex;
  }

  function easeOutExpoSmooth(t) {
    if (t >= 1) return 1;
    const expo = 1 - Math.pow(2, -11 * t);
    const soft = 1 - Math.pow(1 - t, 5);
    return expo * 0.72 + soft * 0.28;
  }

  function setStatus(text, on = true) {
    spinStatus.textContent = text;
    spinStatus.classList.toggle("is-on", on && !!text);
  }

  function spin() {
    if (spinning || !cards.length) return;
    ensureAudio();
    if (audioCtx?.state === "suspended") audioCtx.resume();
    spinning = true;
    spinBtn.disabled = true;
    spinBtn.textContent = "…";
    reel.classList.add("is-spinning");
    setStatus("Spinning…");
    playWhoosh();
    startCarouselRumble();

    cardStep = measureStep();
    const from = offsetX;
    const winCard = targetWinIndex();
    const edgeBias = cards[winCard].offsetWidth * (0.28 + Math.random() * 0.12);
    const to = centerOffsetForIndex(winCard) + (cards[winCard].offsetWidth / 2 - edgeBias);
    const duration = 16000 + Math.random() * 2500;
    const start = performance.now();
    lastTickIndex = indexAtCenter(from);
    let teasedBaklava = false;

    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const x = from + (to - from) * easeOutExpoSmooth(t);
      applyOffset(x);
      updateCarouselRumble(t);

      const idx = indexAtCenter(x);
      const prize = PRIZES[Number(cards[idx].dataset.prizeIndex)];

      if (idx !== lastTickIndex) {
        lastTickIndex = idx;
        playTick(t < 0.35);
        if (t > 0.12) {
          reelMarker.classList.remove("is-tick");
          void reelMarker.offsetWidth;
          reelMarker.classList.add("is-tick");
        }
      }

      if (t > 0.58) {
        if (prize.label === "Baklava") {
          teasedBaklava = true;
          setStatus("Baklava…?");
        } else if (teasedBaklava && !prize.win) {
          setStatus("One away…");
        } else if (prize.win) {
          setStatus(t > 0.93 ? "Oooo…" : "Wait…");
        } else if (t > 0.75) {
          setStatus("So close…");
        }
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        applyOffset(centerOffsetForIndex(winCard));
        spinning = false;
        reel.classList.remove("is-spinning");
        reelMarker.classList.add("is-land");
        stopCarouselRumble();
        playLand();
        setStatus("Oooo mystery…");
        haptic([30, 40, 30, 40, 60]);
        window.setTimeout(showMysteryTease, 900);
      }
    }

    requestAnimationFrame(frame);
  }

  spinBtn.addEventListener("click", spin);

  /* —— Prank unlock sequence —— */
  function startPrankSequence() {
    ensureAudio();
    playWrong();
    setCodeBoxesDisabled(true);
    gateForm.querySelector("button").disabled = true;
    codeBoxesWrap.classList.add("is-wrong");

    gate.classList.add("is-leaving");
    window.setTimeout(() => {
      gate.hidden = true;
      prankWrong.hidden = false;
    }, 700);

    window.setTimeout(() => {
      prankWrong.classList.add("is-leaving");
      window.setTimeout(() => {
        prankWrong.hidden = true;
        prankWrong.classList.remove("is-leaving");
        prankJoke.hidden = false;
        playWhoosh();
      }, 850);
    }, 2800);
  }

  function enterMain() {
    ensureAudio();
    if (audioCtx?.state === "suspended") audioCtx.resume();
    playUnlockFanfare();
    prankJoke.classList.add("is-leaving");

    unlockFlash.hidden = false;
    window.setTimeout(() => {
      unlockFlash.hidden = true;
    }, 1200);

    main.hidden = false;
    main.classList.add("is-entered");
    spawnPetals(document.getElementById("hero-petals"), 20);
    // Defer reel setup until main is actually painted
    window.setTimeout(() => setupReel(), 50);

    window.setTimeout(() => {
      prankJoke.hidden = true;
      prankJoke.classList.remove("is-leaving");
    }, 900);
  }

  readyBtn.addEventListener("click", () => {
    ensureAudio();
    if (audioCtx?.state === "suspended") audioCtx.resume();
    enterMain();
  });

  gateForm.addEventListener("submit", (e) => {
    e.preventDefault();
    ensureAudio();
    if (audioCtx?.state === "suspended") audioCtx.resume();
    const value = getCode();
    if (value.length < PASSWORD.length) {
      gateError.hidden = false;
      gateError.textContent = "Fill in all six letters.";
      codeBoxesWrap.classList.add("is-wrong");
      playWrong();
      window.setTimeout(() => codeBoxesWrap.classList.remove("is-wrong"), 600);
      codeBoxes[value.length]?.focus();
      return;
    }
    if (value === PASSWORD) {
      gateError.hidden = true;
      startPrankSequence();
    } else {
      gateError.hidden = false;
      gateError.textContent = "Not quite — try again.";
      codeBoxesWrap.classList.remove("is-correct");
      codeBoxesWrap.classList.add("is-wrong");
      playWrong();
      window.setTimeout(() => {
        codeBoxesWrap.classList.remove("is-wrong");
        clearCodeBoxes();
      }, 550);
    }
  });

  /* —— Mystery tease → kiss scratch → joke → real scratch —— */
  function showMysteryTease() {
    setStatus("");
    mysteryTease.hidden = false;
    playMysteryTease();
    window.setTimeout(() => {
      mysteryTease.hidden = true;
      openScratchReveal("kiss");
    }, 2400);
  }

  function enableRevealScroll() {
    document.body.classList.remove("is-locked");
    reveal.classList.add("is-scrollable");
    reveal.classList.remove("is-kiss-claim");
  }

  function lockRevealScroll() {
    document.body.classList.add("is-locked");
    reveal.classList.remove("is-scrollable");
    reveal.classList.remove("is-kiss-claim");
    reveal.scrollTop = 0;
  }

  function showCenteredKissClaim() {
    document.body.classList.add("is-locked");
    reveal.classList.remove("is-scrollable");
    reveal.classList.add("is-kiss-claim");
    reveal.scrollTop = 0;
  }

  function prepareScratchUnderlay(phase) {
    scratchPhase = phase;
    scratchEl.classList.toggle("scratch--kiss", phase === "kiss");
    scratchEl.classList.toggle("scratch--real", phase === "real");
    if (kissPrizeText) kissPrizeText.hidden = phase !== "kiss";
    if (winPhoto) winPhoto.hidden = phase !== "real";
  }

  function resetGiftStory() {
    storyIndex = 0;
    if (revealWin) revealWin.classList.remove("is-done");
    if (giftStory) giftStory.hidden = true;
    if (storyNextBtn) {
      storyNextBtn.classList.remove("is-hidden");
      storyNextBtn.disabled = false;
    }
    if (storyBackBtn) {
      storyBackBtn.disabled = true;
      storyBackBtn.classList.remove("is-hidden");
    }
    storyBeats.forEach((beat, i) => {
      beat.hidden = i !== 0;
      beat.classList.toggle("is-on", i === 0);
    });
    if (storyCount) storyCount.textContent = `1 / ${storyBeats.length}`;
  }

  function showStoryBeat(index) {
    storyIndex = Math.max(0, Math.min(index, storyBeats.length - 1));
    storyBeats.forEach((beat, i) => {
      const on = i === storyIndex;
      beat.hidden = !on;
      beat.classList.toggle("is-on", on);
      if (on) {
        beat.style.animation = "none";
        void beat.offsetWidth;
        beat.style.animation = "";
      }
    });
    if (storyCount) storyCount.textContent = `${storyIndex + 1} / ${storyBeats.length}`;

    const first = storyIndex <= 0;
    const last = storyIndex >= storyBeats.length - 1;

    if (storyBackBtn) {
      storyBackBtn.disabled = first;
    }
    if (storyNextBtn) {
      // Keep next visible but dim on last page so layout stays balanced
      storyNextBtn.disabled = last;
      storyNextBtn.classList.toggle("is-hidden", last);
      const label = storyNextBtn.querySelector("span");
      if (label) {
        label.textContent = storyIndex === storyBeats.length - 2 ? "ending" : "next";
      }
    }
    reveal.scrollTop = 0;
  }

  function startGiftStory() {
    scratchEl.classList.add("is-kiss-claimed");
    scratchHint.hidden = true;
    if (revealWin) revealWin.classList.add("is-done");
    if (giftStory) giftStory.hidden = false;
    showStoryBeat(0);
    playWhoosh();
    haptic(12);
  }

  function openScratchReveal(phase) {
    scratchPhase = phase;
    prepareScratchUnderlay(phase);
    lockRevealScroll();
    reveal.hidden = false;
    revealText.hidden = true;
    resetGiftStory();
    if (kissAfter) kissAfter.hidden = true;
    if (kissCute) kissCute.hidden = true;
    scratchHint.hidden = false;
    scratchHint.textContent = "Scratch me";
    scratchHint.classList.add("is-nudge");
    scratchDone = false;
    scratchEl.hidden = false;
    scratchEl.classList.remove("is-done", "is-kiss-claimed");
    window.addEventListener("keydown", blockEscape, true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setupScratch(phase));
    });
  }

  function setupScratch(phase) {
    const ctx = scratchCanvas.getContext("2d", { willReadFrequently: true });
    const dpr = window.devicePixelRatio || 1;
    const rect = scratchEl.getBoundingClientRect();
    const w = Math.max(160, Math.floor(rect.width));
    const h = Math.max(160, Math.floor(rect.height));
    scratchCanvas.width = Math.floor(w * dpr);
    scratchCanvas.height = Math.floor(h * dpr);
    scratchCanvas.style.width = "100%";
    scratchCanvas.style.height = "100%";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";

    // Full gold foil cover
    const foil = ctx.createLinearGradient(0, 0, w, h);
    foil.addColorStop(0, "#d4b896");
    foil.addColorStop(0.35, "#f0d78c");
    foil.addColorStop(0.55, "#c9a046");
    foil.addColorStop(1, "#8a6b1f");
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, w, h);

    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75);
    vig.addColorStop(0, "rgba(255,255,255,0.12)");
    vig.addColorStop(1, "rgba(42,21,32,0.18)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(42, 21, 32, 0.55)";

    if (phase === "kiss") {
      ctx.font = `800 ${Math.floor(w * 0.38)}px Bodoni Moda, Georgia, serif`;
      ctx.fillText("♥", w / 2, h / 2 - h * 0.04);
      ctx.font = `800 ${Math.max(15, Math.floor(w * 0.085))}px Outfit, sans-serif`;
      ctx.letterSpacing = "0.2em";
      ctx.fillText("SCRATCH", w / 2, h / 2 + h * 0.28);
    } else {
      ctx.font = `800 ${Math.floor(w * 0.42)}px Bodoni Moda, Georgia, serif`;
      ctx.fillText("?", w / 2, h / 2 - h * 0.06);
      ctx.font = `800 ${Math.max(16, Math.floor(w * 0.09))}px Outfit, sans-serif`;
      ctx.letterSpacing = "0.18em";
      ctx.fillText("MYSTERY", w / 2, h / 2 + h * 0.28);
    }

    let drawing = false;
    let lastScratchSound = 0;
    let lastPt = null;
    const brush = Math.max(22, w * 0.085);
    // Real card: mostly cleared. Kiss card: text band readable is enough.
    const CLEAR_RATIO_REAL = 0.8;
    const CLEAR_RATIO_KISS_TEXT = 0.72;

    function pos(e) {
      const r = scratchCanvas.getBoundingClientRect();
      const src = e.touches ? e.touches[0] : e;
      return { x: src.clientX - r.left, y: src.clientY - r.top };
    }

    function eraseStroke(from, to) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#000";
      ctx.fillStyle = "#000";
      ctx.lineWidth = brush * 2;

      if (!from) {
        ctx.beginPath();
        ctx.arc(to.x, to.y, brush, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const dist = Math.hypot(dx, dy);
        // Fill gaps when the finger moves fast between events
        const step = Math.max(4, brush * 0.35);
        if (dist > step) {
          const n = Math.ceil(dist / step);
          for (let i = 1; i <= n; i++) {
            const t = i / n;
            const x = from.x + dx * t;
            const y = from.y + dy * t;
            ctx.beginPath();
            ctx.arc(x, y, brush, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }

    function scratchTo(p) {
      eraseStroke(lastPt, p);
      lastPt = p;

      const now = performance.now();
      if (now - lastScratchSound > 90) {
        lastScratchSound = now;
        playScratch();
        haptic(6);
      }
      checkCleared();
    }

    function sampleClearRatio(sx, sy, sw, sh) {
      const data = ctx.getImageData(sx, sy, sw, sh).data;
      let clear = 0;
      let total = 0;
      for (let i = 3; i < data.length; i += 64) {
        total++;
        if (data[i] < 128) clear++;
      }
      return total ? clear / total : 0;
    }

    function checkCleared() {
      if (scratchDone) return;
      const cw = scratchCanvas.width;
      const ch = scratchCanvas.height;

      if (phase === "kiss") {
        // Text sits in the middle of the card — if that band is readable, count as done
        const tx = Math.floor(cw * 0.12);
        const ty = Math.floor(ch * 0.28);
        const tw = Math.floor(cw * 0.76);
        const th = Math.floor(ch * 0.44);
        if (sampleClearRatio(tx, ty, tw, th) >= CLEAR_RATIO_KISS_TEXT) finishScratch();
        return;
      }

      if (sampleClearRatio(0, 0, cw, ch) >= CLEAR_RATIO_REAL) finishScratch();
    }

    function finishScratch() {
      if (scratchDone) return;
      scratchDone = true;
      scratchEl.classList.add("is-done");
      scratchHint.classList.remove("is-nudge");
      lastPt = null;
      drawing = false;

      if (scratchPhase === "kiss") {
        scratchHint.textContent = "Your prize";
        playWhoosh();
        haptic([20, 30, 20]);
        // Let her actually read the scratched card before swapping screens
        window.setTimeout(() => {
          scratchEl.classList.add("is-kiss-claimed");
          scratchHint.hidden = true;
          if (kissAfter) kissAfter.hidden = false;
          showCenteredKissClaim();
        }, 1800);
        return;
      }

      enableRevealScroll();
      scratchHint.textContent = "You got…";
      playWinFanfare();
      burstConfetti(true);
      window.setTimeout(() => burstConfetti(false), 1800);
      window.setTimeout(() => burstConfetti(false), 3600);

      window.setTimeout(() => {
        revealText.hidden = false;
        scratchHint.textContent = "You landed on";
      }, 700);
    }

    function startDraw(e) {
      e.preventDefault();
      drawing = true;
      lastPt = null;
      scratchTo(pos(e));
    }
    function moveDraw(e) {
      if (!drawing) return;
      e.preventDefault();
      scratchTo(pos(e));
    }
    function endDraw() {
      drawing = false;
      lastPt = null;
    }

    scratchCanvas.onpointerdown = startDraw;
    scratchCanvas.onpointermove = moveDraw;
    scratchCanvas.onpointerup = endDraw;
    scratchCanvas.onpointerleave = endDraw;
    scratchCanvas.onpointercancel = endDraw;
    scratchCanvas.ontouchstart = startDraw;
    scratchCanvas.ontouchmove = moveDraw;
    scratchCanvas.ontouchend = endDraw;
  }

  function showKissCuteThenJoke() {
    if (kissAfter) kissAfter.hidden = true;
    reveal.hidden = true;
    reveal.classList.remove("is-scrollable", "is-kiss-claim");
    document.body.classList.remove("is-locked");
    if (kissCute) kissCute.hidden = false;
    playWhoosh();
    haptic(18);

    window.setTimeout(() => {
      if (kissCute) kissCute.hidden = true;
      kissJoke.hidden = false;
      playWhoosh();
    }, 2200);
  }

  function startRealScratchFromJoke() {
    kissJoke.classList.add("is-leaving");
    playWhoosh();
    window.setTimeout(() => {
      kissJoke.hidden = true;
      kissJoke.classList.remove("is-leaving");
      openScratchReveal("real");
    }, 850);
  }

  kissedBtn?.addEventListener("click", () => {
    ensureAudio();
    if (audioCtx?.state === "suspended") audioCtx.resume();
    showKissCuteThenJoke();
  });

  kissJokeBtn?.addEventListener("click", () => {
    ensureAudio();
    if (audioCtx?.state === "suspended") audioCtx.resume();
    startRealScratchFromJoke();
  });

  storyStartBtn?.addEventListener("click", () => {
    ensureAudio();
    if (audioCtx?.state === "suspended") audioCtx.resume();
    startGiftStory();
  });

  storyNextBtn?.addEventListener("click", () => {
    ensureAudio();
    if (audioCtx?.state === "suspended") audioCtx.resume();
    if (storyIndex >= storyBeats.length - 1) return;
    showStoryBeat(storyIndex + 1);
    playWhoosh();
    haptic(8);
  });

  storyBackBtn?.addEventListener("click", () => {
    ensureAudio();
    if (audioCtx?.state === "suspended") audioCtx.resume();
    if (storyIndex <= 0) return;
    showStoryBeat(storyIndex - 1);
    playWhoosh();
    haptic(6);
  });

  function blockEscape(e) {
    if (e.key === "Escape" || e.key === "Backspace") {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function burstConfetti(big) {
    const c = confettiCanvas;
    const cctx = c.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    c.width = window.innerWidth * dpr;
    c.height = window.innerHeight * dpr;
    c.style.width = `${window.innerWidth}px`;
    c.style.height = `${window.innerHeight}px`;
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#e04545", "#141414", "#e8913a", "#c47a4a", "#c9a046", "#f0d78c", "#3f9e5a", "#5b7c99", "#2a9c9c", "#fff8f6"];
    const count = big ? 180 : 90;
    const pieces = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: -30 - Math.random() * window.innerHeight * 0.5,
      w: 6 + Math.random() * 10,
      h: 8 + Math.random() * 12,
      vx: -3 + Math.random() * 6,
      vy: 2.5 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vr: -0.25 + Math.random() * 0.5,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    const life = big ? 5200 : 3600;
    const start = performance.now();
    function tick(now) {
      const elapsed = now - start;
      cctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045;
        p.rot += p.vr;
        cctx.save();
        cctx.translate(p.x, p.y);
        cctx.rotate(p.rot);
        cctx.fillStyle = p.color;
        cctx.globalAlpha = Math.max(0, 1 - elapsed / life);
        cctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        cctx.restore();
      });
      if (elapsed < life) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  window.addEventListener("resize", () => {
    if (main.hidden || spinning || !cards.length) return;
    const idx = indexAtCenter();
    cardStep = measureStep();
    applyOffset(centerOffsetForIndex(idx));
  });

  const armAudio = () => {
    ensureAudio();
    document.removeEventListener("pointerdown", armAudio);
  };
  document.addEventListener("pointerdown", armAudio);

  spawnPetals(document.getElementById("gate-petals"), 16);
  codeBoxes[0]?.focus();
})();
