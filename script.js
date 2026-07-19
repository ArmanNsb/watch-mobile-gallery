/*
  ساختار فایل‌ها:
  /1/1a.png
  /1/1b.png
  /1/1c.png
  /1/1d.png
  /2/2a.png
  ...
*/

const TOTAL_OPTIONS = 6;
const SLIDES_PER_OPTION = ["a", "b", "c", "d"];

const app = document.getElementById("app");

const arrowSvg = (direction) => {
  const points = direction === "left"
    ? "11.5 3.5 5 10 11.5 16.5"
    : "5.5 3.5 12 10 5.5 16.5";

  return `
    <svg viewBox="0 0 17 20" aria-hidden="true">
      <polyline points="${points}"></polyline>
    </svg>
  `;
};

function loadImage(img) {
  if (!img || img.dataset.loaded === "true") return;

  const src = img.dataset.src;
  if (!src) return;

  img.dataset.loaded = "true";
  img.src = src;
}

function warmUpSlider(slider) {
  slider.querySelectorAll("img[data-src]").forEach(loadImage);
}

function makeOption(optionIndex) {
  const section = document.createElement("section");
  section.className = "option-section";
  section.setAttribute("aria-label", `Option ${optionIndex}`);

  const divider = document.createElement("div");
  divider.className = "option-divider";
  divider.innerHTML = `<span>Option ${optionIndex}</span>`;

  const slider = document.createElement("div");
  slider.className = "watch-slider";
  slider.tabIndex = 0;
  slider.setAttribute("role", "region");
  slider.setAttribute("aria-roledescription", "carousel");
  slider.setAttribute("aria-label", `Option ${optionIndex} image gallery`);

  const track = document.createElement("div");
  track.className = "slider-track";

  SLIDES_PER_OPTION.forEach((letter, slideIndex) => {
    const slide = document.createElement("div");
    slide.className = "slide";
    slide.setAttribute("role", "group");
    slide.setAttribute(
      "aria-label",
      `${slideIndex + 1} of ${SLIDES_PER_OPTION.length}`
    );

    const img = document.createElement("img");
    const imagePath = `${optionIndex}/${optionIndex}${letter}.png`;

    img.dataset.src = imagePath;
    img.alt = `Option ${optionIndex}, image ${slideIndex + 1}`;
    img.draggable = false;
    img.decoding = "async";

    // اولین عکس فوراً لود می‌شود؛ بقیه قبل از رسیدن کاربر به سکشن preload می‌شوند.
    if (slideIndex === 0) {
      loadImage(img);
      if (optionIndex === 1) img.fetchPriority = "high";
    }

    img.addEventListener("load", () => {
      slide.classList.add("is-loaded");
    });

    img.addEventListener("error", () => {
      slide.classList.add("has-error");
    });

    const errorBox = document.createElement("div");
    errorBox.className = "image-error";
    errorBox.innerHTML = `
      <div>
        Image not found<br>
        <strong>${imagePath}</strong>
      </div>
    `;

    slide.append(img, errorBox);
    track.appendChild(slide);
  });

  const number = document.createElement("div");
  number.className = "option-number";
  number.textContent = String(optionIndex).padStart(2, "0");

  const prev = document.createElement("button");
  prev.className = "slider-arrow prev";
  prev.type = "button";
  prev.setAttribute("aria-label", "Previous image");
  prev.innerHTML = arrowSvg("left");

  const next = document.createElement("button");
  next.className = "slider-arrow next";
  next.type = "button";
  next.setAttribute("aria-label", "Next image");
  next.innerHTML = arrowSvg("right");

  const ui = document.createElement("div");
  ui.className = "slider-ui";

  const hint = document.createElement("div");
  hint.className = "swipe-hint";
  hint.textContent = "SWIPE";

  const dots = document.createElement("div");
  dots.className = "slider-dots";
  dots.setAttribute("aria-hidden", "true");

  SLIDES_PER_OPTION.forEach((_, dotIndex) => {
    const dot = document.createElement("span");
    dot.className = "slider-dot";
    if (dotIndex === 0) dot.classList.add("is-active");
    dots.appendChild(dot);
  });

  ui.append(hint, dots);
  slider.append(track, number, prev, next, ui);
  section.append(divider, slider);

  initSlider(slider);

  return section;
}

