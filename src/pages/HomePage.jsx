import { collection, orderBy, query, limit, startAfter, getDocs } from 'firebase/firestore';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../../firebase.config';
import './fade.css';

const getConfessionStyle = (confession, index) => {
    const seedText = confession.id || `${index}-${confession.text}`;
    let seed = 0;
    for (let i = 0; i < seedText.length; i += 1) {
        seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
    }

    const random = (offset) => {
        let value = (seed ^ Math.imul(offset + 1, 0x9e3779b1)) >>> 0;
        value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
        value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
        value = (value ^ (value >>> 16)) >>> 0;
        return value / 4294967296;
    };

    return {
        '--confession-x': `${5 + random(1) * 90}%`,
        '--confession-y': `${10 + random(2) * 78}%`,
        '--confession-rotation': `${(random(3) - 0.5) * 8}deg`,
        '--confession-duration': `${11 + random(4) * 10}s`,
        '--confession-delay': `-${random(5) * 12}s`,
        '--confession-size': `${18 + random(6) * 12}px`,
    };
};

const HomePage = () => {
    const [confessions, setConfessions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [lastDoc, setLastDoc] = useState(null);
    const [hasMore, setHasMore] = useState(true);
    const pageSize = 16;

    const loaderRef = useRef(null);
    const isLoadingRef = useRef(false);

    const loadConfessions = useCallback(async (isFirstLoad = false) => {
        if (isLoadingRef.current || (!isFirstLoad && (!hasMore || !lastDoc))) return;

        isLoadingRef.current = true;
        setLoading(true);

        try {
            const q = isFirstLoad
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
            const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

            if (isFirstLoad) {
                setConfessions(items);
            } else {
                setConfessions((prev) => [...prev, ...items]);
            }

            if (snap.docs.length < pageSize) {
                setHasMore(false);
            }

            setLastDoc(snap.docs[snap.docs.length - 1] || null);
        } catch (error) {
            console.error('Unable to load confessions:', error);
            setHasMore(false);
        } finally {
            isLoadingRef.current = false;
            setLoading(false);
        }
    }, [hasMore, lastDoc]);

    useEffect(() => {
        loadConfessions(true);
        // Initial page load only; pagination state changes must not restart it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Infinite scroll observer
    useEffect(() => {
        const loader = loaderRef.current;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && !loading) {
                    loadConfessions(false);
                }
            },
            { threshold: 1 }
        );

        if (loader) {
            observer.observe(loader);
        }

        return () => {
            if (loader) {
                observer.unobserve(loader);
            }
        };
    }, [loading, loadConfessions]);

    return (
        <main className="home-page">
            <section
                className="confession-stage"
                aria-label="Latest confessions"
                style={{ '--extra-height': `${Math.max(0, confessions.length - pageSize) * 46}px` }}
            >
                <h1 className="visually-hidden">Latest Confessions</h1>
                {confessions.map((confession, index) => (
                    <p
                        key={confession.id}
                        className="floating-confession"
                        style={getConfessionStyle(confession, index)}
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

            {/* Loader for infinite scroll trigger */}
            {hasMore && (
                <div ref={loaderRef} className="confession-loader" aria-live="polite">
                    {loading && confessions.length > 0 && <p>Loading more...</p>}
                </div>
            )}

            {!hasMore && (
                <p className="confession-end">You’ve read what’s here for now.</p>
            )}
        </main>
    );
};

export default HomePage;
