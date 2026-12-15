// Dictionnaire de mots-clés de personnalisation (URL GET "?choices=...")
const CHOICE_PRESETS = {
    "seagull": ["ComputerVision", "MachineLearning", "AppliedMathematics", "ComputationalPhysics", "ResearchCollaboration"],
    "math": ["AppliedMathematics", "ComputationalPhysics"],
    "researcher": ["GenerativeAI", "MachineLearning", "ComputerVision"],
    "quant": ["QuantitativeFinance", "AppliedMathematics", "SignalProcessing", "DataScience"],
    "consulting": ["MachineLearning", "DataScience", "DataEngineering", "ComputerVision"],
    "curator": ["ComputerVision", "ResearchCollaboration"]
};


// Helper permettant de changer le hash de l'URL de manière sécurisée en local (évite SecurityError avec file://)
function safePushHash(hash) {
    try {
        window.history.pushState(null, null, hash);
    } catch (e) {
        window.location.hash = hash;
    }
}

// System flag preventing overlapping transitions
let isTransitioning = false;

document.addEventListener("DOMContentLoaded", () => {
    // 1. Initialiser la logique des onglets (Tabs)
    const tabContainers = document.querySelectorAll(".tabs-container");
    tabContainers.forEach(container => {
        const tabButtons = container.querySelectorAll(".tab-btn");
        const tabPanels = container.querySelectorAll(".tab-panel");

        tabButtons.forEach(button => {
            button.addEventListener("click", () => {
                tabButtons.forEach(btn => btn.classList.remove("active"));
                tabPanels.forEach(panel => panel.classList.remove("active"));

                button.classList.add("active");

                const targetId = button.getAttribute("data-target");
                const targetPanel = container.querySelector(`#${targetId}`);
                if (targetPanel) {
                    targetPanel.classList.add("active");
                }
            });
        });
    });

    // 2. Initialiser le routage et les transitions de navigation
    const navLinks = document.querySelectorAll('.nav-links a[href^="#"]');
    const container = document.querySelector('.content');

    function showSectionInstant(targetId) {
        if (!container) return;
        const sections = container.querySelectorAll('section');
        sections.forEach(section => {
            if (section.id === targetId) {
                section.classList.add('active-section');
            } else {
                section.classList.remove('active-section');
            }
        });
    }

    const initialHash = window.location.hash.substring(1);
    if (initialHash && document.getElementById(initialHash)) {
        showSectionInstant(initialHash);
    } else {
        showSectionInstant('home');
    }

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            const targetId = link.getAttribute('href').substring(1);
            const targetElement = document.getElementById(targetId);

            if (targetElement && !targetElement.classList.contains('active-section') && !isTransitioning) {
                e.preventDefault();
                runVerticalTileTransition(targetId);
                safePushHash(`#${targetId}`);
            } else if (isTransitioning || (targetElement && targetElement.classList.contains('active-section'))) {
                e.preventDefault();
            }
        });
    });

    // 3. Initialiser les contrôles du haut (Transition à gauche, Langue + bulle note à droite)
    initTopControls();

    // 4. Générer le menu des hashtags
    generateHashtagMenu();

    // 4. Appliquer les préconfigurations GET par URL (?choices=...)
    function applyUrlPresets() {
        const urlParams = new URLSearchParams(window.location.search);
        const choicesParam = urlParams.get("choices");
        if (!choicesParam) return;

        const key = choicesParam.toLowerCase().trim();
        if (CHOICE_PRESETS[key]) {
            const targetTags = CHOICE_PRESETS[key];
            const checkboxes = document.querySelectorAll(".filter-checkbox");
            const allButton = document.getElementById("all-services-btn");
            
            let activatedAny = false;
            checkboxes.forEach(cb => {
                if (targetTags.includes(cb.value)) {
                    cb.checked = true;
                    cb.closest(".filter-checkbox-container").classList.add("active");
                    activatedAny = true;
                } else {
                    cb.checked = false;
                    cb.closest(".filter-checkbox-container").classList.remove("active");
                }
            });
            
            if (activatedAny && allButton) {
                allButton.classList.remove("active");
            }
            
            applyFilters();
            
            // Afficher automatiquement la section Services (id: section2)
            showSectionInstant('section2');
            safePushHash('#section2');
        }
    }
    applyUrlPresets();
});