function initSlider(slider) {
  const track = slider.querySelector(".slider-track");
  const prevButton = slider.querySelector(".prev");
  const nextButton = slider.querySelector(".next");
  const images = [...slider.querySelectorAll(".slide img")];
  const dots = [...slider.querySelectorAll(".slider-dot")];

  let currentIndex = 0;
  let startX = 0;
  let startY = 0;
  let latestX = 0;
  let latestY = 0;
  let startTime = 0;
  let isDragging = false;
  let isHorizontalGesture = null;
  let rafId = 0;
  let activePointerId = null;

  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

  function markInteracted() {
    slider.classList.add("has-interacted");
  }

  function ensureNearbyImages(index) {
    loadImage(images[index]);
    loadImage(images[index - 1]);
    loadImage(images[index + 1]);
  }

  function setTrackPosition(offsetPx, animate = true) {
    track.classList.toggle("no-transition", !animate);
    track.style.transform = `translate3d(${offsetPx}px, 0, 0)`;
  }

  function updateControls() {
    prevButton.disabled = currentIndex === 0;
    nextButton.disabled = currentIndex === SLIDES_PER_OPTION.length - 1;

    dots.forEach((dot, index) => {
      dot.classList.toggle("is-active", index === currentIndex);
    });
  }

  function settle(animate = true) {
    const width = slider.clientWidth || 1;
    setTrackPosition(-currentIndex * width, animate);
    updateControls();
    ensureNearbyImages(currentIndex);
  }

  function goTo(index) {
    const nextIndex = clamp(index, 0, SLIDES_PER_OPTION.length - 1);

    // عکس مقصد را همان لحظه برای نمایش بدون مکث آماده می‌کنیم.
    ensureNearbyImages(nextIndex);
    currentIndex = nextIndex;
    settle(true);
    markInteracted();
  }

  function renderDrag() {
    rafId = 0;
    if (!isDragging || isHorizontalGesture !== true) return;

    const width = slider.clientWidth || 1;
    let deltaX = latestX - startX;

    // در ابتدا و انتهای اسلایدر کمی مقاومت ایجاد می‌شود.
    const atFirst = currentIndex === 0 && deltaX > 0;
    const atLast = currentIndex === SLIDES_PER_OPTION.length - 1 && deltaX < 0;
    if (atFirst || atLast) deltaX *= 0.28;

    setTrackPosition((-currentIndex * width) + deltaX, false);
  }

  function scheduleDragRender() {
    if (rafId) return;
    rafId = requestAnimationFrame(renderDrag);
  }

  function cancelDrag() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    isDragging = false;
    isHorizontalGesture = null;
    activePointerId = null;
    slider.classList.remove("is-dragging");
  }

  function finishDrag(event) {
    if (!isDragging || event.pointerId !== activePointerId) return;

    const deltaX = latestX - startX;
    const elapsed = Math.max(performance.now() - startTime, 1);
    const velocity = deltaX / elapsed;
    const width = slider.clientWidth || 1;

    const passedDistance = Math.abs(deltaX) > Math.min(62, width * 0.14);
    const passedVelocity = Math.abs(velocity) > 0.42;

    if (isHorizontalGesture === true && (passedDistance || passedVelocity)) {
      if (deltaX < 0) currentIndex += 1;
      if (deltaX > 0) currentIndex -= 1;
      currentIndex = clamp(currentIndex, 0, SLIDES_PER_OPTION.length - 1);
      markInteracted();
    }

    try {
      if (slider.hasPointerCapture?.(event.pointerId)) {
        slider.releasePointerCapture(event.pointerId);
      }
    } catch (_) {
      // Safari ممکن است capture را زودتر آزاد کرده باشد.
    }

    cancelDrag();
    settle(true);
  }

  // جلوی شروع gesture اسلایدر هنگام لمس فلش‌ها گرفته می‌شود.
  [prevButton, nextButton].forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
    });
  });

  prevButton.addEventListener("click", (event) => {
    event.preventDefault();
    goTo(currentIndex - 1);
  });

  nextButton.addEventListener("click", (event) => {
    event.preventDefault();
    goTo(currentIndex + 1);
  });

  slider.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    isDragging = true;
    isHorizontalGesture = null;
    activePointerId = event.pointerId;
    startX = latestX = event.clientX;
    startY = latestY = event.clientY;
    startTime = performance.now();

    slider.classList.add("is-dragging");
    track.classList.add("no-transition");

    try {
      slider.setPointerCapture?.(event.pointerId);
    } catch (_) {
      // در بعضی نسخه‌های Safari capture ممکن است در این لحظه در دسترس نباشد.
    }
  });

  slider.addEventListener("pointermove", (event) => {
    if (!isDragging || event.pointerId !== activePointerId) return;

    latestX = event.clientX;
    latestY = event.clientY;

    const deltaX = latestX - startX;
    const deltaY = latestY - startY;

    if (isHorizontalGesture === null && (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5)) {
      isHorizontalGesture = Math.abs(deltaX) > Math.abs(deltaY) * 1.1;

      // اگر کاربر قصد اسکرول عمودی دارد، اسلایدر مزاحم نمی‌شود.
      if (!isHorizontalGesture) {
        cancelDrag();
        settle(false);
        return;
      }
    }

    if (isHorizontalGesture === true) {
      event.preventDefault();
      scheduleDragRender();
    }
  }, { passive: false });

  slider.addEventListener("pointerup", finishDrag);
  slider.addEventListener("pointercancel", (event) => {
    if (!isDragging || event.pointerId !== activePointerId) return;
    cancelDrag();
    settle(true);
  });

  slider.addEventListener("lostpointercapture", () => {
    if (!isDragging) return;
    cancelDrag();
    settle(true);
  });

  slider.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(currentIndex - 1);
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(currentIndex + 1);
    }
  });

  // در تغییر جهت صفحه یا تغییر اندازه، اسلاید دقیقاً سر جای خودش می‌ماند.
  const resizeObserver = new ResizeObserver(() => settle(false));
  resizeObserver.observe(slider);

  settle(false);
}

for (let option = 1; option <= TOTAL_OPTIONS; option += 1) {
  app.appendChild(makeOption(option));
}

// تصاویر هر Option کمی پیش از رسیدن به viewport لود می‌شوند تا Swipe و فلش بدون مکث باشند.
const preloadObserver = new IntersectionObserver(
  (entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      warmUpSlider(entry.target);
      observer.unobserve(entry.target);
    });
  },
  {
    root: null,
    rootMargin: "900px 0px",
    threshold: 0.01,
  }
);

document.querySelectorAll(".watch-slider").forEach((slider) => {
  preloadObserver.observe(slider);
});
