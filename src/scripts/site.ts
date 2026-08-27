import * as THREE from "three";

type Cleanup = () => void;

type DataLayerLike = {
  push: (entry: Record<string, unknown>) => unknown;
};

type SceneVariant = "hero" | "closing";

interface AnimatedForm {
  group: THREE.Group;
  normalizedX: number;
  normalizedY: number;
  depth: number;
  base: THREE.Vector3;
  phase: number;
  bobAmount: number;
  driftAmount: number;
  speed: number;
  spin: THREE.Vector3;
}

const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

function initializeHeader(): Cleanup {
  const header = document.querySelector<HTMLElement>("[data-header]");
  const toggle = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
  const menu = document.querySelector<HTMLElement>("[data-mobile-menu]");

  if (!header) return () => undefined;

  let scrollFrame = 0;
  let menuOpen = false;

  const updateHeader = () => {
    scrollFrame = 0;
    header.classList.toggle("is-scrolled", window.scrollY > 16);
  };

  const handleScroll = () => {
    if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateHeader);
  };

  updateHeader();
  window.addEventListener("scroll", handleScroll, { passive: true });

  if (!toggle || !menu) {
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
    };
  }

  const focusableSelector = "a[href], button:not([disabled]), [tabindex]:not([tabindex='-1'])";

  const setMenuOpen = (open: boolean, restoreFocus = false) => {
    menuOpen = open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    menu.hidden = !open;
    header.classList.toggle("menu-is-open", open);
    document.body.classList.toggle("menu-open", open);

    if (open) {
      window.requestAnimationFrame(() => {
        menu.querySelector<HTMLElement>(focusableSelector)?.focus();
      });
    } else if (restoreFocus) {
      toggle.focus();
    }
  };

  const handleToggle = () => setMenuOpen(!menuOpen);

  const handleMenuClick = (event: MouseEvent) => {
    if ((event.target as Element).closest("a")) setMenuOpen(false);
  };

  const handleKeydown = (event: KeyboardEvent) => {
    if (!menuOpen) return;

    if (event.key === "Escape") {
      event.preventDefault();
      setMenuOpen(false, true);
      return;
    }

    if (event.key !== "Tab") return;

    const focusable = [toggle, ...menu.querySelectorAll<HTMLElement>(focusableSelector)].filter(
      (element) => !element.hasAttribute("disabled") && element.getAttribute("aria-hidden") !== "true",
    );

    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const desktopQuery = window.matchMedia("(min-width: 1101px)");
  const handleDesktopChange = (event: MediaQueryListEvent) => {
    if (event.matches && menuOpen) setMenuOpen(false);
  };

  toggle.addEventListener("click", handleToggle);
  menu.addEventListener("click", handleMenuClick);
  document.addEventListener("keydown", handleKeydown);
  desktopQuery.addEventListener("change", handleDesktopChange);

  return () => {
    setMenuOpen(false);
    window.removeEventListener("scroll", handleScroll);
    toggle.removeEventListener("click", handleToggle);
    menu.removeEventListener("click", handleMenuClick);
    document.removeEventListener("keydown", handleKeydown);
    desktopQuery.removeEventListener("change", handleDesktopChange);
    if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
  };
}

function initializeReveals(): Cleanup {
  const elements = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
  if (!elements.length) return () => undefined;

  if (reducedMotionQuery.matches || !("IntersectionObserver" in window)) {
    elements.forEach((element) => element.classList.add("is-visible"));
    return () => undefined;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        (entry.target as HTMLElement).classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    {
      threshold: 0.12,
      rootMargin: "0px 0px -8% 0px",
    },
  );

  elements.forEach((element) => observer.observe(element));
  const initialFrame = window.requestAnimationFrame(() => {
    elements.forEach((element) => {
      const bounds = element.getBoundingClientRect();
      if (bounds.top < window.innerHeight * 0.94 && bounds.bottom > 0) {
        element.classList.add("is-visible");
        observer.unobserve(element);
      }
    });
  });

  return () => {
    window.cancelAnimationFrame(initialFrame);
    observer.disconnect();
  };
}