const VEIL_IMAGES = {
    aurora: {
        file: 'images/aurora_veil.webp',
        author: 'Ximonic (Simo Räsänen)',
        license: 'CC BY-SA 4.0'
    },
    stars: {
        file: 'images/stars_night.webp',
        author: 'Paul Volkmer',
        license: 'CC0'
    },
    fjord: {
        file: 'images/fjord_stars.webp',
        author: 'W.carter',
        license: 'CC BY-SA 4.0'
    },
    kuusamo: {
        file: 'images/kuusamo_winter.webp',
        author: 'Ninara',
        license: 'CC BY 2.0'
    }
};

const UI_LABELS_BY_LANG = {
    en: {
        transition: 'Transition:', language: 'Language:',
        alternance: 'Random choice', none: 'No transition', dark: 'Dark veil', tiles: 'Tile curtain',
        aurora: 'Aurora (Inari)', stars: 'Starry Night', fjord: 'Starry Fjord (Åbyfjorden)', kuusamo: 'Kuusamo Winter',
        creditNone: 'Instant switch without animation.',
        creditDark: 'Continuous dark veil (no image).',
        creditTiles: 'Original vertical tile animation.',
        creditTitle: 'Wikimedia Commons:'
    },
    fr: {
        transition: 'Transition :', language: 'Langue :',
        alternance: 'Choix aléatoire', none: 'Aucune transition', dark: 'Film sombre', tiles: 'Rideau tuiles',
        aurora: 'Aurore (Inari)', stars: 'Nuit étoilée', fjord: 'Fjord étoilé (Åbyfjorden)', kuusamo: 'Hiver à Kuusamo',
        creditNone: 'Changement instantané sans animation.',
        creditDark: 'Voile sombre continu (sans image).',
        creditTiles: 'Animation originale par tuiles verticales.',
        creditTitle: 'Wikimedia Commons :'
    },
    de: {
        transition: 'Übergang:', language: 'Sprache:',
        alternance: 'Zufällige Auswahl', none: 'Kein Übergang', dark: 'Dunkler Schleier', tiles: 'Kachelvorhang',
        aurora: 'Polarlicht (Inari)', stars: 'Sternennacht', fjord: 'Sternenfjord (Åbyfjorden)', kuusamo: 'Winter in Kuusamo',
        creditNone: 'Sofortiger Wechsel ohne Animation.',
        creditDark: 'Durchgehender dunkler Schleier (ohne Bild).',
        creditTiles: 'Ursprüngliche Kachel-Animation.',
        creditTitle: 'Wikimedia Commons:'
    },
    sv: {
        transition: 'Övergång:', language: 'Språk:',
        alternance: 'Slumpmässigt val', none: 'Ingen övergång', dark: 'Mörk slöja', tiles: 'Kakelridå',
        aurora: 'Norrsken (Inari)', stars: 'Stjärnklar natt', fjord: 'Stjärnfjord (Åbyfjorden)', kuusamo: 'Vinter i Kuusamo',
        creditNone: 'Direkt byte utan animation.',
        creditDark: 'Kontinuerlig mörk slöja (utan bild).',
        creditTiles: 'Ursprunglig kakelanimation.',
        creditTitle: 'Wikimedia Commons:'
    },
    et: {
        transition: 'Üleminek:', language: 'Keel:',
        alternance: 'Juhuslik valik', none: 'Ilma üleminekuta', dark: 'Tume loor', tiles: 'Plaadikardin',
        aurora: 'Virmalised (Inari)', stars: 'Tähine öö', fjord: 'Tähine fjord (Åbyfjorden)', kuusamo: 'Talv Kuusamos',
        creditNone: 'Kohene vahetus ilma animatsioonita.',
        creditDark: 'Pidev tume loor (pildita).',
        creditTiles: 'Algne plaatanimatsioon.',
        creditTitle: 'Wikimedia Commons:'
    },
    fi: {
        transition: 'Siirtymä:', language: 'Kieli:',
        alternance: 'Satunnainen valinta', none: 'Ei siirtymää', dark: 'Tumma verho', tiles: 'Laattaverho',
        aurora: 'Revontulet (Inari)', stars: 'Tähtitaivas', fjord: 'Tähtivuono (Åbyfjorden)', kuusamo: 'Talvi Kuusamossa',
        creditNone: 'Välitön vaihto ilman animaatiota.',
        creditDark: 'Tasainen tumma verho (ei kuvaa).',
        creditTiles: 'Alkuperäinen laatta-animaatio.',
        creditTitle: 'Wikimedia Commons:'
    },
    ru: {
        transition: 'Переход:', language: 'Язык:',
        alternance: 'Случайный выбор', none: 'Без перехода', dark: 'Тёмная вуаль', tiles: 'Плиточный занавес',
        aurora: 'Сияние (Инари)', stars: 'Звёздная ночь', fjord: 'Звёздный фьорд (Åbyfjorden)', kuusamo: 'Зима в Куусамо',
        creditNone: 'Мгновенный переход без анимации.',
        creditDark: 'Сплошная тёмная вуаль (без изображения).',
        creditTiles: 'Исходная плиточная анимация.',
        creditTitle: 'Wikimedia Commons:'
    },
    uk: {
        transition: 'Перехід:', language: 'Мова:',
        alternance: 'Випадковий вибір', none: 'Без переходу', dark: 'Темна вуаль', tiles: 'Плиткова завіса',
        aurora: 'Сяйво (Інарі)', stars: 'Зоряна ніч', fjord: 'Зоряний фіорд (Åbyfjorden)', kuusamo: 'Зима в Куусамо',
        creditNone: 'Миттєвий перехід без анімації.',
        creditDark: 'Суцільна темна вуаль (без зображення).',
        creditTiles: 'Початкова плиткова анімація.',
        creditTitle: 'Wikimedia Commons:'
    },
    cs: {
        transition: 'Přechod:', language: 'Jazyk:',
        alternance: 'Náhodný výběr', none: 'Bez přechodu', dark: 'Tmavý závoj', tiles: 'Dlaždicová opona',
        aurora: 'Polární záře (Inari)', stars: 'Hvězdná noc', fjord: 'Hvězdný fjord (Åbyfjorden)', kuusamo: 'Zima v Kuusamu',
        creditNone: 'Okamžité přepnutí bez animace.',
        creditDark: 'Plynulý tmavý závoj (bez obrázku).',
        creditTiles: 'Původní dlaždicová animace.',
        creditTitle: 'Wikimedia Commons:'
    },
    hu: {
        transition: 'Átmenet:', language: 'Nyelv:',
        alternance: 'Véletlen választás', none: 'Nincs átmenet', dark: 'Sötét fátyol', tiles: 'Csempefüggöny',
        aurora: 'Sarki fény (Inari)', stars: 'Csillagos éj', fjord: 'Csillagos fjord (Åbyfjorden)', kuusamo: 'Tél Kuusamóban',
        creditNone: 'Azonnali váltás animáció nélkül.',
        creditDark: 'Folyamatos sötét fátyol (kép nélkül).',
        creditTiles: 'Eredeti csempe-animáció.',
        creditTitle: 'Wikimedia Commons:'
    }
};

