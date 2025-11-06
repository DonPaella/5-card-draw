// -------------------- GLOBAL STATE --------------------
const suits = ['♠','♥','♦','♣'];
const values = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
let deck = [];
let playerHand = [];
let dealerHand = [];
let selectedIndices = [];

let wins = 0;
let losses = 0;
let pushes = 0;

const playerCardsEl = document.getElementById('player-cards');
const dealerCardsEl = document.getElementById('dealer-cards');
const showdownBtn = document.getElementById('showdown-btn');
const newDealBtn = document.getElementById('newdeal-btn');
const messageEl = document.getElementById('message');
const scoreboardEl = document.getElementById('scoreboard');

const winOverlay = document.getElementById('win-overlay');
const loseOverlay = document.getElementById('lose-overlay');
const pushOverlay = document.getElementById('push-overlay');

// -------------------- DECK --------------------
function createDeck() {
  deck = [];
  for (let s of suits) {
    for (let v of values) {
      deck.push({value: v, suit: s});
    }
  }
  deck.sort(() => Math.random() - 0.5);
}

function drawCard() {
  return deck.pop();
}

// -------------------- RENDER --------------------
function renderCard(card, index) {
  const suitClass = {
    '♥': 'heart',
    '♠': 'spade',
    '♦': 'diamond',
    '♣': 'club'
  }[card.suit];

  const selected = selectedIndices.includes(index) ? 'selected' : '';
  return `<div class="card ${suitClass} ${selected}" data-index="${index}">${card.value}${card.suit}</div>`;
}

function renderHands(showDealer = false) {
  playerCardsEl.innerHTML = playerHand.map((c, i) => renderCard(c, i)).join('');
  dealerCardsEl.innerHTML = showDealer ? dealerHand.map(c => renderCard(c)).join('') : '';
}

function updateScoreboard() {
  scoreboardEl.textContent = `Wins: ${wins} | Losses: ${losses} | Pushes: ${pushes}`;
}

// -------------------- DEAL --------------------
function dealHands() {
  createDeck();
  playerHand = [];
  dealerHand = [];
  selectedIndices = [];
  dealerCardsEl.innerHTML = '';
  playerCardsEl.innerHTML = '';
  messageEl.textContent = '';

  let i = 0;
  const dealInterval = setInterval(() => {
    if (i < 5) {
      playerHand.push(drawCard());
      renderHands(false);
      i++;
    } else {
      clearInterval(dealInterval);
    }
  }, 400);

  // Pre-deal dealer hand (hidden until showdown)
  for (let j = 0; j < 5; j++) {
    dealerHand.push(drawCard());
  }
}

// -------------------- CARD SELECTION --------------------
playerCardsEl.addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (!card) return;
  const index = parseInt(card.dataset.index);
  if (selectedIndices.includes(index)) {
    selectedIndices = selectedIndices.filter(i => i !== index);
  } else {
    selectedIndices.push(index);
  }
  renderHands(false);
});

// -------------------- REDRAW ON ENTER --------------------
document.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    if (selectedIndices.length === 0) {
      messageEl.textContent = 'No cards selected to redraw.';
      return;
    }
    selectedIndices.forEach(i => {
      playerHand[i] = drawCard();
    });
    selectedIndices = [];
    renderHands(false);
    messageEl.textContent = 'Cards redrawn. Select again or go to SHOWDOWN.';
  }
});

// -------------------- SHOWDOWN --------------------
showdownBtn.addEventListener('click', () => {
  // Dealer redraw optimally
  dealerHand = dealerOptimalRedraw(dealerHand);

  renderHands(true);

  const result = compareHands(playerHand, dealerHand);
  messageEl.textContent = result.text;

  if (result.outcome === 'win') {
    wins++;
    showOverlay(winOverlay);
  } else if (result.outcome === 'lose') {
    losses++;
    showOverlay(loseOverlay);
  } else {
    pushes++;
    showOverlay(pushOverlay);
  }

  updateScoreboard();
});

// -------------------- NEW DEAL --------------------
newDealBtn.addEventListener('click', () => {
  dealHands();
});

// -------------------- OVERLAYS --------------------
function showOverlay(el) {
  el.classList.add('active');
  setTimeout(() => el.classList.remove('active'), 2500);
}

// -------------------- AI LOGIC --------------------
function dealerOptimalRedraw(original) {
  let bestEV = -1;
  let bestKeep = [];

  for (let mask = 0; mask < 32; mask++) {
    const keep = [];
    for (let i = 0; i < 5; i++) {
      if ((mask >> i) & 1) keep.push(original[i]);
    }
    let totalRank = 0;
    for (let sim = 0; sim < 100; sim++) {
      const simHand = [...keep];
      const tempDeck = [...deck];
      while (simHand.length < 5 && tempDeck.length > 0) simHand.push(tempDeck.pop());
      totalRank += evaluateHand(simHand).rank;
    }
    const avgRank = totalRank / 100;
    if (avgRank > bestEV) {
      bestEV = avgRank;
      bestKeep = keep;
    }
  }

  while (bestKeep.length < 5) bestKeep.push(drawCard());
  return bestKeep;
}

// -------------------- HAND EVALUATION --------------------
function evaluateHand(hand) {
  const counts = {};
  const suitsCount = {};
  hand.forEach(c => {
    counts[c.value] = (counts[c.value] || 0) + 1;
    suitsCount[c.suit] = (suitsCount[c.suit] || 0) + 1;
  });

  const valuesSorted = hand.map(c => values.indexOf(c.value)).sort((a,b) => a-b);
  const isFlush = Object.values(suitsCount).some(c => c === 5);
  const isStraight = valuesSorted.every((v,i,a) => i === 0 || v === a[i-1]+1);

  if (isFlush && isStraight) return {rank: 8, name: 'Straight Flush'};
  if (Object.values(counts).includes(4)) return {rank: 7, name: 'Four of a Kind'};
  if (Object.values(counts).includes(3) && Object.values(counts).includes(2)) return {rank: 6, name: 'Full House'};
  if (isFlush) return {rank: 5, name: 'Flush'};
  if (isStraight) return {rank: 4, name: 'Straight'};
  if (Object.values(counts).includes(3)) return {rank: 3, name: 'Three of a Kind'};
  if (Object.values(counts).filter(c => c === 2).length === 2) return {rank: 2, name: 'Two Pair'};
  if (Object.values(counts).includes(2)) return {rank: 1, name: 'One Pair'};
  return {rank: 0, name: 'High Card'};
}

function compareHands(p1, p2) {
  const score1 = evaluateHand(p1);
  const score2 = evaluateHand(p2);
  if (score1.rank > score2.rank) return {outcome: 'win', text: `You win with ${score1.name}`};
  if (score1.rank < score2.rank) return {outcome: 'lose', text: `Opponent wins with ${score2.name}`};
  return {outcome: 'push', text: `It's a tie with ${score1.name}`};
}

// -------------------- INIT --------------------
dealHands();
updateScoreboard();
