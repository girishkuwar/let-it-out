import { collection, orderBy, query, limit, startAfter, getDocs } from 'firebase/firestore';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../../firebase.config';
import './fade.css';

const createRandom = (seedText) => {
    let seed = 0;
    for (let i = 0; i < seedText.length; i += 1) {
        seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
    }

    return () => {
        seed += 0x6d2b79f5;
        let value = seed;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
};

const getConfessionStyles = (confessions, cycle, stageWidth, stageHeight) => {
    const isMobile = stageWidth <= 640;
    const boxWidth = isMobile ? Math.min(190, stageWidth * 0.38) : Math.min(250, stageWidth * 0.24);
    const gap = isMobile ? 20 : 28;
    const placed = [];
    const styles = Array(confessions.length);

    const entries = confessions.map((confession, index) => {
        const random = createRandom(`${cycle}-${confession.id || confession.text}`);
        const fontSize = (isMobile ? 16 : 18) + random() * (isMobile ? 9 : 12);
        const charactersPerLine = Math.max(8, boxWidth / (fontSize * 0.52));
        const lineCount = Math.min(5, Math.max(1, Math.ceil((confession.text || '').length / charactersPerLine)));
        const textWidth = Math.min(boxWidth, Math.max(54, Math.min((confession.text || '').length, charactersPerLine) * fontSize * 0.52));
        const textHeight = Math.min(fontSize * 5.2, lineCount * fontSize * 1.12);

        return { confession, index, random, fontSize, textWidth, textHeight };
    }).sort((a, b) => (b.textWidth * b.textHeight) - (a.textWidth * a.textHeight));

    entries.forEach(({ index, random, fontSize, textWidth, textHeight }) => {
        const halfWidth = textWidth / 2;
        const halfHeight = textHeight / 2;
        const availableWidth = Math.max(1, stageWidth - textWidth);
        const availableHeight = Math.max(1, stageHeight - textHeight);
        let bestPosition = null;
        let lowestOverlap = Infinity;

        for (let attempt = 0; attempt < 180; attempt += 1) {
            const x = halfWidth + random() * availableWidth;
            const y = halfHeight + random() * availableHeight;
            let overlap = 0;

            for (const other of placed) {
                const overlapX = Math.max(0, (textWidth + other.width) / 2 + gap - Math.abs(x - other.x));
                const overlapY = Math.max(0, (textHeight + other.height) / 2 + gap - Math.abs(y - other.y));
                overlap += overlapX * overlapY;
            }

            if (overlap < lowestOverlap) {
                bestPosition = { x, y };
                lowestOverlap = overlap;
            }

            if (overlap === 0) break;
        }

        const { x, y } = bestPosition || { x: stageWidth / 2, y: stageHeight / 2 };
        placed.push({ x, y, width: textWidth, height: textHeight });
        styles[index] = {
            '--confession-x': `${(x / stageWidth) * 100}%`,
            '--confession-y': `${(y / stageHeight) * 100}%`,
            '--confession-rotation': `${(random() - 0.5) * 8}deg`,
            '--confession-duration': `${11 + random() * 10}s`,
            '--confession-delay': `-${random() * 12}s`,
            '--confession-size': `${fontSize}px`,
        };
    });

    return styles;
};

const HomePage = () => {
    const [confessions, setConfessions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [lastDoc, setLastDoc] = useState(null);
    const [restartAtFirstPage, setRestartAtFirstPage] = useState(false);
    const [cycle, setCycle] = useState(0);
    const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
    const pageSize = 16;

    const isLoadingRef = useRef(false);
    const stageRef = useRef(null);

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return undefined;

        const resizeObserver = new ResizeObserver(([entry]) => {
            setStageSize({
                width: entry.contentRect.width,
                height: entry.contentRect.height,
            });
        });

        resizeObserver.observe(stage);
        return () => resizeObserver.disconnect();
    }, []);

    const confessionStyles = useMemo(
        () => getConfessionStyles(
            confessions,
            cycle,
            stageSize.width || window.innerWidth,
            stageSize.height || Math.max(420, window.innerHeight - 250)
        ),
        [confessions, cycle, stageSize]
    );

    const loadConfessions = useCallback(async (startFromFirstPage = false) => {
        if (isLoadingRef.current) return;

        isLoadingRef.current = true;
        setLoading(true);

        try {
            const q = startFromFirstPage || !lastDoc
                ? query(
                    collection(db, "confessions"),
                    orderBy("createdAt", "desc"),
                    limit(pageSize)
                )
                : query(
                    collection(db, "confessions"),
                    orderBy("createdAt", "desc"),
                    startAfter(lastDoc),
                    limit(pageSize)
                );

            const snap = await getDocs(q);
            let pageDocs = snap.docs;

            // If we reach the end of the collection, wrap to its first page.
            if (!startFromFirstPage && pageDocs.length === 0) {
                const firstPage = await getDocs(query(
                    collection(db, "confessions"),
                    orderBy("createdAt", "desc"),
                    limit(pageSize)
                ));
                pageDocs = firstPage.docs;
            }

            const items = pageDocs.map((d) => ({ id: d.id, ...d.data() }));

            setConfessions(items);
            setLastDoc(pageDocs[pageDocs.length - 1] || null);
            setRestartAtFirstPage(pageDocs.length < pageSize);
            setCycle((currentCycle) => currentCycle + 1);
        } catch (error) {
            console.error('Unable to load confessions:', error);
        } finally {
            isLoadingRef.current = false;
            setLoading(false);
        }
    }, [lastDoc, pageSize]);

    useEffect(() => {
        loadConfessions(true);
        // Initial page load only; pagination state changes must not restart it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <main className="home-page">
            <section
                ref={stageRef}
                className="confession-stage"
                aria-label="Latest confessions"
            >
                <h1 className="visually-hidden">Latest Confessions</h1>
                {confessions.map((confession, index) => (
                    <p
                        key={`${cycle}-${confession.id}`}
                        className="floating-confession"
                        style={confessionStyles[index]}
                        title={confession.text}
                    >
                        {confession.text}
                    </p>
                ))}

                {loading && confessions.length === 0 && (
                    <p className="confession-status">Gathering words...</p>
                )}
                {confessions.length === 0 && !loading && (
                    <p className="confession-status">Be the first to let it out.</p>
                )}
            </section>

            <div className="confession-controls">
                <button
                    className="confession-refresh"
                    type="button"
                    onClick={() => loadConfessions(restartAtFirstPage)}
                    disabled={loading}
                >
                    <span className={loading ? 'refresh-icon is-refreshing' : 'refresh-icon'} aria-hidden="true">↻</span>
                    {loading ? 'Gathering confessions...' : 'Refresh confessions'}
                </button>
                <p className="confession-hint" aria-live="polite">
                    {restartAtFirstPage && confessions.length > 0
                        ? 'You’ve seen them all. Refresh to start again.'
                        : 'A new set is waiting whenever you are.'}
                </p>
            </div>
        </main>
    );
};

export default HomePage;