const TRANSITION_STORAGE_KEY = 'transitionMode_v2';
let lastAlternanceKey = null;

function getUiLabels() {
    const langCode = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
    return UI_LABELS_BY_LANG[langCode] || UI_LABELS_BY_LANG.en;
}

function isValidTransitionMode(mode) {
    return Boolean(mode && (['alternance', 'none', 'dark', 'tiles'].includes(mode) || VEIL_IMAGES[mode]));
}

function getTransitionCredit(mode, ui) {
    if (VEIL_IMAGES[mode]) {
        const img = VEIL_IMAGES[mode];
        return `${ui[mode]} — ${img.author} (Wikimedia Commons, ${img.license})`;
    }
    if (mode === 'alternance') {
        const lines = Object.entries(VEIL_IMAGES).map(
            ([k, img]) => `• ${ui[k]} : ${img.author} (${img.license})`
        );
        return `${ui.creditTitle}\n${lines.join('\n')}`;
    }
    if (mode === 'none') return ui.creditNone;
    if (mode === 'dark') return ui.creditDark;
    if (mode === 'tiles') return ui.creditTiles;
    return '';
}

function getTransitionMode() {
    try {
        const saved = localStorage.getItem(TRANSITION_STORAGE_KEY);
        return isValidTransitionMode(saved) ? saved : 'alternance';
    } catch (e) {
        return 'alternance';
    }
}

