import { highlights } from './highlights.js';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import garden from '../bagrut-471-472/dist/garden.webp';
import gate from '../bagrut-471-472/dist/gate.webp';
import '../bagrut-471-472/dist/garden-explanation.css';
import './styles.css';

const worksheets = Object.values(import.meta.glob('./content/*.json', { eager: true, import: 'default' }))
  .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
const progressKey = 'kidodo.worksheets.progress.v1';
const dateFormat = new Intl.DateTimeFormat('he-IL', { dateStyle: 'long', timeZone: 'UTC' });

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function routeFor(sheet, exercise) {
  return '#' + (sheet ? '/' + sheet.id + (exercise ? '/' + exercise.number : '') : '');
}

function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const update = () => setHash(location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return hash.slice(2).split('/');
}

function MathText({ text }) {
  return text.split('|').map((part, index) =>
    index % 2 ? <bdi dir="ltr" className="formula" key={index}>{part}</bdi> : part);
}

function Diagram({ diagram, active = [], title }) {
  const selected = new Set(active);
  return <svg className="diagram" viewBox="0 0 320 200" role="img" aria-label={title} dir="ltr">
    {diagram.edges.map(edge => {
      const [[x1, y1], [x2, y2]] = [...edge].map(point => diagram.points[point]);
      return <line key={edge} {...{ x1, y1, x2, y2 }} className={selected.has(edge) ? 'highlight' : ''} />;
    })}
    {diagram.right && <path d={`M ${diagram.right[0] - 11},${diagram.right[1]} v -11 h 11`} />}
    {Object.entries(diagram.points).map(([label, [x, y]]) =>
      <text key={label} x={x} y={y + (y > 130 ? 19 : -8)} textAnchor="middle">{label}</text>)}
    {diagram.marks?.map(([label, x, y]) => <text key={label} className="angle-label" x={x} y={y}>{label}</text>)}
  </svg>;
}

function RuleIllustration({ variant }) {
  if (!variant) return null;
  const example = {
    points: { A: [95, 26], B: [33, 161], C: [285, 161], D: [131, 161] },
    edges: ['AB', 'AC', 'AD', 'BD', 'DC']
  };
  if (variant === 'area') {
    example.edges = ['AB', 'AC', 'AD', 'BD', 'DC'];
    example.points.A = [131, 26];
    example.right = [131, 161];
  }
  return <Diagram diagram={example} active={variant === 'area' ? ['BD', 'DC'] : ['AD']}
    title={variant === 'area' ? 'שני משולשים בעלי גובה משותף' : 'חוצה זווית מקודקוד A אל נקודה D'} />;
}

function Rules({ sheet, current, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const isHighlights = current === 'highlights';
  const isOverview = isHighlights || current === 'all';
  const notes = highlights[sheet.id];
  const entries = isOverview ? Object.entries(sheet.rules) : [[current, sheet.rules[current]]];
  const title = isHighlights ? 'דגשים' : isOverview ? 'דף נוסחאות ומשפטים' : entries[0][1][0];
  return <dialog ref={dialog} className="rules" aria-labelledby="rules-title" onClose={onClose}>
    <div className="row spread">
      <h2 id="rules-title">{title}</h2>
      <button onClick={() => dialog.current.close()} aria-label="סגירה">✕</button>
    </div>
    {isHighlights && notes?.tips.length > 0 && <ul className="study-tips">
      {notes.tips.map(tip => <li key={tip}><MathText text={tip} /></li>)}
    </ul>}
    {entries.map(([id, [name, description, formula, illustration]]) => <section key={id}>
      {isOverview && <h3>{name}</h3>}
      <p>{description}</p>
      {formula && <p><MathText text={formula} /></p>}
      {isHighlights && notes?.examples[id] && <p className="rule-example">
        <strong>דוגמה</strong> <MathText text={notes.examples[id]} />
      </p>}
      {!isOverview && <RuleIllustration variant={illustration} />}
    </section>)}
  </dialog>;
}

function Celebration() {
  return <div className="burst" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => {
    const angle = i * Math.PI / 9;
    return <i key={i} style={{
      '--x': `${Math.cos(angle) * (66 + i % 4 * 14)}px`,
      '--y': `${Math.sin(angle) * (66 + i % 4 * 14)}px`,
      background: ['#ffd565', '#6ed2b1', '#b29ee8'][i % 3]
    }} />;
  })}</div>;
}

