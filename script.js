(() => {
    const dialog = document.getElementById('lightbox');
    if (!dialog) return;

    const stage = dialog.querySelector('.lb-stage');
    const img = dialog.querySelector('.lb-img');
    const caption = document.getElementById('lb-caption');
    const count = document.getElementById('lb-count');
    const prevBtn = dialog.querySelector('.lb-prev');
    const nextBtn = dialog.querySelector('.lb-next');
    const closeBtn = dialog.querySelector('.lb-x');

    const galleries = new Map();
    for (const link of document.querySelectorAll('.shot[data-gallery]')) {
        const key = link.dataset.gallery;
        if (!galleries.has(key)) galleries.set(key, []);
        galleries.get(key).push(link);
    }

    let currentGroup = [];
    let currentIndex = 0;
    let loadSeq = 0;

    let supportsDisplayTransition;
    function canTransitionDisplay() {
        if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
        if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
            return false;
        }
        const probe = document.createElement('div');
        probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
        document.body.appendChild(probe);
        getComputedStyle(probe).display;
        probe.style.display = 'none';
        supportsDisplayTransition = getComputedStyle(probe).display === 'block';
        probe.remove();
        return supportsDisplayTransition;
    }

    function supportsTopLayerExit() {
        return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
    }

    async function closeTopLayer() {
        if (!dialog.open || dialog.hasAttribute('data-closing')) return;
        if (!supportsTopLayerExit()) {
            dialog.setAttribute('data-closing', '');
            const animations = dialog.getAnimations({ subtree: true });
            if (animations.length > 0) {
                await Promise.race([
                    Promise.allSettled(animations.map((a) => a.finished)),
                    new Promise((r) => setTimeout(r, 400)),
                ]);
            }
            if (!dialog.hasAttribute('data-closing')) return;
            dialog.removeAttribute('data-closing');
        }
        dialog.close();
    }

    function preload(index) {
        if (currentGroup.length < 2) return;
        for (const offset of [1, -1]) {
            const targetIdx = (index + offset + currentGroup.length) % currentGroup.length;
            const pre = new Image();
            pre.src = currentGroup[targetIdx].href;
        }
    }

    function showSlide(index) {
        if (!currentGroup.length) return;
        currentIndex = (index + currentGroup.length) % currentGroup.length;
        const item = currentGroup[currentIndex];
        const thumb = item.querySelector('img');
        const alt = thumb?.alt || '';
        const thumbSrc = thumb?.currentSrc || thumb?.src || '';
        const seq = ++loadSeq;

        caption.textContent = alt;
        count.textContent = `${currentIndex + 1} / ${currentGroup.length}`;
        img.alt = alt;

        if (img.src === item.href) {
            img.dataset.loading = 'false';
            preload(currentIndex);
            return;
        }

        if (thumbSrc) img.src = thumbSrc;
        img.dataset.loading = 'true';

        const loader = new Image();
        loader.src = item.href;
        const onLoad = () => {
            if (seq !== loadSeq) return;
            img.src = item.href;
            img.dataset.loading = 'false';
            preload(currentIndex);
        };
        const onError = () => {
            if (seq !== loadSeq) return;
            img.dataset.loading = 'false';
            if (!thumbSrc) {
                caption.textContent = alt ? `${alt} — не удалось загрузить изображение` : 'Не удалось загрузить изображение';
            }
        };
        if (loader.complete && loader.naturalWidth > 0) {
            onLoad();
        } else {
            loader.addEventListener('load', onLoad, { once: true });
            loader.addEventListener('error', onError, { once: true });
        }
    }

    for (const [key, items] of galleries) {
        items.forEach((link, idx) => {
            link.addEventListener('click', (e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                currentGroup = items;
                dialog.removeAttribute('data-closing');
                showSlide(idx);
                dialog.showModal();
            });
        });
    }

    prevBtn.addEventListener('click', () => showSlide(currentIndex - 1));
    nextBtn.addEventListener('click', () => showSlide(currentIndex + 1));
    closeBtn.addEventListener('click', () => closeTopLayer());

    dialog.addEventListener('cancel', (e) => {
        e.preventDefault();
        closeTopLayer();
    });

    dialog.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            showSlide(currentIndex - 1);
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            showSlide(currentIndex + 1);
        }
    });

    let pressedDismissArea = false;
    const isDismissArea = (e) => {
        if (e.target === stage) return true;
        if (e.target !== dialog) return false;
        const r = dialog.getBoundingClientRect();
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        return outside ? !('closedBy' in HTMLDialogElement.prototype) : true;
    };
    dialog.addEventListener('pointerdown', (e) => {
        pressedDismissArea = isDismissArea(e);
    });
    dialog.addEventListener('pointerup', (e) => {
        if (pressedDismissArea && isDismissArea(e)) closeTopLayer();
        pressedDismissArea = false;
    });
})();