function createHelpBubble(ariaLabel, text) {
    const helpBtn = document.createElement('span');
    helpBtn.className = 'credit-help';
    helpBtn.setAttribute('tabindex', '0');
    helpBtn.setAttribute('aria-label', ariaLabel);
    helpBtn.textContent = '?';

    const tooltip = document.createElement('span');
    tooltip.className = 'credit-tooltip';
    tooltip.textContent = text;
    helpBtn.appendChild(tooltip);

    helpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasOpen = helpBtn.classList.contains('is-open');
        document.querySelectorAll('.credit-help.is-open').forEach(el => el.classList.remove('is-open'));
        if (!wasOpen) helpBtn.classList.add('is-open');
    });

    return { helpBtn, tooltip };
}

function initTopControls() {
    const topBar = document.querySelector('.lang-selector-container');
    if (!topBar || topBar.querySelector('.transition-control')) return;

    const ui = getUiLabels();
    const currentMode = getTransitionMode();

    // Left: Transition selector + credit bubble
    const transitionWrap = document.createElement('div');
    transitionWrap.className = 'transition-control';

    const transLabel = document.createElement('span');
    transLabel.className = 'transition-label';
    transLabel.textContent = ui.transition;

    const select = document.createElement('select');
    select.className = 'lang-select';
    select.setAttribute('aria-label', ui.transition);

    const optionDefs = [
        ['alternance', ui.alternance],
        ['none', ui.none],
        ...Object.keys(VEIL_IMAGES).map(key => [key, ui[key]]),
        ['dark', ui.dark],
        ['tiles', ui.tiles]
    ];

    optionDefs.forEach(([key, text]) => {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = text;
        if (key === currentMode) opt.selected = true;
        select.appendChild(opt);
    });

    const { helpBtn: transHelp, tooltip: transTooltip } = createHelpBubble(ui.transition, getTransitionCredit(currentMode, ui));
    transTooltip.id = 'transition-credit-tooltip';

    select.addEventListener('change', () => {
        const mode = select.value;
        try {
            localStorage.setItem(TRANSITION_STORAGE_KEY, mode);
        } catch (e) {}
        transTooltip.textContent = getTransitionCredit(mode, ui);
    });

    transitionWrap.appendChild(transLabel);
    transitionWrap.appendChild(select);
    transitionWrap.appendChild(transHelp);

    // Right: Language selector + moved .lang-note bubble
    const langSelect = topBar.querySelector('.lang-select');
    const langNoteEl = document.querySelector('.lang-note');
    const langNoteText = langNoteEl ? langNoteEl.textContent.trim() : '';
    if (langNoteEl) langNoteEl.remove();

    const langWrap = document.createElement('div');
    langWrap.className = 'lang-control';

    const langLabel = document.createElement('span');
    langLabel.className = 'transition-label';
    langLabel.textContent = ui.language;
    langWrap.appendChild(langLabel);

    if (langSelect) langWrap.appendChild(langSelect);
    if (langNoteText) {
        const { helpBtn: langHelp } = createHelpBubble(ui.language, langNoteText);
        langWrap.appendChild(langHelp);
    }

    topBar.innerHTML = '';
    topBar.appendChild(transitionWrap);
    topBar.appendChild(langWrap);

    document.querySelectorAll('.info-tip').forEach(tip => {
        tip.addEventListener('click', (e) => {
            e.stopPropagation();
            const wasOpen = tip.classList.contains('is-open');
            document.querySelectorAll('.info-tip.is-open').forEach(el => el.classList.remove('is-open'));
            if (!wasOpen) tip.classList.add('is-open');
        });
    });

    document.addEventListener('click', () => {
        document.querySelectorAll('.credit-help.is-open, .info-tip.is-open').forEach(el => el.classList.remove('is-open'));
    });
}

