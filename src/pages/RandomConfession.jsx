import React, { useState, useEffect } from "react";
import { db } from "../../firebase.config";
import { collection, getDocs } from "firebase/firestore";
import './RandomConfession.css';

export default function RandomConfession() {
  const [confessions, setConfessions] = useState([]);
  const [currentConfession, setCurrentConfession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const snapshot = await getDocs(collection(db, "confessions"));
        const data = snapshot.docs.map(doc => doc.data().text).filter(Boolean);
        setConfessions(data);

        if (data.length > 0) {
          setCurrentConfession(data[Math.floor(Math.random() * data.length)]);
        }
      } catch (fetchError) {
        console.error('Unable to load a random confession:', fetchError);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const getRandomConfession = () => {
    if (confessions.length > 0) {
      let newConfession;
      do {
        newConfession = confessions[Math.floor(Math.random() * confessions.length)];
      } while (newConfession === currentConfession && confessions.length > 1);
      setCurrentConfession(newConfession);
    }
  };

  return (
    <main className="random-page">
      <section className="random-panel">
        <p className="page-eyebrow">A voice from the wall</p>
        <h1 className="page-title">A little honesty.</h1>
        <p className="random-description">Take a moment with someone else’s words.</p>

        <div className="random-quote" aria-live="polite" aria-atomic="true">
          {loading && <p className="random-message">Finding a confession...</p>}
          {!loading && error && <p className="random-message">Couldn’t load a confession. Please try again later.</p>}
          {!loading && !error && currentConfession && (
            <p key={currentConfession} className="random-confession">“{currentConfession}”</p>
          )}
          {!loading && !error && !currentConfession && (
            <p className="random-message">There are no confessions yet.</p>
          )}
        </div>

        <button
          className="btn random-button"
          onClick={getRandomConfession}
          disabled={loading || confessions.length === 0}
        >
          Show me another
        </button>
      </section>
    </main>
  );
}