function initializeAccordions(): Cleanup {
  const cleanups: Cleanup[] = [];

  document.querySelectorAll<HTMLElement>("[data-accordion]").forEach((accordion, accordionIndex) => {
    const buttons = [...accordion.querySelectorAll<HTMLButtonElement>("button[aria-controls]")];

    const items = buttons.flatMap((button, buttonIndex) => {
      const panelId = button.getAttribute("aria-controls");
      const panel = panelId ? document.getElementById(panelId) : null;
      if (!panel) return [];

      if (!button.id) button.id = `accordion-trigger-${accordionIndex + 1}-${buttonIndex + 1}`;
      panel.setAttribute("role", "region");
      panel.setAttribute("aria-labelledby", button.id);

      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(expanded));
      panel.hidden = !expanded;

      return [{ button, panel }];
    });

    const setExpanded = (activeButton: HTMLButtonElement, expanded: boolean) => {
      items.forEach(({ button, panel }) => {
        const isActive = button === activeButton && expanded;
        button.setAttribute("aria-expanded", String(isActive));
        panel.hidden = !isActive;
      });
    };

    items.forEach(({ button }, index) => {
      const handleClick = () => {
        const shouldOpen = button.getAttribute("aria-expanded") !== "true";
        setExpanded(button, shouldOpen);
      };

      const handleKeydown = (event: KeyboardEvent) => {
        let nextIndex: number | undefined;

        if (event.key === "ArrowDown") nextIndex = (index + 1) % items.length;
        if (event.key === "ArrowUp") nextIndex = (index - 1 + items.length) % items.length;
        if (event.key === "Home") nextIndex = 0;
        if (event.key === "End") nextIndex = items.length - 1;

        if (nextIndex === undefined) return;
        event.preventDefault();
        items[nextIndex]?.button.focus();
      };

      button.addEventListener("click", handleClick);
      button.addEventListener("keydown", handleKeydown);
      cleanups.push(() => {
        button.removeEventListener("click", handleClick);
        button.removeEventListener("keydown", handleKeydown);
      });
    });
  });

  return () => cleanups.forEach((cleanup) => cleanup());
}

function initializeCurrentYear(): Cleanup {
  const year = String(new Date().getFullYear());
  document.querySelectorAll<HTMLElement>("[data-year]").forEach((element) => {
    element.textContent = year;
  });
  return () => undefined;
}

function initializeProductTilt(): Cleanup {
  const stage = document.querySelector<HTMLElement>("[data-product-stage]");
  const card = stage?.querySelector<HTMLElement>("[data-product-card]");

  if (!stage || !card || reducedMotionQuery.matches || !finePointerQuery.matches) {
    return () => undefined;
  }

  let frame = 0;
  let nextTransform = "";

  const applyTransform = () => {
    frame = 0;
    card.style.transform = nextTransform;
  };

  const handlePointerMove = (event: PointerEvent) => {
    const bounds = stage.getBoundingClientRect();
    const x = THREE.MathUtils.clamp((event.clientX - bounds.left) / bounds.width - 0.5, -0.5, 0.5);
    const y = THREE.MathUtils.clamp((event.clientY - bounds.top) / bounds.height - 0.5, -0.5, 0.5);

    nextTransform = `translate3d(${(x * 10).toFixed(2)}px, ${(y * 6).toFixed(2)}px, 18px) rotateX(${(
      y * -9
    ).toFixed(2)}deg) rotateY(${(x * 11).toFixed(2)}deg)`;

    if (!frame) frame = window.requestAnimationFrame(applyTransform);
  };

  const reset = () => {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    nextTransform = "";
    card.style.transform = "";
  };

  stage.addEventListener("pointermove", handlePointerMove, { passive: true });
  stage.addEventListener("pointerleave", reset);
  stage.addEventListener("pointercancel", reset);
  window.addEventListener("blur", reset);

  return () => {
    stage.removeEventListener("pointermove", handlePointerMove);
    stage.removeEventListener("pointerleave", reset);
    stage.removeEventListener("pointercancel", reset);
    window.removeEventListener("blur", reset);
    reset();
  };
}