function swapActiveSection(container, targetSectionId) {
    const sections = container.querySelectorAll('section');
    sections.forEach(section => {
        if (section.id === targetSectionId) {
            section.classList.add('active-section');
        } else {
            section.classList.remove('active-section');
        }
    });
    window.scrollTo(0, 0);
}

function runTileCurtainTransition(container, targetSectionId) {
    const rect = container.getBoundingClientRect();
    const tileSize = 40;
    const speed = 400;
    const cols = Math.ceil(rect.width / tileSize);
    const rows = Math.ceil(rect.height / tileSize);

    const overlay = document.createElement('div');
    overlay.style.position = 'absolute';
    overlay.style.top = '0';
    overlay.style.left = '0';
    overlay.style.width = '100%';
    overlay.style.height = '100%';
    overlay.style.display = 'grid';
    overlay.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    overlay.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    overlay.style.pointerEvents = 'none';
    overlay.style.zIndex = '40';
    container.appendChild(overlay);

    const tileElements = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const tile = document.createElement('div');
            tile.style.backgroundColor = '#0f172a';
            tile.style.opacity = '0';
            tile.style.transform = 'scale(0)';
            tile.style.transition = `transform ${speed}ms cubic-bezier(0.25, 1, 0.5, 1), opacity ${speed}ms ease`;
            overlay.appendChild(tile);
            tileElements.push({ element: tile, delay: r * (speed / rows) * 1.5 });
        }
    }

    setTimeout(() => {
        tileElements.forEach(item => {
            item.element.style.transitionDelay = `${item.delay}ms`;
            item.element.style.opacity = '1';
            item.element.style.transform = 'scale(1.05)';
        });
    }, 20);

    const maxDelay = Math.max(...tileElements.map(item => item.delay));
    const phase1Duration = maxDelay + speed;

    setTimeout(() => {
        swapActiveSection(container, targetSectionId);
        tileElements.forEach(item => {
            item.element.style.transitionDelay = `${item.delay}ms`;
            item.element.style.opacity = '0';
            item.element.style.transform = 'scale(0)';
        });
        setTimeout(() => {
            overlay.remove();
            isTransitioning = false;
        }, phase1Duration);
    }, phase1Duration);
}

/**
 * Executes the selected transition to swap content sections.
 * @param {string} targetSectionId - The HTML ID of the section to reveal.
 */