function Exercise({ sheet, exercise, complete, onComplete }) {
  const [mode, setMode] = useState('');
  const [revealed, setRevealed] = useState(0);
  const [focus, setFocus] = useState(-1);
  const [rule, setRule] = useState('');
  const [celebrate, setCelebrate] = useState(false);
  const index = sheet.exercises.indexOf(exercise);
  const next = sheet.exercises[index + 1];
  const active = mode === 'solution' ? exercise.steps[focus]?.[3] : [];
  function reveal(count) {
    setMode('solution');
    setRevealed(count);
    setFocus(count - 1);
  }
  return <>
    <div className="row spread chapter">
      <a href={routeFor(sheet)}>כל התרגילים</a>
      <button onClick={() => setRule('all')}>דף נוסחאות</button>
    </div>
    <div className="practice">
      <section className="surface question">
        <h2>תרגיל {exercise.number}</h2>
        {exercise.prompt.map(line => <p key={line}><MathText text={line} /></p>)}
        <div className="row practice-actions">
          <button aria-pressed={mode === 'think'} onClick={() => setMode('think')}>לחשוב</button>
          <button aria-pressed={mode === 'hint'} onClick={() => setMode('hint')}>רמז</button>
          <button aria-pressed={mode === 'solution'} onClick={() => reveal(Math.max(revealed, 1))}>הסבר</button>
        </div>
        {mode === 'think' && <textarea aria-label="מקום לטיוטה" autoFocus placeholder="מה נתון? מה אפשר להסיק ממנו?" />}
        {mode === 'hint' && <p className="hint"><MathText text={exercise.hint} /></p>}
      </section>
      {exercise.diagram && <section className="surface figure">
        <Diagram diagram={exercise.diagram} active={active} title={`שרטוט גאומטרי לתרגיל ${exercise.number}`} />
      </section>}
    </div>
    {mode === 'solution' && <section className="surface solution">
      <h2>{exercise.type === 'proof' ? 'הוכחה' : 'פתרון'}</h2>
      <table>
        <thead><tr><th scope="col">טענה</th><th scope="col">נימוק</th></tr></thead>
        <tbody>{exercise.steps.slice(0, revealed).map(([claim, reason, theorem], i) =>
          <tr key={i} className={i === focus ? 'focused' : ''}>
            <td>{exercise.diagram
              ? <button className="claim" aria-pressed={i === focus} onClick={() => setFocus(i)}><MathText text={claim} /></button>
              : <MathText text={claim} />}</td>
            <td><MathText text={reason} /> {theorem && <button className="theorem" onClick={() => setRule(theorem)}>{sheet.rules[theorem][0]}</button>}</td>
          </tr>)}</tbody>
      </table>
      {revealed < exercise.steps.length && <div className="row practice-actions">
        <button onClick={() => reveal(revealed + 1)}>השלב הבא</button>
        <button onClick={() => reveal(exercise.steps.length)}>פתרון מלא</button>
      </div>}
    </section>}
    <div className="row spread chapter">
      <div className="completion">
        <button className="done" disabled={complete} onClick={() => {
          onComplete();
          setCelebrate(true);
        }}>{complete ? '✓ הושלם' : 'סיימתי את התרגיל'}</button>
        {celebrate && <Celebration />}
      </div>
      <a className="next" href={routeFor(sheet, next)}>{next ? 'הבא ←' : 'לכל התרגילים'}</a>
    </div>
    {rule && <Rules sheet={sheet} current={rule} onClose={() => setRule('')} />}
  </>;
}

