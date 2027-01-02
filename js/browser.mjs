// Generated from Pele 3a2f075ee0c3d914f0fad3545fc0f193693975ac under LICENSE.pele. See tools/browser-host.mjs and tools/browser-zoom.patch.

function windowOf(element) {
    return element.ownerDocument?.defaultView ?? globalThis;
}
function room(element, style) {
    const width = element.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
    return width > 0 ? width : 0;
}

function frame(natural, box, scale, x, y) {
    const width = box.width / scale;
    const height = box.height / scale;
    const within = (at, view, whole)=>view >= whole ? Math.min(Math.max(at, whole - view), 0) : Math.min(Math.max(at, 0), whole - view);
    return {
        x: within(x, width, natural.width),
        y: within(y, height, natural.height),
        width,
        height
    };
}
const STEP = 1.25;
const PAN = 48;
const GAP = 4;
const BAR_STYLE = '--_bg:var(--pele-bg,#fff);--_fg:var(--pele-fg,#1f1f1f);--_b:var(--pele-border,#8a8a8a);' + 'position:absolute;top:var(--pele-zoom-top,8px);right:var(--pele-zoom-right,8px);' + 'bottom:var(--pele-zoom-bottom,auto);left:var(--pele-zoom-left,auto);display:flex;flex-direction:column;gap:2px;padding:2px;' + 'width:auto;max-width:none;border:1px solid var(--_b);border-radius:var(--pele-radius,4px);background:var(--_bg);color:var(--_fg);line-height:0';
const BUTTON_STYLE = 'appearance:none;display:grid;place-items:center;width:24px;height:24px;margin:0;padding:0;border:0;' + 'border-radius:calc(var(--pele-radius,4px) - 1px);background:transparent;color:inherit;font:inherit;cursor:var(--pele-zoom-cursor,pointer)';
const ICONS = {
    zoomIn: 'M5 12h14M12 5v14',
    zoomOut: 'M5 12h14',
    reset: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5'
};
const LABELS = {
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    reset: 'Reset zoom'
};
export function enableZoom(element, options = {}) {
    return zoomWith(element, options, true);
}
function zoomWith(element, options, observe) {
    let svg = null;
    let natural = {
        x: 0,
        y: 0,
        width: 0,
        height: 0
    };
    let displayed = null;
    let rest = {
        width: 0,
        height: 0
    };
    let box = {
        width: 0,
        height: 0
    };
    let roomy = false;
    let bleed = '';
    let restStyle = {
        width: '',
        height: '',
        maxWidth: '',
        margin: '',
        display: ''
    };
    let cleared = null;
    let scale = 0;
    let x = 0;
    let y = 0;
    let watched = '';
    let disposed = false;
    const view = ()=>windowOf(element);
    const fit = ()=>natural.width > 0 && rest.width > 0 ? rest.width / natural.width : 1;
    const most = ()=>Math.max(fit(), options.maxScale ?? 3);
    const zoomable = ()=>svg !== null && natural.width > 0 && (options.always === true || fit() < 0.999);
    const measure = ()=>{
        if (!svg || scale !== 0) return;
        const at = svg.getBoundingClientRect();
        rest = {
            width: at.width,
            height: at.height
        };
        const style = view().getComputedStyle(element);
        const padding = [
            'top',
            'right',
            'bottom',
            'left'
        ].map((side)=>parseFloat(style.getPropertyValue(`padding-${side}`)) || 0);
        box = {
            width: Math.max(rest.width + padding[1] + padding[3], element.clientWidth),
            height: Math.max(rest.height + padding[0] + padding[2], element.clientHeight)
        };
        roomy = box.width > rest.width + 1 || box.height > rest.height + 1;
        if (!roomy) box = rest;
        bleed = padding.map((value)=>`${-value}px`).join(' ');
    };
    let bar;
    const buttons = {};
    let positioned = false;
    let following;
    const dock = ()=>{
        if (!bar || !following) return;
        if (!element.isConnected) {
            follow(false);
            return;
        }
        bar.style.translate = '';
        const viewport = following.visualViewport;
        let top = viewport?.offsetTop ?? 0;
        let bottom = top + (viewport?.height ?? following.innerHeight);
        const bounds = element.getBoundingClientRect();
        const k = bounds.height / element.offsetHeight;
        if (!(k > 0) || !Number.isFinite(k)) return;
        for(let node = element; node; node = node.parentElement){
            if (!node.offsetHeight || node !== element && following.getComputedStyle(node).overflowY === 'visible') continue;
            const rect = node.getBoundingClientRect();
            const factor = rect.height / node.offsetHeight;
            const edge = rect.top + node.clientTop * factor;
            top = Math.max(top, edge);
            bottom = Math.min(bottom, edge + node.clientHeight * factor);
        }
        const at = bar.getBoundingClientRect();
        if (bottom - top < at.height) return;
        const gap = Math.min(8 * k, (bottom - top - at.height) / 2);
        const target = Math.max(top + gap, Math.min(at.top, bottom - at.height - gap));
        if (target !== at.top) bar.style.translate = `0 ${(target - at.top) / k}px`;
    };
    const follow = (active)=>{
        const next = active ? view() : undefined;
        if (following !== next) {
            following?.removeEventListener('scroll', dock, true);
            following?.removeEventListener('resize', dock);
            following?.visualViewport?.removeEventListener('scroll', dock);
            following?.visualViewport?.removeEventListener('resize', dock);
            following = next;
            following?.addEventListener('scroll', dock, true);
            following?.addEventListener('resize', dock);
            following?.visualViewport?.addEventListener('scroll', dock);
            following?.visualViewport?.addEventListener('resize', dock);
        }
        if (active) dock();
        else if (bar) bar.style.translate = '';
    };
    const offer = ()=>{
        if (options.controls === false) return;
        const can = zoomable();
        if (!bar) {
            if (!can) return;
            const doc = element.ownerDocument;
            bar = doc.createElement('div');
            bar.className = 'pele pele-zoom';
            bar.setAttribute('style', BAR_STYLE);
            const act = {
                zoomIn: ()=>show((scale || fit()) * STEP * STEP),
                zoomOut: ()=>show((scale || fit()) / (STEP * STEP)),
                reset: ()=>settle()
            };
            for (const name of [
                'zoomIn',
                'zoomOut',
                'reset'
            ]){
                const button = doc.createElement('button');
                const label = options.labels?.[name] ?? LABELS[name];
                button.type = 'button';
                button.className = `pele-zoom-${name === 'zoomIn' ? 'in' : name === 'zoomOut' ? 'out' : 'reset'}`;
                button.setAttribute('style', BUTTON_STYLE);
                button.setAttribute('aria-label', label);
                button.title = label;
                button.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
                button.addEventListener('click', act[name]);
                buttons[name] = button;
                bar.append(button);
            }
        }
        if (can && !positioned && view().getComputedStyle(element).position === 'static') {
            element.style.position = 'relative';
            positioned = true;
        }
        if (can && bar.parentNode !== element) element.append(bar);
        const focused = bar.querySelector('button:focus');
        const short = element.clientHeight < 90;
        bar.style.flexDirection = short ? 'row' : 'column';
        bar.style.top = short ? 'var(--pele-zoom-top,clamp(0px,100% - 30px,8px))' : 'var(--pele-zoom-top,8px)';
        bar.style.maxHeight = '100%';
        bar.style.maxWidth = '100%';
        bar.style.boxSizing = 'border-box';
        bar.style.overflow = 'clip';
        bar.hidden = !can;
        bar.style.display = can ? 'flex' : 'none';
        const dim = (button, off)=>{
            if (!button) return;
            button.disabled = off;
            button.style.opacity = off ? '0.35' : '';
            button.style.cursor = off ? 'default' : 'var(--pele-zoom-cursor,pointer)';
        };
        dim(buttons.zoomIn, (scale || fit()) >= most() * 0.999);
        dim(buttons.zoomOut, scale === 0);
        if (buttons.reset) buttons.reset.style.display = scale === 0 ? 'none' : 'grid';
        follow(can && scale !== 0);
        if (can && focused && (focused.disabled || focused.style.display === 'none')) {
            const target = [
                buttons.zoomIn,
                buttons.zoomOut
            ].find((button)=>button && !button.disabled);
            (target ?? svg)?.focus({
                preventScroll: true
            });
        }
    };
    const ours = (event)=>bar !== undefined && event.target instanceof view().Node && bar.contains(event.target);
    const restore = ()=>{
        if (!svg) return;
        unclear();
        svg.style.width = restStyle.width;
        svg.style.height = restStyle.height;
        svg.style.maxWidth = restStyle.maxWidth;
        svg.style.margin = restStyle.margin;
        svg.style.display = restStyle.display;
    };
    const settle = ()=>{
        if (!svg) return;
        restore();
        scale = 0;
        svg.setAttribute('viewBox', `${natural.x} ${natural.y} ${natural.width} ${natural.height}`);
        displayed = null;
        svg.style.cursor = '';
        svg.style.userSelect = '';
        measure();
        svg.style.touchAction = zoomable() ? 'pan-y' : '';
        if (zoomable()) svg.setAttribute('tabindex', '0');
        else svg.removeAttribute('tabindex');
        take(zoomable());
        offer();
        clear();
    };
    const clear = ()=>{
        if (!svg || !bar || bar.hidden) return;
        const at = bar.getBoundingClientRect();
        const hidden = [
            ...svg.querySelectorAll('text')
        ].some((text)=>{
            const r = text.getBoundingClientRect();
            return r.right > at.left && r.left < at.right && r.bottom > at.top && r.top < at.bottom;
        });
        const drawing = svg.getBoundingClientRect();
        const end = at.left - GAP;
        if (!hidden || drawing.right - end >= drawing.width / 2) return;
        const outer = element.getBoundingClientRect();
        const k = element.offsetWidth > 0 ? outer.width / element.offsetWidth : 1;
        const padding = parseFloat(view().getComputedStyle(element).paddingRight) || 0;
        const edge = outer.left + (element.clientLeft + element.clientWidth - padding) * k;
        const before = [
            svg.style.maxWidth,
            svg.style.marginRight
        ];
        svg.style.maxWidth = `${(end - drawing.left) / k}px`;
        svg.style.marginRight = `${Math.max(edge - end, 0) / k}px`;
        cleared = {
            before,
            after: [
                svg.style.maxWidth,
                svg.style.marginRight
            ]
        };
        if (svg.getBoundingClientRect().right > end + 1) unclear();
        measure();
    };
    const unclear = ()=>{
        if (!svg || !cleared) return;
        if (svg.style.maxWidth === cleared.after[0]) svg.style.maxWidth = cleared.before[0];
        if (svg.style.marginRight === cleared.after[1]) svg.style.marginRight = cleared.before[1];
        cleared = null;
    };
    const show = (next, clientX, clientY)=>{
        if (!svg) return;
        if (scale === 0) measure();
        if (!zoomable()) return;
        const from = scale || fit();
        const to = Math.min(Math.max(next, fit()), most());
        if (to <= fit() * 1.001) {
            settle();
            return;
        }
        const before = svg.getBoundingClientRect();
        const atX = clientX ?? before.left + before.width / 2;
        const atY = clientY ?? before.top + before.height / 2;
        const pointX = (scale ? x : 0) + (atX - before.left) / from;
        const pointY = (scale ? y : 0) + (atY - before.top) / from;
        scale = to;
        let after = before;
        if (roomy) {
            svg.style.maxWidth = 'none';
            svg.style.margin = bleed;
            svg.style.display = 'block';
            svg.style.width = `${box.width}px`;
            svg.style.height = `${box.height}px`;
            after = svg.getBoundingClientRect();
        }
        place(pointX - (atX - after.left) / scale, pointY - (atY - after.top) / scale);
        svg.style.cursor = 'grab';
        svg.style.userSelect = 'none';
        svg.style.touchAction = 'none';
        offer();
    };
    const place = (toX, toY)=>{
        if (!svg) return;
        const shown = frame(natural, box, scale, toX, toY);
        x = shown.x;
        y = shown.y;
        displayed = `${natural.x + x} ${natural.y + y} ${shown.width} ${shown.height}`;
        svg.setAttribute('viewBox', displayed);
    };
    const move = (dx, dy)=>{
        if (scale !== 0) place(x - dx / scale, y - dy / scale);
    };
    const resized = ()=>{
        if (disposed) return;
        watch();
        if (scale !== 0 && bar && !bar.hidden && following !== view()) follow(true);
        const size = `${element.clientWidth}x${element.clientHeight}`;
        if (size === watched) return;
        watched = size;
        settle();
    };
    let observer;
    let observed;
    const watch = ()=>{
        if (!observe) return;
        const next = view();
        if (next === observed) return;
        observer?.disconnect();
        observed = next;
        observer = next.ResizeObserver ? new next.ResizeObserver(resized) : undefined;
        observer?.observe(element);
    };
    const refresh = ()=>{
        if (disposed) return;
        pointers.clear();
        dragged = false;
        pinch = travelled = gesture = 0;
        watch();
        if (scale !== 0) restore();
        else unclear();
        const first = element.firstElementChild;
        const ownCrop = svg === first && displayed !== null && svg?.getAttribute('viewBox') === displayed;
        svg = first && first.localName === 'svg' ? first : null;
        scale = 0;
        if (!svg) {
            follow(false);
            bar?.remove();
            take(false);
            return;
        }
        if (!ownCrop) {
            const box = svg.viewBox?.baseVal;
            natural = box && box.width > 0 && box.height > 0 ? {
                x: box.x,
                y: box.y,
                width: box.width,
                height: box.height
            } : {
                x: 0,
                y: 0,
                width: Number(svg.getAttribute('width')) || 0,
                height: Number(svg.getAttribute('height')) || 0
            };
        }
        restStyle = {
            width: svg.style.width,
            height: svg.style.height,
            maxWidth: svg.style.maxWidth,
            margin: svg.style.margin,
            display: svg.style.display
        };
        settle();
    };
    const pointers = new Map();
    let dragged = false;
    let travelled = 0;
    let pinch = 0;
    const spread = ()=>{
        const [a, b] = [
            ...pointers.values()
        ];
        return {
            distance: Math.hypot(a.x - b.x, a.y - b.y),
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2
        };
    };
    const onPress = ()=>{
        dragged = false;
    };
    const onPointerDown = (event)=>{
        if (!zoomable() || ours(event) || event.pointerType === 'mouse' && event.button !== 0) return;
        pointers.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY
        });
        travelled = 0;
        if (pointers.size === 2) pinch = spread().distance;
        if (pointers.size === 2 || scale !== 0) {
            const target = event.target instanceof view().Element && svg?.contains(event.target) ? event.target : element;
            target.setPointerCapture?.(event.pointerId);
            if (svg) svg.style.cursor = 'grabbing';
        }
    };
    const onPointerMove = (event)=>{
        const last = pointers.get(event.pointerId);
        if (!last) return;
        if (pointers.size === 2) {
            const before = spread();
            pointers.set(event.pointerId, {
                x: event.clientX,
                y: event.clientY
            });
            const now = spread();
            if (pinch > 0 && now.distance > 0) show((scale || fit()) * (now.distance / before.distance), now.x, now.y);
            move(now.x - before.x, now.y - before.y);
            dragged = true;
            return;
        }
        pointers.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY
        });
        if (scale === 0) return;
        travelled += Math.abs(event.clientX - last.x) + Math.abs(event.clientY - last.y);
        if (travelled > 4) dragged = true;
        move(event.clientX - last.x, event.clientY - last.y);
    };
    const onPointerUp = (event)=>{
        if (!pointers.delete(event.pointerId)) return;
        pinch = 0;
        if (pointers.size === 0 && svg && scale !== 0) svg.style.cursor = 'grab';
    };
    const onClick = (event)=>{
        if (!dragged || event.detail === 0) return;
        dragged = false;
        event.preventDefault();
        event.stopPropagation();
    };
    const onWheel = (event)=>{
        if (!(event.ctrlKey || event.metaKey) || !zoomable()) return;
        event.preventDefault();
        if (scale === 0) measure();
        const turn = Math.min(Math.max(-event.deltaY, -24), 24);
        show((scale || fit()) * 2 ** (turn * 0.02), event.clientX, event.clientY);
    };
    const onDoubleClick = (event)=>{
        if (!zoomable() || ours(event)) return;
        event.preventDefault();
        if (scale !== 0) settle();
        else show(Math.max(1, fit() * 2), event.clientX, event.clientY);
    };
    const onKeyDown = (event)=>{
        if (!zoomable() || ours(event) || event.ctrlKey || event.metaKey || event.altKey) return;
        const key = event.key;
        if (key === '+' || key === '=') show((scale || fit()) * STEP);
        else if (key === '-') show((scale || fit()) / STEP);
        else if (scale === 0) return;
        else if (key === '0' || key === 'Escape') settle();
        else if (key === 'ArrowLeft') move(PAN, 0);
        else if (key === 'ArrowRight') move(-PAN, 0);
        else if (key === 'ArrowUp') move(0, PAN);
        else if (key === 'ArrowDown') move(0, -PAN);
        else return;
        event.preventDefault();
    };
    const onFocus = (event)=>{
        if (!svg || event.target !== svg) return;
        let visible = true;
        try {
            visible = svg.matches(':focus-visible');
        } catch  {}
        svg.style.outline = visible ? '' : 'none';
    };
    let gesture = 0;
    const onGestureStart = (event)=>{
        if (!zoomable()) return;
        event.preventDefault();
        if (scale === 0) measure();
        gesture = scale || fit();
    };
    const onGestureChange = (event)=>{
        if (gesture === 0) return;
        event.preventDefault();
        const { scale: by, clientX, clientY } = event;
        show(gesture * by, clientX, clientY);
    };
    const onGestureEnd = ()=>{
        gesture = 0;
    };
    const listeners = [
        [
            'pointerdown',
            onPress,
            {
                capture: true
            }
        ],
        [
            'pointerdown',
            onPointerDown
        ],
        [
            'pointermove',
            onPointerMove
        ],
        [
            'pointerup',
            onPointerUp
        ],
        [
            'pointercancel',
            onPointerUp
        ],
        [
            'click',
            onClick,
            {
                capture: true
            }
        ],
        [
            'dblclick',
            onDoubleClick
        ],
        [
            'keydown',
            onKeyDown
        ],
        [
            'focusin',
            onFocus
        ]
    ];
    for (const [type, listener, how] of listeners)element.addEventListener(type, listener, how);
    const gestures = [
        [
            'wheel',
            onWheel,
            {
                passive: false
            }
        ],
        [
            'gesturestart',
            onGestureStart,
            {
                passive: false
            }
        ],
        [
            'gesturechange',
            onGestureChange,
            {
                passive: false
            }
        ],
        [
            'gestureend',
            onGestureEnd,
            {
                passive: false
            }
        ]
    ];
    let taking = false;
    function take(on) {
        if (on === taking) return;
        taking = on;
        for (const [type, listener, how] of gestures){
            if (on) element.addEventListener(type, listener, how);
            else element.removeEventListener(type, listener, how);
        }
        if (!on) gesture = 0;
    }
    watched = `${element.clientWidth}x${element.clientHeight}`;
    refresh();
    return {
        get scale () {
            return scale || fit();
        },
        get fit () {
            return fit();
        },
        zoomBy (factor) {
            show((scale || fit()) * factor);
        },
        zoomTo (next) {
            show(next);
        },
        reset: settle,
        refresh,
        resized,
        destroy () {
            if (disposed) return;
            disposed = true;
            pointers.clear();
            settle();
            unclear();
            if (svg) {
                svg.style.touchAction = '';
                svg.removeAttribute('tabindex');
            }
            svg = null;
            bar?.remove();
            if (positioned) element.style.position = '';
            observer?.disconnect();
            take(false);
            for (const [type, listener, how] of listeners)element.removeEventListener(type, listener, how);
        }
    };
}