function initializeWhatsAppTracking(): Cleanup {
  const links = [...document.querySelectorAll<HTMLAnchorElement>("a.js-whatsapp")];
  const listeners = new Map<HTMLAnchorElement, (event: MouseEvent) => void>();

  links.forEach((link) => {
    const handleClick = () => {
      const dataLayer = (window as typeof window & { dataLayer?: DataLayerLike }).dataLayer;
      if (!dataLayer || typeof dataLayer.push !== "function") return;

      const section = link.closest<HTMLElement>("section[id]");
      const fallbackLocation = link.classList.contains("whatsapp-float") ? "floating-button" : "unknown";

      dataLayer.push({
        event: "whatsapp_click",
        cta_location: link.dataset.whatsappLocation ?? section?.id ?? fallbackLocation,
        cta_text: link.textContent?.replace(/\s+/g, " ").trim() ?? "",
        destination_url: link.href,
        page_path: window.location.pathname,
      });
    };

    listeners.set(link, handleClick);
    link.addEventListener("click", handleClick);
  });

  return () => listeners.forEach((listener, link) => link.removeEventListener("click", listener));
}

function seededRandom(seed: number) {
  let value = seed >>> 0;

  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function createBean(
  geometry: THREE.BufferGeometry,
  seamGeometry: THREE.BufferGeometry,
  bodyMaterial: THREE.Material,
  seamMaterial: THREE.Material,
) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(geometry, bodyMaterial);
  const seam = new THREE.Mesh(seamGeometry, seamMaterial);

  body.scale.set(0.72, 1.15, 0.55);
  group.add(body, seam);
  return group;
}

function createCherryPair(
  cherryGeometry: THREE.BufferGeometry,
  stemGeometry: THREE.BufferGeometry,
  leafGeometry: THREE.BufferGeometry,
  cherryMaterial: THREE.Material,
  stemMaterial: THREE.Material,
  leafMaterial: THREE.Material,
) {
  const group = new THREE.Group();
  const leftCherry = new THREE.Mesh(cherryGeometry, cherryMaterial);
  const rightCherry = new THREE.Mesh(cherryGeometry, cherryMaterial);
  const leftStem = new THREE.Mesh(stemGeometry, stemMaterial);
  const rightStem = new THREE.Mesh(stemGeometry, stemMaterial);
  const leaf = new THREE.Mesh(leafGeometry, leafMaterial);

  leftCherry.position.set(-0.18, -0.08, 0.02);
  rightCherry.position.set(0.18, -0.04, -0.03);

  leftStem.position.set(-0.09, 0.24, 0);
  leftStem.rotation.z = -0.38;
  rightStem.position.set(0.1, 0.26, -0.01);
  rightStem.rotation.z = 0.34;

  leaf.position.set(0.22, 0.46, 0);
  leaf.scale.set(1.7, 0.52, 0.24);
  leaf.rotation.z = -0.45;

  group.add(leftCherry, rightCherry, leftStem, rightStem, leaf);
  return group;
}