function App() {
  const [sheetId, exerciseNumber] = useRoute();
  const [progress, setProgress] = useState(readProgress);
  const [openHighlightsFor, setOpenHighlightsFor] = useState('');
  const sheet = worksheets.find(item => item.id === sheetId);
  const exercise = sheet?.exercises.find(item => String(item.number) === exerciseNumber);
  const sheetProgress = item => Array.isArray(progress[item.id]) ? progress[item.id] : [];
  const count = item => item.exercises.filter(question => sheetProgress(item).includes(question.number)).length;

  useEffect(() => {
    const sync = event => { if (event.key === progressKey) setProgress(readProgress()); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [sheetId, exerciseNumber]);
  useEffect(() => { setOpenHighlightsFor(''); }, [sheetId]);

  function markComplete() {
    const updated = { ...progress, ...readProgress() };
    const previous = Array.isArray(updated[sheet.id]) ? updated[sheet.id] : [];
    updated[sheet.id] = [...new Set([...previous, exercise.number])];
    try { localStorage.setItem(progressKey, JSON.stringify(updated)); } catch { /* Keep progress for this visit. */ }
    setProgress(updated);
  }
  function randomExercise() {
    const choices = sheet.exercises.filter(item => item !== exercise);
    const random = choices[Math.floor(Math.random() * choices.length)] ?? sheet.exercises[0];
    location.hash = routeFor(sheet, random);
  }
  return <main>
    <header className={`hero ${exercise ? 'compact' : ''}`} style={{ backgroundImage: `url(${sheet ? gate : garden})` }}>
      <div className="hero-content">
        <a className="brand" href={routeFor()}>kidodo <span>דפי עבודה</span></a>
        <h1>{sheet ? sheet.topic : 'דפי עבודה'}</h1>
        {sheet && <div className="row hero-actions">
          <a href={routeFor()}>← דפי עבודה</a>
          <button className="highlights-button" onClick={() => setOpenHighlightsFor(sheet.id)}>דגשים</button>
          <button onClick={randomExercise} aria-label="תרגיל אקראי" title="תרגיל אקראי">⚄</button>
        </div>}
      </div>
    </header>
    {!sheet && <div className="sheet-list">
      {sheetId && <p role="status">דף העבודה המבוקש לא נמצא.</p>}
      {worksheets.map(item => <a className="surface worksheet-card" href={routeFor(item)} key={item.id}>
        <span className="eyebrow">{item.subject}</span>
        <h2>{item.topic}</h2>
        <p><time dateTime={item.uploadedAt}>{dateFormat.format(new Date(item.uploadedAt))}</time> · {item.exercises.length} תרגילים</p>
        <div className="row">
          <progress value={count(item)} max={item.exercises.length} aria-label="התקדמות בדף העבודה" />
          <span>{count(item)} מתוך {item.exercises.length}</span>
        </div>
      </a>)}
    </div>}
    {sheet && !exercise && <section className="surface chapter selection">
      <div className="row spread"><h2>בחירת תרגיל</h2><span>{count(sheet)} מתוך {sheet.exercises.length} הושלמו</span></div>
      {exerciseNumber && <p role="status">התרגיל המבוקש לא נמצא בדף הזה.</p>}
      <div className="exercise-links">{sheet.exercises.map(item => <a href={routeFor(sheet, item)} key={item.number}>
        <bdi>{item.number}</bdi>{sheetProgress(sheet).includes(item.number) && <span aria-label="הושלם">✓</span>}
      </a>)}</div>
    </section>}
    {exercise && <Exercise key={sheet.id + '/' + exercise.number} sheet={sheet} exercise={exercise}
      complete={sheetProgress(sheet).includes(exercise.number)} onComplete={markComplete} />}
    {sheet && openHighlightsFor === sheet.id && <Rules sheet={sheet} current="highlights"
      onClose={() => setOpenHighlightsFor('')} />}
  </main>;
}

createRoot(document.getElementById('root')).render(<App />);