function fontsFor(style, drawing) {
    const own = drawing ? windowOf(drawing).getComputedStyle(drawing) : style;
    return {
        family: own.getPropertyValue('--pele-font').trim() || style.fontFamily || undefined,
        mono: own.getPropertyValue('--pele-font-mono').trim() || undefined
    };
}
function fontSets(element) {
    const sets = new Set([
        element.ownerDocument?.fonts,
        globalThis.document?.fonts
    ]);
    return [
        ...sets
    ].filter((fonts)=>fonts !== undefined);
}
const settling = new WeakMap();
function settled(fonts) {
    let done = settling.get(fonts);
    if (!done) {
        done = fonts.ready.then(()=>{
            settling.delete(fonts);
            forgetTextWidths();
        });
        settling.set(fonts, done);
    }
    return done;
}
const onFontsLoaded = new WeakMap();
function afterFonts(loading, diagram) {
    void Promise.all(loading.map(settled)).then(()=>{
        const handle = diagram.deref();
        if (handle) onFontsLoaded.get(handle)?.();
    });
}
const mounts = new WeakMap();
let mounted = 0;
const copy = Math.random().toString(36).slice(2, 7);
const OVER_STYLE = 'position:relative;height:1.3em;margin-top:-1.3em;line-height:1.3;font-size:0.8em;' + 'color:var(--pele-error,#e45756);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
const ALONE_STYLE = 'margin:0;font-size:0.8em;font-family:var(--pele-font-mono,monospace);' + 'color:var(--pele-error,#e45756);white-space:pre-wrap;';
function messageOf(error) {
    return error instanceof Error ? error.message : String(error);
}
function summary(message) {
    const lines = message.split('\n').filter((line)=>line.trim() !== '');
    return lines.length > 1 ? `${lines[0]} ${lines[lines.length - 1]}` : lines[0] ?? '';
}
function mountWith(engine, element, text, options = {}) {
    mounts.get(element)?.destroy();
    let source = text;
    let settings = options;
    let parsed = {};
    const parseModel = (next, { limit, maxEdges, config })=>{
        const inputs = {
            limit,
            maxEdges,
            config
        };
        const result = engine.parse(next, inputs);
        parsed = inputs;
        return result;
    };
    let model;
    let drawnModel;
    let current = false;
    let error;
    let natural;
    let shown;
    const idPrefix = `pele-${copy}-${++mounted}`;
    let fonts = {};
    let adapts;
    let drawnFor = -1;
    let stale = false;
    let waiting = false;
    let destroyed = false;
    let revision = 0;
    let committed = {
        fonts,
        natural,
        adapts,
        drawnFor
    };
    const commit = ()=>{
        committed = {
            fonts,
            natural,
            adapts,
            drawnFor
        };
    };
    const restore = ()=>{
        ({ fonts, natural, adapts, drawnFor } = committed);
        stale ||= natural === undefined;
    };
    const fit = (style, fresh)=>{
        const { onRender, onError, sanitize, ...rest } = settings;
        const base = {
            ...rest,
            idPrefix: rest.idPrefix ?? idPrefix,
            fontFamily: rest.fontFamily ?? fonts.family,
            fontFamilyMono: rest.fontFamilyMono ?? fonts.mono,
            maxWidth: undefined
        };
        if (fresh) {
            natural = engine.render(model, base);
            adapts = undefined;
        }
        const available = settings.maxWidth ?? room(element, style);
        drawnFor = available;
        if (natural.type === 'gantt' && available > 0 && available !== natural.width) {
            adapts = true;
            return engine.render(model, {
                ...base,
                maxWidth: available
            });
        }
        if (available > 0 && available < natural.width) {
            adapts ??= rest.outputLimit != null || engine.render(model, {
                ...base,
                maxWidth: 1
            }).svg !== natural.svg;
            if (adapts) return engine.render(model, {
                ...base,
                maxWidth: available
            });
        }
        return natural;
    };
    const put = (svg, started)=>{
        if (destroyed || revision !== started) return false;
        if (settings.sanitize) {
            const fragment = settings.sanitize(svg);
            if (destroyed || revision !== started) return false;
            element.replaceChildren(fragment);
        } else element.innerHTML = svg;
        return !destroyed && revision === started;
    };
    let errorElement;
    const mark = ()=>{
        const drawing = shown ? element.firstElementChild : null;
        if (drawing?.style) drawing.style.opacity = error === undefined ? '' : '0.4';
        if (error === undefined) {
            errorElement?.remove();
            errorElement = undefined;
            return;
        }
        const doc = element.ownerDocument;
        if (!doc) return;
        errorElement ??= doc.createElement('div');
        errorElement.className = 'pele pele-error';
        const message = messageOf(error);
        if (drawing) {
            errorElement.textContent = summary(message);
            errorElement.title = message;
            errorElement.setAttribute('style', OVER_STYLE);
            if (errorElement.parentNode !== element) element.append(errorElement);
        } else {
            errorElement.textContent = message;
            errorElement.removeAttribute('title');
            errorElement.setAttribute('style', ALONE_STYLE);
            element.replaceChildren(errorElement);
        }
    };
    const fail = (failure)=>{
        error = failure;
        mark();
        settings.onError?.(failure);
    };
    const awaitFonts = ()=>{
        if (waiting || destroyed) return;
        const loading = fontSets(element).filter((fonts)=>fonts.status === 'loading');
        if (loading.length === 0) return;
        waiting = true;
        afterFonts(loading, new WeakRef(handle));
    };
    const fontsLoaded = ()=>{
        waiting = false;
        stale = true;
        refresh();
    };
    const draw = (fresh, quiet = !fresh)=>{
        const started = revision;
        const style = windowOf(element).getComputedStyle(element);
        const drawing = element.firstElementChild ?? null;
        const before = {
            fonts,
            natural,
            adapts,
            drawnFor,
            stale
        };
        const abandon = ()=>{
            restore();
            stale ||= before.stale;
        };
        let next;
        try {
            if (fresh) {
                fonts = fontsFor(style, drawing);
                stale = element.isConnected === false;
            }
            next = fit(style, fresh);
            if (quiet && next.svg === shown?.svg) {
                if (fresh) drawnModel = model;
                commit();
                if (current && error !== undefined) {
                    error = undefined;
                    mark();
                }
                return;
            }
            if (!put(next.svg, started)) return abandon();
        } catch (failure) {
            if (destroyed || revision !== started) return abandon();
            ({ fonts, natural, adapts, drawnFor, stale } = before);
            throw failure;
        }
        if (fresh) drawnModel = model;
        if (fresh && !drawing && element.firstElementChild) {
            const seen = fontsFor(style, element.firstElementChild);
            if (seen.family !== fonts.family || seen.mono !== fonts.mono) {
                const first = {
                    fonts,
                    natural,
                    adapts,
                    drawnFor
                };
                fonts = seen;
                try {
                    const second = fit(style, true);
                    if (!put(second.svg, started)) return abandon();
                    next = second;
                } catch  {
                    if (destroyed || revision !== started) return abandon();
                    ({ fonts, natural, adapts, drawnFor } = first);
                }
            }
        }
        shown = next;
        commit();
        if (current) error = undefined;
        mark();
        zoomer?.refresh();
        awaitFonts();
        settings.onRender?.(next);
    };
    let zoomer;
    let zooming = false;
    const zoom = ()=>{
        if (destroyed) return;
        const wanted = settings.zoom ?? 'auto';
        if (wanted === zooming) return;
        zoomer?.destroy();
        zooming = wanted;
        zoomer = wanted === false ? undefined : zoomWith(element, typeof wanted === 'object' ? wanted : {
            always: wanted === true
        }, false);
    };
    const hidden = ()=>element.isConnected === false || !(element.clientWidth > 0);
    const waits = ()=>element.isConnected !== false && !(element.clientWidth > 0);
    const refresh = ()=>{
        if (destroyed) return;
        watch();
        if (!model || hidden()) return;
        const style = windowOf(element).getComputedStyle(element);
        const now = fontsFor(style, element.firstElementChild ?? null);
        try {
            if (stale || now.family !== fonts.family || now.mono !== fonts.mono) {
                draw(true, true);
            } else if (adapts !== false && settings.maxWidth === undefined) {
                const available = room(element, style);
                if (available !== drawnFor && available !== shown?.width) draw(false);
            }
        } catch (failure) {
            stale = false;
            if (current) error = failure;
            const rejected = model !== drawnModel;
            if (rejected) {
                model = drawnModel;
                current = false;
            }
            mark();
            const started = revision;
            settings.onError?.(failure);
            if (rejected && model && !destroyed && revision === started) {
                try {
                    draw(true, true);
                } catch  {
                    stale = false;
                }
            }
        }
        zoomer?.resized();
        awaitFonts();
    };
    let view;
    let observer;
    let frame;
    const cancelFrame = ()=>{
        if (frame !== undefined) view?.cancelAnimationFrame(frame);
        frame = undefined;
    };
    const watch = ()=>{
        const next = windowOf(element);
        if (next === view) return;
        observer?.disconnect();
        cancelFrame();
        view = next;
        observer = next.ResizeObserver ? new next.ResizeObserver(()=>{
            if (frame !== undefined) return;
            if (!next.requestAnimationFrame) return refresh();
            frame = next.requestAnimationFrame(()=>{
                frame = undefined;
                refresh();
            });
        }) : undefined;
        observer?.observe(element);
    };
    const handle = {
        get result () {
            return shown;
        },
        get source () {
            return source;
        },
        get error () {
            return error;
        },
        get zoom () {
            return zoomer;
        },
        update (next, nextOptions = settings) {
            if (destroyed) return;
            revision++;
            const reparse = !current || next !== source || nextOptions.limit !== parsed.limit || nextOptions.maxEdges !== parsed.maxEdges || nextOptions.config !== undefined || parsed.config !== undefined;
            source = next;
            settings = nextOptions;
            let nextModel = model;
            if (reparse) {
                try {
                    nextModel = parseModel(next, nextOptions);
                } catch (failure) {
                    model = drawnModel;
                    current = false;
                    restore();
                    fail(failure);
                    zoom();
                    return;
                }
            }
            const was = shown;
            model = nextModel;
            current = true;
            if (waits()) {
                stale = true;
                zoom();
                return;
            }
            try {
                draw(true);
            } catch (failure) {
                if (shown !== was) {
                    zoom();
                    throw failure;
                }
                model = drawnModel;
                current = false;
                restore();
                fail(failure);
            }
            zoom();
        },
        refresh,
        destroy () {
            destroyed = true;
            observer?.disconnect();
            observer = undefined;
            cancelFrame();
            view = undefined;
            zoomer?.destroy();
            onFontsLoaded.delete(handle);
            if (mounts.get(element) === handle) mounts.delete(element);
        }
    };
    mounts.set(element, handle);
    onFontsLoaded.set(handle, fontsLoaded);
    try {
        try {
            model = parseModel(text, options);
            if (destroyed) return handle;
            current = true;
            draw(true);
        } catch (failure) {
            if (shown || destroyed) throw failure;
            model = drawnModel;
            current = false;
            fail(failure);
        }
        zoom();
        if (!destroyed) watch();
        return handle;
    } catch (failure) {
        if (!destroyed) handle.destroy();
        throw failure;
    }
}
