const view = document.querySelector('#view');
const sound = document.querySelector('#sound-toggle');
let screen = 'welcome';
let cardIndex = 0;
let visibleSteps = 0;
let wrongOptions = new Set();
let solved = false;

const math = expression => '<span class="math" dir="ltr">' + mathExpression(expression) + '</span>';
const card = () => course.cards[cardIndex];
const artwork = file => '<div class="scene"><img src="' + file + '" alt=""></div>';
const button = (action, label, className = '') =>
  '<button type="button" class="' + className + '" data-action="' + action + '">' + label + '</button>';

function show(next, focus = true) {
  screen = next;
  const labels = {
    welcome: 'מתמטיקה לכיתה י׳',
    topic: 'נושא',
    lesson: 'תת־נושא',
    done: 'סיימת את התרגול'
  };
  if (screen === 'practice') {
    renderPractice();
  } else if (screen === 'done') {
    view.innerHTML = '<section class="practice"><div class="panel finished"><h1 tabindex="-1">' + labels.done +
      '</h1><p class="lead">' + course.lesson + '</p>' + button('again', 'לתרגול חוזר', 'next') +
      button('lesson', 'לתת־הנושא') + '</div></section>';
  } else {
    const welcome = screen === 'welcome';
    const description = welcome ? '5 יחידות · כרך א׳' : screen === 'lesson' ? course.topic : '';
    const action = { welcome: 'topic', topic: 'lesson', lesson: 'again' }[screen];
    const label = { welcome: 'להתחלה', topic: course.topic, lesson: course.lesson }[screen];
    const back = screen === 'lesson' ? 'topic' : 'welcome';
    view.innerHTML = '<section class="welcome"><div class="welcome-copy">' +
      (welcome ? '' : button(back, '<span aria-hidden="true">→</span><span class="sr-only">חזרה</span>', 'icon-button lesson-back')) +
      '<h1 tabindex="-1">' + labels[screen] + '</h1>' +
      (description ? '<p class="chosen-topic">' + description + '</p>' : '') +
      button(action, welcome ? '<span aria-hidden="true"></span><b class="sr-only">' + label + '</b>' : label,
        welcome ? 'play' : 'path-button next') + '</div>' + artwork(welcome ? 'garden.webp' : 'gate.webp') + '</section>';
  }
  if (focus) view.querySelector('h1').focus();
}

function renderPractice() {
  const current = card();
  view.innerHTML = '<section class="practice lesson-practice">' +
    '<div class="practice-banner">' + button('lesson', '<span aria-hidden="true">→</span><span class="sr-only">חזרה</span>', 'icon-button lesson-back') +
    '<span>' + course.lesson + '</span></div>' +
    '<article class="panel"><div class="lesson-progress"><span>' + current.level + '</span><span>' +
    (cardIndex + 1) + ' מתוך ' + course.cards.length + '</span></div>' +
    '<progress max="' + course.cards.length + '" value="' + (cardIndex + 1) + '" aria-label="התקדמות בתרגול"></progress>' +
    '<h1 class="question" tabindex="-1">' + current.prompt + '</h1>' +
    (current.equation ? '<div class="context lesson-equation">' + math(current.equation) + '</div>' : '') +
    '<div id="choices"></div><p id="feedback" class="choice-feedback" role="status"></p>' +
    '<div id="explanation" class="solution" aria-label="הסבר" hidden></div>' +
    '<div class="actions" id="lesson-actions"></div></article></section>';
  updatePractice();
}

function updatePractice() {
  const current = card();
  const choices = document.querySelector('#choices');
  const explanation = document.querySelector('#explanation');
  choices.innerHTML = current.options && !solved ? '<div class="choices">' +
    current.options.map((option, index) => {
      const wrong = wrongOptions.has(index);
      return '<button type="button" class="answer-choice' + (wrong ? ' incorrect' : '') + '" data-option="' + index +
        '"' + (wrong ? ' disabled' : '') + '>' +
        (option.startsWith('x =') ? math(option) : option) + '</button>';
    }).join('') + '</div>' : '';
  document.querySelector('#feedback').textContent = solved ? 'תשובה נכונה' :
    wrongOptions.size ? 'נסו שוב.' : '';
  explanation.hidden = !visibleSteps;
  while (explanation.children.length < visibleSteps) {
    const [sentence, formula] = current.steps[explanation.children.length];
    const step = document.createElement('div');
    step.className = 'step';
    step.tabIndex = -1;
    step.innerHTML = sentence + (formula ? '<div>' + math(formula) + '</div>' : '');
    explanation.append(step);
  }
  document.querySelector('#lesson-actions').innerHTML =
    (visibleSteps < current.steps.length ?
      button('reveal', visibleSteps ? 'המשפט הבא' : 'פתיחת הסבר') : '') +
    (visibleSteps === current.steps.length ?
      button('next', cardIndex === course.cards.length - 1 ? 'סיום' : 'הבא', 'next') : '');
}

function goToCard(index) {
  cardIndex = index;
  visibleSteps = 0;
  wrongOptions = new Set();
  solved = false;
  show('practice');
}

view.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control) return;
  ambience.start();
  const {action, option} = control.dataset;
  if (option !== undefined) {
    if (Number(option) === card().correct) {
      solved = true;
      visibleSteps = card().steps.length;
      updatePractice();
      document.querySelector('#explanation .step').focus();
    } else {
      wrongOptions.add(Number(option));
      updatePractice();
      document.querySelector('.answer-choice:not(:disabled)').focus();
    }
  } else if (action === 'reveal') {
    visibleSteps += 1;
    updatePractice();
    document.querySelector('#explanation .step:last-child').focus();
  } else if (action === 'again') {
    goToCard(0);
  } else if (action === 'next') {
    if (cardIndex === course.cards.length - 1) show('done');
    else goToCard(cardIndex + 1);
  } else {
    show(action);
  }
});

function updateSound() {
  sound.textContent = ambience.enabled ? '♫' : '♪';
  sound.setAttribute('aria-pressed', String(ambience.enabled));
  sound.title = ambience.enabled ? 'השתקת מוזיקה' : 'הפעלת מוזיקה';
}

sound.addEventListener('click', () => {
  ambience.toggle();
  updateSound();
});
updateSound();
show('welcome', false);
