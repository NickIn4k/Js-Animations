// Tutorial e codice presente su più repository GitHub, siti web e canali YouTube 
// di proprietà dei rispettivi autori. 

(() => {
    // Oggetti HTML (canvas e contesto 2D)
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d', { alpha: true });

    // Scaling
    function resize() {
        const dpr = Math.max(1, window.devicePixelRatio || 1);
        canvas.width = Math.round(innerWidth * dpr);
        canvas.height = Math.round(innerHeight * dpr);
        canvas.style.width = innerWidth + 'px';
        canvas.style.height = innerHeight + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    addEventListener('resize', resize);
    resize();

    // ----- parametri -----
    const POINTS = 220;         // quanti raggi/linee per ogni cuore
    const DURATION = 1000;      // durata animazione per ogni linea (ms)
    const STAGGER = 6;          // ms tra un raggio e il successivo
    const LINE_WIDTH = 2.2;
    const SPARKLES = true;
    const SPARKLES_COUNT = 8;
    const BASE_SCALE_MIN = 5;  // scala minima

    // tempo dopo il quale un'animazione viene forzatamente rimossa (ms)
    const FORCE_REMOVE_MS = 5000;

    // durata della dissolvenza finale (ms)
    const FADE_DURATION = 800;

    // colore corrente (in hue)
    let currentHue = Math.floor(Math.random() * 360);
    function currentColor(h){ 
        return `hsl(${h} 85% 55%)`; 
    }

    // sceglie il prossimo hue in modo casuale ma distante dall'attuale
    function pickNextHue() {
        currentHue = (currentHue + 70 + Math.floor(Math.random() * 140)) % 360; 
    }

    // equazione goniometrica e parametrica del cuore
    // t va da 0 a 2*PI
    function heartPoint(t, scale) {
        const sinT = Math.sin(t), cosT = Math.cos(t);
        const x = 16 * Math.pow(sinT, 3);
        const y = -(13 * cosT - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t));
        return { x: x * scale, y: y * scale };
    }

    // animazione di ease out
    function easeOutCubic(t) { 
        return 1 - Math.pow(1 - t, 3); 
    }

    // clamp: limita un valore tra a e b
    function clamp(v, a=0, b=1) { 
        return Math.max(a, Math.min(b, v)); 
    }

    // calcolo bounds per evitare tagli del cuore
    function heartBounds(scale) {
        let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
        const steps = 360;

        for (let i=0;i<steps;i++){
            const t = (i/steps)*Math.PI*2;
            const p = heartPoint(t, scale);

            // aggiornamento bounds
            if (p.x < minX) 
                minX = p.x;

            if (p.x > maxX) 
                maxX = p.x;

            if (p.y < minY) 
                minY = p.y;

            if (p.y > maxY) 
                maxY = p.y;
        }
        
        // ritornare anche larghezza e altezza
        return { 
            minX, 
            maxX, 
            minY, 
            maxY, 
            width: maxX-minX, 
            height: maxY-minY 
        };
    }

    // lista di animazioni attive (possono essere più di una)
    const animations = [];

    // crea una nuova animazione e la mette in animations[]
    function createAnimation(x, y) {
        const hueForThis = currentHue;
        pickNextHue();

        // calcolo scala in base alla dimensione della finestra
        const minSide = Math.min(innerWidth, innerHeight);
        const scale = Math.max(BASE_SCALE_MIN, Math.round(minSide / 70));
        const bounds = heartBounds(scale);
        const margin = 12;  // margine minimo dai bordi della finestra

        // aggiustamento posizione per evitare tagli
        if (y + bounds.maxY > innerHeight - margin) 
            y = (innerHeight - margin) - bounds.maxY;

        if (y + bounds.minY < margin) 
            y = margin - bounds.minY;

        if (x + bounds.maxX > innerWidth - margin) 
            x = (innerWidth - margin) - bounds.maxX;

        if (x + bounds.minX < margin) 
            x = margin - bounds.minX;

        // calcolo punti del cuore
        const pts = [];
        for (let i = 0; i < POINTS; i++) {
            const t = (i / POINTS) * Math.PI * 2;
            const p = heartPoint(t, scale);
            pts.push({ x: x + p.x, y: y + p.y });
        }

        // creazione linee dell'animazione
        const now = performance.now();
        const killAt = now + FORCE_REMOVE_MS;
        const sx = x, sy = y;
        const color = currentColor(hueForThis);

        // array di linee
        const lines = pts.map((pt, i) => ({
            tx: pt.x, ty: pt.y,
            sx: sx, sy: sy,
            color: color,
            delay: i * STAGGER,
            duration: DURATION + (Math.random() * 260 - 130),
            done: false,
            wobble: 18 + Math.random() * 40,
            phase: Math.random() * Math.PI * 2,
            freq: 1.8 + Math.random() * 2.2
        }));

        // crea l'oggetto animazione
        const anim = {
            id: Math.random().toString(36).slice(2,9),
            start: now,
            killAt,
            x,y, scale, color, lines,
            particles: [],
            finished: false,
            fadeOut: false,
            fadeStart: 0
        };

        // aggiungi alla lista animazioni
        animations.push(anim);
        if (!running) {
            running = true;
            requestAnimationFrame(loop);
        }
    }

    // animazione principale
    let running = false;

    function loop(now) {
        // pulizia canvas
        ctx.clearRect(0,0,canvas.width, canvas.height);
        ctx.fillStyle = '#000';

        // sfondo semi-trasparente per effetto scia
        ctx.fillRect(0,0,innerWidth, innerHeight);
        ctx.globalCompositeOperation = 'lighter';
        // rotondità linee
        ctx.lineCap = 'round';

        // ai = animation index
        for (let ai = 0; ai < animations.length; ai++) {
            const anim = animations[ai];
            const elapsed = now - anim.start;

            // gestione dissolvenza finale
            let fadeAlpha = 1;
            let shrink = 1;

            // avvio dissolvenza
            if (now >= anim.killAt && !anim.fadeOut) {
                anim.fadeOut = true;
                anim.fadeStart = now;
            }

            // processo dissolvenza
            if (anim.fadeOut) {
                const fadeProgress = clamp((now - anim.fadeStart) / FADE_DURATION); // clamp simula da 0 a 1
                fadeAlpha = 1 - fadeProgress;
                shrink = 1 - 0.18 * fadeProgress;

                if (fadeProgress >= 1)
                    anim.toRemove = true;
            }

            // disegno linee
            ctx.save();
            ctx.globalAlpha = fadeAlpha;

            for (let i = 0; i < anim.lines.length; i++) {
                // singola linea
                const L = anim.lines[i];
                const localElapsed = elapsed - L.delay;

                // linea non ancora iniziata
                if (localElapsed <= 0) 
                    continue;

                // progresso linea => effettiva animazione
                const prog = clamp(localElapsed / L.duration);
                const e = easeOutCubic(prog);

                // posizione corrente con oscillazione (wobble)
                const sinTerm = Math.sin(e * Math.PI * 2 * L.freq + L.phase);
                const cx = L.sx + (L.tx - L.sx) * e * shrink + sinTerm * L.wobble * (1 - e) * shrink;
                const cy = L.sy + (L.ty - L.sy) * e * shrink;

                // disegno linea e la sposto verso il punto calcolato
                ctx.beginPath();
                ctx.moveTo(L.sx, L.sy);

                const mx = L.sx + (cx - L.sx) * 0.5;
                const my = L.sy + (cy - L.sy) * 0.5 - 18 * (1 - e);
                ctx.quadraticCurveTo(mx, my, cx, cy);

                const lw = LINE_WIDTH + (2.2 * (1 - Math.abs(0.5 - e)));
                ctx.lineWidth = lw;
                ctx.strokeStyle = L.color;

                ctx.stroke();

                // se l'animazione è completa, segnarla come done
                if (prog >= 1 && !L.done) {
                    L.done = true;
                    // creare particelle sparkle => lista anim.particles
                    if (SPARKLES) {
                        for (let s = 0; s < SPARKLES_COUNT; s++){
                            // direzione casuale
                            const ang = Math.atan2(L.ty - L.sy, L.tx - L.sx) + (Math.random() - 0.5) * 2.2;
                            const speed = 0.8 + Math.random() * 2.2;

                            // aggiungi particella
                            anim.particles.push({
                                x: L.tx, y: L.ty,
                                vx: Math.cos(ang) * speed,
                                vy: Math.sin(ang) * speed,
                                life: 420 + Math.random() * 520,
                                born: now, color: L.color,
                                size: 1 + Math.random() * 2.2
                            });
                        }
                    }
                }
            }

            // disegno particelle
            for (let k = anim.particles.length - 1; k >= 0; k--) {
                // singola particella
                const p = anim.particles[k];
                const age = now - p.born;
                
                // se è "morta", rimuovila
                if (age > p.life) {
                    anim.particles.splice(k,1); 
                    continue; 
                }

                // spostamento
                p.x += p.vx; 
                p.y += p.vy;

                // alpha in base all'età
                const alpha = 1 - (age / p.life);
                ctx.globalAlpha = alpha * fadeAlpha;
                ctx.beginPath();

                // disegno particella
                ctx.fillStyle = p.color;
                ctx.arc(p.x, p.y, p.size, 0, Math.PI*2);
                ctx.fill();

                // reset alpha
                ctx.globalAlpha = fadeAlpha;
            }

            // controllo se l'animazione è finita
            const allDone = anim.lines.every(l => l.done);

            if (allDone && anim.particles.length === 0) 
                anim.finished = true;

            ctx.restore();
        }

        // rimozione animazioni finite
        ctx.globalCompositeOperation = 'source-over';

        // scorrere all'indietro per evitare problemi con splice
        for (let i = animations.length - 1; i >= 0; i--) 
            if (animations[i].toRemove) 
                animations.splice(i,1);
        
        // continua il loop se ci sono animazioni attive
        if (animations.length > 0) 
            requestAnimationFrame(loop);
        else 
            running = false;
    }

    // gestione click/tap
    // return di un array associativo {x,y}
    function getPointer(evt) {
        if (evt.touches && evt.touches[0]) 
            return { 
                x: evt.touches[0].clientX, 
                y: evt.touches[0].clientY 
            };
        else 
            return { 
                x: evt.clientX, 
                y: evt.clientY 
            };
    }

    // gestione evento
    function handleClick(evt) {
        const p = getPointer(evt);
        createAnimation(p.x, p.y);
    }

    // Event listeners
    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('touchstart', (e) => { e.preventDefault(); handleClick(e); }, { passive: false });
})();