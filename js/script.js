// Mobile nav toggle
const navToggle = document.getElementById('nav-toggle');
const mainNav = document.getElementById('main-nav');

function closeMobileNav() {
  mainNav.classList.remove('open');
  navToggle.setAttribute('aria-expanded', 'false');
  mainNav.querySelectorAll('.nav-dropdown.open').forEach(closeDropdownNow);
}

navToggle.addEventListener('click', () => {
  const isOpen = mainNav.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', String(isOpen));
  if (!isOpen) closeMobileNav();
});
mainNav.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', closeMobileNav);
});

// Footer year
document.getElementById('year').textContent = new Date().getFullYear();

// Nav dropdowns (Services / Service Areas): the label itself is a real
// link to that section's landing page; the small chevron button reveals
// the panel of subpages. On pointer devices the panel also opens on
// hover — with a short close delay, so moving the mouse from the label
// down to the panel doesn't cross a dead zone and slam it shut before
// the user can click anything inside it.
let dropdownCloseTimer = null;

function openDropdown(dropdown) {
  clearTimeout(dropdownCloseTimer);
  document.querySelectorAll('.nav-dropdown.open').forEach(d => {
    if (d !== dropdown) closeDropdownNow(d);
  });
  dropdown.classList.add('open');
  dropdown.querySelector('.nav-dropdown-toggle').setAttribute('aria-expanded', 'true');
}

function closeDropdownNow(dropdown) {
  dropdown.classList.remove('open');
  dropdown.querySelector('.nav-dropdown-toggle').setAttribute('aria-expanded', 'false');
}

function scheduleDropdownClose(dropdown) {
  clearTimeout(dropdownCloseTimer);
  dropdownCloseTimer = setTimeout(() => closeDropdownNow(dropdown), 300);
}

const hoverCapable = window.matchMedia('(hover: hover)').matches;

document.querySelectorAll('.nav-dropdown').forEach(dropdown => {
  const toggle = dropdown.querySelector('.nav-dropdown-toggle');

  toggle.addEventListener('click', e => {
    e.stopPropagation();
    if (dropdown.classList.contains('open')) {
      closeDropdownNow(dropdown);
    } else {
      openDropdown(dropdown);
    }
  });

  if (hoverCapable) {
    dropdown.addEventListener('mouseenter', () => openDropdown(dropdown));
    dropdown.addEventListener('mouseleave', () => scheduleDropdownClose(dropdown));
  }
});

document.addEventListener('click', e => {
  document.querySelectorAll('.nav-dropdown.open').forEach(d => {
    if (!d.contains(e.target)) closeDropdownNow(d);
  });
});

// Keep the hero's sticky offset in sync with the real header height, so the
// video never gets clipped by the fixed header (measured, not guessed).
const siteHeader = document.querySelector('.site-header');
function syncHeaderHeight() {
  document.documentElement.style.setProperty('--header-h', `${siteHeader.offsetHeight}px`);
}
syncHeaderHeight();
window.addEventListener('resize', syncHeaderHeight);

// Roof-attaching scroll animation — scrubs a preloaded image sequence with
// scroll position. Frames are swapped directly (no video decode/seek), so
// there's no keyframe stutter the way there is with video.currentTime.
// Only Home has the #hero markup — script.js is shared sitewide via the
// golden-copy footer, so everything here is gated on #hero existing to
// avoid a wasted 48-image preload (and a null-element crash) on every
// other page.
const hero = document.getElementById('hero');