function initializeThreeScene(canvas: HTMLCanvasElement, variant: SceneVariant): Cleanup {
  if (reducedMotionQuery.matches) return () => undefined;

  let renderer: THREE.WebGLRenderer;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch {
    return () => undefined;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = variant === "hero" ? 1.05 : 0.82;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.z = variant === "hero" ? 8.4 : 9.2;

  const root = new THREE.Group();
  scene.add(root);

  const ambient = new THREE.HemisphereLight(0xf4eddf, 0x10251d, variant === "hero" ? 1.65 : 1.05);
  const key = new THREE.DirectionalLight(0xd9ef68, variant === "hero" ? 2.8 : 1.45);
  const rim = new THREE.PointLight(0xa7344d, variant === "hero" ? 20 : 12, 13, 2);
  key.position.set(4, 5, 6);
  rim.position.set(-4, -2, 4);
  scene.add(ambient, key, rim);

  const opacity = variant === "hero" ? 0.78 : 0.42;
  const beanGeometry = new THREE.SphereGeometry(0.5, 20, 14);
  const seamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.01, -0.43, 0.29),
    new THREE.Vector3(-0.07, -0.15, 0.31),
    new THREE.Vector3(0.07, 0.15, 0.31),
    new THREE.Vector3(-0.01, 0.43, 0.29),
  ]);
  const seamGeometry = new THREE.TubeGeometry(seamCurve, 12, 0.018, 5, false);
  const cherryGeometry = new THREE.SphereGeometry(0.24, 16, 12);
  const stemGeometry = new THREE.CylinderGeometry(0.012, 0.018, 0.48, 6);
  const leafGeometry = new THREE.SphereGeometry(0.13, 12, 8);

  const beanMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x8e4b32, roughness: 0.72, metalness: 0.03, transparent: true, opacity }),
    new THREE.MeshStandardMaterial({ color: 0x5b2d24, roughness: 0.76, metalness: 0.02, transparent: true, opacity }),
  ];
  const seamMaterial = new THREE.MeshStandardMaterial({
    color: 0x251610,
    roughness: 0.9,
    transparent: true,
    opacity: opacity * 0.88,
  });
  const cherryMaterial = new THREE.MeshStandardMaterial({
    color: 0xa7344d,
    roughness: 0.52,
    metalness: 0.02,
    transparent: true,
    opacity: opacity * 0.9,
  });
  const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x273f2c, roughness: 0.88, transparent: true, opacity });
  const leafMaterial = new THREE.MeshStandardMaterial({ color: 0x496c44, roughness: 0.84, transparent: true, opacity });

  const random = seededRandom(variant === "hero" ? 0xb4a51 : 0xc1051);
  const compact = window.innerWidth < 720;
  const formCount = variant === "hero" ? (compact ? 7 : 12) : compact ? 5 : 8;
  const forms: AnimatedForm[] = [];

  for (let index = 0; index < formCount; index += 1) {
    const isCherry = index % (variant === "hero" ? 4 : 3) === 2;
    const form = isCherry
      ? createCherryPair(cherryGeometry, stemGeometry, leafGeometry, cherryMaterial, stemMaterial, leafMaterial)
      : createBean(beanGeometry, seamGeometry, beanMaterials[index % beanMaterials.length], seamMaterial);

    const edge = 0.48 + random() * 0.5;
    const normalizedX = (index % 2 === 0 ? 1 : -1) * edge;
    const normalizedY = random() * 1.8 - 0.9;
    const scale = (variant === "hero" ? 0.55 : 0.38) + random() * (variant === "hero" ? 0.72 : 0.46);

    form.scale.setScalar(scale);
    form.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
    root.add(form);

    forms.push({
      group: form,
      normalizedX,
      normalizedY,
      depth: random() * 2.6 - 1.7,
      base: new THREE.Vector3(),
      phase: random() * Math.PI * 2,
      bobAmount: 0.1 + random() * 0.18,
      driftAmount: 0.035 + random() * 0.09,
      speed: 0.28 + random() * 0.34,
      spin: new THREE.Vector3(
        (random() - 0.5) * 0.16,
        (random() - 0.5) * 0.2,
        (random() - 0.5) * 0.1,
      ),
    });
  }

  let animationFrame = 0;
  let previousTime = performance.now();
  let elapsed = 0;
  let intersectsViewport = false;
  let motionAllowed = !reducedMotionQuery.matches;
  const pointerTarget = new THREE.Vector2();

  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(bounds.width));
    const height = Math.max(1, Math.round(bounds.height));
    const pixelRatioLimit = width < 720 ? 1.35 : 1.75;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioLimit));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const worldHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const worldWidth = worldHeight * camera.aspect;

    forms.forEach((form) => {
      form.base.set(form.normalizedX * worldWidth * 0.51, form.normalizedY * worldHeight * 0.5, form.depth);
      form.group.position.copy(form.base);
    });

    renderer.render(scene, camera);
  };

  const canAnimate = () => intersectsViewport && !document.hidden && motionAllowed;

  const render = (time: number) => {
    if (!canAnimate()) {
      animationFrame = 0;
      return;
    }

    const delta = Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;
    elapsed += delta;

    forms.forEach((form) => {
      const wave = elapsed * form.speed + form.phase;
      form.group.position.x = form.base.x + Math.cos(wave * 0.72) * form.driftAmount;
      form.group.position.y = form.base.y + Math.sin(wave) * form.bobAmount;
      form.group.rotation.x += form.spin.x * delta;
      form.group.rotation.y += form.spin.y * delta;
      form.group.rotation.z += form.spin.z * delta;
    });

    const follow = 1 - Math.exp(-delta * 2.4);
    root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, pointerTarget.x * 0.08, follow);
    root.rotation.x = THREE.MathUtils.lerp(root.rotation.x, pointerTarget.y * -0.05, follow);

    renderer.render(scene, camera);
    animationFrame = window.requestAnimationFrame(render);
  };

  const start = () => {
    if (!canAnimate() || animationFrame) return;
    previousTime = performance.now();
    animationFrame = window.requestAnimationFrame(render);
  };

  const stop = () => {
    if (!animationFrame) return;
    window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  };

  const syncAnimation = () => {
    if (canAnimate()) start();
    else stop();
  };

  const handleVisibility = () => syncAnimation();
  const handleMotionPreference = (event: MediaQueryListEvent) => {
    motionAllowed = !event.matches;
    syncAnimation();
  };

  const host = canvas.parentElement;
  const handlePointerMove = (event: PointerEvent) => {
    if (!host || variant !== "hero" || !finePointerQuery.matches) return;
    const bounds = host.getBoundingClientRect();
    pointerTarget.set(
      THREE.MathUtils.clamp(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -1, 1),
      THREE.MathUtils.clamp(((event.clientY - bounds.top) / bounds.height) * 2 - 1, -1, 1),
    );
  };

  const handlePointerLeave = () => pointerTarget.set(0, 0);

  const viewportObserver = new IntersectionObserver(
    ([entry]) => {
      intersectsViewport = entry?.isIntersecting ?? false;
      syncAnimation();
    },
    { rootMargin: "120px 0px", threshold: 0 },
  );

  const resizeObserver = "ResizeObserver" in window ? new ResizeObserver(resize) : null;

  resize();
  canvas.classList.add("is-ready");
  intersectsViewport = canvas.getBoundingClientRect().bottom > -120 && canvas.getBoundingClientRect().top < window.innerHeight + 120;
  viewportObserver.observe(canvas);
  resizeObserver?.observe(canvas);
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", handleVisibility);
  reducedMotionQuery.addEventListener("change", handleMotionPreference);
  host?.addEventListener("pointermove", handlePointerMove, { passive: true });
  host?.addEventListener("pointerleave", handlePointerLeave);
  start();

  const geometries = [beanGeometry, seamGeometry, cherryGeometry, stemGeometry, leafGeometry];
  const materials = [...beanMaterials, seamMaterial, cherryMaterial, stemMaterial, leafMaterial];

  return () => {
    stop();
    viewportObserver.disconnect();
    resizeObserver?.disconnect();
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", handleVisibility);
    reducedMotionQuery.removeEventListener("change", handleMotionPreference);
    host?.removeEventListener("pointermove", handlePointerMove);
    host?.removeEventListener("pointerleave", handlePointerLeave);
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    renderer.dispose();
    canvas.classList.remove("is-ready");
  };
}

function initializeThreeScenes(): Cleanup {
  if (reducedMotionQuery.matches || !("IntersectionObserver" in window)) return () => undefined;

  const cleanups: Cleanup[] = [];
  const heroCanvas = document.querySelector<HTMLCanvasElement>("#hero-scene");
  const closingCanvas = document.querySelector<HTMLCanvasElement>("#closing-scene");

  if (heroCanvas) cleanups.push(initializeThreeScene(heroCanvas, "hero"));
  if (closingCanvas) cleanups.push(initializeThreeScene(closingCanvas, "closing"));

  return () => cleanups.forEach((cleanup) => cleanup());
}

let disposeSite: Cleanup | null = null;

function initializeSite() {
  disposeSite?.();

  const cleanups = [
    initializeHeader(),
    initializeReveals(),
    initializeAccordions(),
    initializeCurrentYear(),
    initializeProductTilt(),
    initializeWhatsAppTracking(),
    initializeThreeScenes(),
  ];

  disposeSite = () => cleanups.forEach((cleanup) => cleanup());
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeSite, { once: true });
} else {
  initializeSite();
}

document.addEventListener("astro:page-load", initializeSite);
document.addEventListener("astro:before-swap", () => {
  disposeSite?.();
  disposeSite = null;
});