function runVerticalTileTransition(targetSectionId) {
    if (isTransitioning) return;

    const container = document.querySelector('.content');
    if (!container) return;

    const mode = getTransitionMode();
    if (mode === 'none') {
        swapActiveSection(container, targetSectionId);
        return;
    }

    isTransitioning = true;
    if (mode === 'tiles') {
        runTileCurtainTransition(container, targetSectionId);
        return;
    }

    const rect = container.getBoundingClientRect();

    // Wrapper clipped strictly to .content viewport area
    const clip = document.createElement('div');
    clip.style.position = 'fixed';
    clip.style.top = `${Math.max(0, rect.top)}px`;
    clip.style.left = `${rect.left}px`;
    clip.style.width = `${rect.width}px`;
    clip.style.height = `${Math.min(window.innerHeight, rect.height)}px`;
    clip.style.overflow = 'hidden';
    clip.style.pointerEvents = 'none';
    clip.style.zIndex = '40';

    const veil = document.createElement('div');
    veil.style.position = 'absolute';
    veil.style.inset = '0';

    if (mode === 'alternance' || VEIL_IMAGES[mode]) {
        let imgKey = mode;
        if (mode === 'alternance') {
            const keys = Object.keys(VEIL_IMAGES);
            const candidates = keys.filter(k => k !== lastAlternanceKey);
            imgKey = candidates[Math.floor(Math.random() * candidates.length)] || keys[0];
            lastAlternanceKey = imgKey;
        }
        const styleLink = document.querySelector('link[rel="stylesheet"]');
        const imgFile = VEIL_IMAGES[imgKey].file;
        const imgUrl = styleLink ? new URL(imgFile, styleLink.href).href : imgFile;
        veil.style.backgroundImage = `linear-gradient(rgba(18, 28, 42, 0.38), rgba(18, 28, 42, 0.38)), url("${imgUrl}")`;
        veil.style.backgroundSize = 'cover';
        veil.style.backgroundPosition = 'center';
        veil.style.filter = 'contrast(0.62) brightness(0.88) saturate(0.78)';
    } else {
        // Dark film option
        veil.style.background = 'linear-gradient(162deg, rgb(14, 18, 26) 0%, rgb(22, 27, 36) 50%, rgb(14, 18, 26) 100%)';
    }

    // Soft elliptical veil mask so 2D curved motion (top-right -> S-curve -> bottom) is clearly visible
    const maskGrad = 'radial-gradient(ellipse 82% 42% at 50% 50%, black 44%, rgba(0,0,0,0.45) 58%, transparent 72%)';
    veil.style.webkitMaskImage = maskGrad;
    veil.style.maskImage = maskGrad;
    veil.style.webkitMaskSize = '260% 340%';
    veil.style.maskSize = '260% 340%';
    veil.style.webkitMaskRepeat = 'no-repeat';
    veil.style.maskRepeat = 'no-repeat';
    veil.style.webkitMaskPosition = '5% 100%';
    veil.style.maskPosition = '5% 100%';

    clip.appendChild(veil);
    document.body.appendChild(clip);

    // Cubic Bezier in mask-position % (note: x=0% is RIGHT, x=100% is LEFT; y=100% is TOP, y=0% is BOTTOM)
    // Enters from top-right (5,100), sweeps down-left, changes direction (78,45), exits downward (52,0)
    const P0 = { x: 5, y: 100 };
    const P1 = { x: 25, y: 62 };
    const P2 = { x: 78, y: 45 };
    const P3 = { x: 52, y: 0 };

    const samples = 64;
    const pts = [];
    const cumLen = [0];
    const wPx = rect.width * 1.6;
    const hPx = Math.min(window.innerHeight, rect.height) * 2.4;

    for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const m = 1 - u;
        const x = m * m * m * P0.x + 3 * m * m * u * P1.x + 3 * m * u * u * P2.x + u * u * u * P3.x;
        const y = m * m * m * P0.y + 3 * m * m * u * P1.y + 3 * m * u * u * P2.y + u * u * u * P3.y;
        pts.push({ x, y });
        if (i > 0) {
            const dx = ((x - pts[i - 1].x) / 100) * wPx;
            const dy = ((y - pts[i - 1].y) / 100) * hPx;
            cumLen.push(cumLen[i - 1] + Math.hypot(dx, dy));
        }
    }
    const totalLen = cumLen[samples];

    const duration = 1216;
    let swapped = false;
    const startTime = performance.now();

    function step(now) {
        const progress = Math.min(1, (now - startTime) / duration);
        const targetDist = progress * totalLen;

        // Binary/linear scan in 64-entry arc-length table for constant-speed position
        let idx = 0;
        while (idx < samples - 1 && cumLen[idx + 1] < targetDist) {
            idx++;
        }
        const segLen = cumLen[idx + 1] - cumLen[idx] || 1;
        const frac = (targetDist - cumLen[idx]) / segLen;
        const x = pts[idx].x + (pts[idx + 1].x - pts[idx].x) * frac;
        const y = pts[idx].y + (pts[idx + 1].y - pts[idx].y) * frac;

        const pos = `${x.toFixed(2)}% ${y.toFixed(2)}%`;
        veil.style.webkitMaskPosition = pos;
        veil.style.maskPosition = pos;

        if (!swapped && progress >= 0.5) {
            swapped = true;
            swapActiveSection(container, targetSectionId);
        }

        if (progress < 1) {
            requestAnimationFrame(step);
        } else {
            clip.remove();
            isTransitioning = false;
        }
    }

    requestAnimationFrame(step);
}