if (hero) {
  const roofFrame = document.getElementById('roof-frame');
  const snapBadge = document.getElementById('snap-badge');
  const heroFog = document.getElementById('hero-fog');
  const heroCopyBar = document.getElementById('hero-copy-bar');
  const introFog = document.getElementById('intro-fog');
  const assembledTagline = document.getElementById('assembled-tagline');
  const houseScene = document.querySelector('.house-scene');
  const heroSticky = document.querySelector('.hero-sticky');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sequence runs exploded (0) -> fully assembled by the true final frame.
  // (Frames are now sampled evenly across all native video frames including
  // the actual last one — an earlier fps-resampled extraction cut off ~0.1s
  // early and never reached the real ending, which looked like the roof
  // separating again but was really just a truncated/imprecise sample.)
  const FRAME_COUNT = 48;
  // Relative, not root-absolute: this only ever runs on index.html (gated on
  // #hero existing, see above), which is always at the site root, so the
  // path resolves correctly regardless of what subpath the site is hosted
  // under (a GitHub Pages project site, a custom domain, etc.).
  const FRAME_PATH = i => `assets/frames/frame-${String(i).padStart(3, '0')}.jpg`;
  const FOG_START = 0.7; // scroll progress where the fog starts thickening into the next section
  const FOG_BASE_OPACITY = 0.4;
  const INTRO_FOG_END = 0.12; // scroll progress by which the intro cover has fully lifted

  // All extracted frame JPEGs share this native size. object-fit: contain
  // letterboxes the image within .house-scene by a different amount at every
  // viewport aspect ratio, so a fixed px "bottom" for the CTA card only ever
  // lines up with the walkway at one window size. Instead we compute the
  // actual rendered image box each time and anchor the card to a fraction of
  // ITS height (tuned once against the walkway's position in the artwork),
  // so it tracks the same spot on the house at any resolution.
  const IMAGE_ASPECT = 1400 / 788;
  const COPY_BAR_BOTTOM_FRACTION = 0.056;
  // The card's own size (padding/font/max-width, via the --bar-scale custom
  // property CSS multiplies against) tracks the rendered image's width too —
  // otherwise it stays a fixed size while the house shrinks around it and
  // ends up covering the whole thing on a small/narrow screen. 1400 is the
  // reference width (100% scale) the current px values were tuned against;
  // clamped so text never shrinks below legible or grows past what looks right.
  const BAR_SCALE_REFERENCE_WIDTH = 1400;
  const BAR_SCALE_MIN = 0.72;
  const BAR_SCALE_MAX = 1.1;

  // On a tall/narrow (portrait) screen, object-fit: contain letterboxes the
  // image heavily top and bottom, so the raw letterbox gap alone can be
  // hundreds of px — anchoring the card fully to the image's bottom edge
  // then strands it near the top of a huge empty band instead of using that
  // space. Capping how much of the gap counts lets the card sink down into
  // the extra room on portrait screens while staying exact (gap is ~0) on
  // normal landscape ones.
  const MAX_LETTERBOX_CONTRIBUTION = 50;
  // Same idea as the CTA card, anchored to the image's TOP edge instead:
  // a fraction of the image's own height, so it sits just above the
  // roofline (which starts ~16-20% down in the artwork) at any resolution.
  const TAGLINE_TOP_FRACTION = 0.07;

  const syncCopyBarPosition = () => {
    const cw = houseScene.clientWidth;
    const ch = houseScene.clientHeight;
    if (!cw || !ch) return;
    const containerWider = (cw / ch) > IMAGE_ASPECT;
    const imageHeight = containerWider ? ch : cw / IMAGE_ASPECT;
    const imageWidth = containerWider ? ch * IMAGE_ASPECT : cw;
    const letterboxV = (ch - imageHeight) / 2;
    const letterboxContribution = Math.min(letterboxV, MAX_LETTERBOX_CONTRIBUTION);
    heroCopyBar.style.bottom = `${letterboxContribution + COPY_BAR_BOTTOM_FRACTION * imageHeight}px`;
    assembledTagline.style.top = `${letterboxV + TAGLINE_TOP_FRACTION * imageHeight}px`;

    const scale = Math.min(BAR_SCALE_MAX, Math.max(BAR_SCALE_MIN, imageWidth / BAR_SCALE_REFERENCE_WIDTH));
    // Set on the shared ancestor, not heroCopyBar alone, so the tagline
    // (a sibling, not a descendant of the card) can scale with it too.
    heroSticky.style.setProperty('--bar-scale', scale);
  };
  syncCopyBarPosition();
  window.addEventListener('resize', syncCopyBarPosition);

  // Warm the browser cache in the background so frames are instant once the
  // user actually scrolls to them. Scrubbing itself never waits on this —
  // each frame is requested on demand and the browser cache absorbs repeats.
  for (let i = 0; i < FRAME_COUNT; i++) {
    const img = new Image();
    img.src = FRAME_PATH(i);
  }

  // The sticky element only "holds" the scroll for (container height − its
  // own height) — not the full viewport height. That happened to be a close
  // enough approximation while the sticky area filled almost the whole
  // screen, but breaks (finishes the animation early, then sits pinned and
  // idle for the rest of the scroll) once it's deliberately sized smaller
  // than the viewport, so this measures the actual sticky element instead.
  const getProgress = () => {
    const rect = hero.getBoundingClientRect();
    const scrollableDistance = rect.height - heroSticky.offsetHeight;
    return scrollableDistance > 0
      ? Math.min(Math.max(-rect.top / scrollableDistance, 0), 1)
      : 1;
  };

  let currentFrameIndex = -1;

  const updateScrub = () => {
    const progress = getProgress();

    const frameIndex = Math.min(FRAME_COUNT - 1, Math.round(progress * (FRAME_COUNT - 1)));
    if (frameIndex !== currentFrameIndex) {
      currentFrameIndex = frameIndex;
      roofFrame.src = FRAME_PATH(frameIndex);
    }

    const attached = progress > 0.97;
    snapBadge.classList.toggle('show', attached);
    assembledTagline.classList.toggle('show', attached);

    const fogProgress = progress <= FOG_START ? 0 : (progress - FOG_START) / (1 - FOG_START);
    heroFog.style.opacity = FOG_BASE_OPACITY + fogProgress * (1 - FOG_BASE_OPACITY);
    heroCopyBar.classList.toggle('show', fogProgress > 0);

    const introLifted = Math.min(progress / INTRO_FOG_END, 1);
    introFog.style.opacity = String(1 - introLifted);
    introFog.style.transform = `translateY(${-30 * introLifted}px)`;
  };

  if (reduceMotion) {
    roofFrame.src = FRAME_PATH(FRAME_COUNT - 1);
    snapBadge.classList.add('show');
    assembledTagline.classList.add('show');
    heroFog.style.opacity = 1;
    heroCopyBar.classList.add('show');
    introFog.style.opacity = '0';
  } else {
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          updateScrub();
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });

    updateScrub();
  }
}