function generateHashtagMenu() {
    const menuContainer = document.getElementById("hashtag-menu");
    const serviceCards = document.querySelectorAll(".service-card");

    if (!menuContainer) return;

    const allTags = new Set();
    serviceCards.forEach(card => {
        const tagsString = card.getAttribute("data-tags");
        if (tagsString) {
            tagsString.split(",").forEach(tag => {
                if (tag.trim() !== "") allTags.add(tag.trim());
            });
        }
    });

    const allButton = document.createElement("button");
    allButton.textContent = "All Services";
    allButton.id = "all-services-btn";
    allButton.className = "menu-tag-btn active";
    allButton.onclick = () => filterByTag("all");
    menuContainer.appendChild(allButton);

    Array.from(allTags).sort().forEach(tag => {
        const label = document.createElement("label");
        label.className = "filter-checkbox-container";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.value = tag;
        checkbox.className = "filter-checkbox";
        
        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                label.classList.add("active");
            } else {
                label.classList.remove("active");
            }
            
            const checkedBoxes = document.querySelectorAll(".filter-checkbox:checked");
            const allBtn = document.getElementById("all-services-btn");
            if (checkedBoxes.length > 0) {
                if (allBtn) allBtn.classList.remove("active");
            } else {
                if (allBtn) allBtn.classList.add("active");
            }
            
            applyFilters();
        });

        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(`#${tag}`));
        menuContainer.appendChild(label);
    });
}

function applyFilters() {
    const serviceCards = document.querySelectorAll(".service-card");
    const checkedBoxes = document.querySelectorAll(".filter-checkbox:checked");
    
    const activeTags = Array.from(checkedBoxes).map(cb => cb.value);

    serviceCards.forEach(card => {
        const cardTagsString = card.getAttribute("data-tags");
        const cardTags = cardTagsString ? cardTagsString.split(",") : [];

        if (activeTags.length === 0) {
            card.style.display = "block";
        } else {
            const hasMatch = cardTags.some(tag => activeTags.includes(tag));
            if (hasMatch) {
                card.style.display = "block";
            } else {
                card.style.display = "none";
            }
        }
    });
}

function filterByTag(selectedTag) {
    const checkboxes = document.querySelectorAll(".filter-checkbox");
    const allButton = document.getElementById("all-services-btn");
    
    if (selectedTag === "all") {
        checkboxes.forEach(cb => {
            cb.checked = false;
            cb.closest(".filter-checkbox-container").classList.remove("active");
        });
        if (allButton) {
            allButton.classList.add("active");
        }
        applyFilters();
    } else {
        checkboxes.forEach(cb => {
            if (cb.value === selectedTag) {
                cb.checked = true;
                cb.closest(".filter-checkbox-container").classList.add("active");
                cb.closest(".filter-checkbox-container").scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            } else {
                cb.checked = false;
                cb.closest(".filter-checkbox-container").classList.remove("active");
            }
        });
        if (allButton) {
            allButton.classList.remove("active");
        }
        applyFilters();
    }
}

// ==========================================================================
// News Carousel Interactive Controls
// ==========================================================================
function moveCarousel(direction) {
    const track = document.querySelector('.news-carousel-track');
    if (!track) return;
    const cardWidth = track.querySelector('.news-card')?.offsetWidth || 300;
    track.scrollBy({ left: direction * (cardWidth + 20), behavior: 'smooth' });
}

function goToCarouselSlide(index) {
    const track = document.querySelector('.news-carousel-track');
    if (!track) return;
    const cardWidth = track.querySelector('.news-card')?.offsetWidth || 300;
    track.scrollTo({ left: index * (cardWidth + 20), behavior: 'smooth' });
}

document.addEventListener("DOMContentLoaded", () => {
    const track = document.querySelector('.news-carousel-track');
    const dots = document.querySelectorAll('.indicator-dot');
    if (track && dots.length > 0) {
        track.addEventListener('scroll', () => {
            const cardWidth = track.querySelector('.news-card')?.offsetWidth || 300;
            const activeIndex = Math.round(track.scrollLeft / (cardWidth + 20));
            dots.forEach((dot, idx) => {
                if (idx === activeIndex) {
                    dot.classList.add('active');
                } else {
                    dot.classList.remove('active');
                }
            });
        });
    }
});

