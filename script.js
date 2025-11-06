// -------------------- GLOBAL STATE --------------------
const suits = ['♠','♥','♦','♣'];
const values = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
let deck = [];
let playerHand = [];
let dealerHand = [];
let selectedIndices = [];

const playerCardsEl = document.getElementById('player-cards');
const dealerCardsEl = document.getElementById('dealer-cards');
const confirmBtn = document.getElementById('confirm-btn');
const messageEl = document.getElementById('message');
const deckEl = document.getElementById('deck');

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
function renderCard(card, index, isPlayer = false) {
  const suitClass = {
    '♥': 'heart',
    '♠': 'spade',
    '♦': 'diamond',
    '♣': 'club'
  }[card.suit];

  const selected = selectedIndices.includes(index) ? 'selected' : '';
  return `<div class="card ${suitClass} ${selected}" data-index="${index}">${card.value}${card.suit}</div>`;
}

function renderHands() {
  playerCardsEl.innerHTML = playerHand.map((c, i) => renderCard(c, i, true)).join('');
  dealerCardsEl.innerHTML = dealerHand.map(c => renderCard(c)).join('');
}

// -------------------- DEAL ANIMATION --------------------
function animateDeal(targetEl, card, delay) {
  const cardEl = document.createElement('div');
  cardEl.className = 'card fly';
  cardEl.textContent = `${card.value}${card.suit}`;
  deckEl.appendChild(cardEl);

  setTimeout(() => {
    cardEl.style.transform = `translate(${targetEl.offsetLeft - deckEl.offsetLeft}px, ${targetEl.offsetTop - deckEl.offsetTop}px) scale(1)`;
  }, 50);

  setTimeout(() => {
    cardEl.remove();
    renderHands();
  }, delay);
}

// -------------------- GAME FLOW --------------------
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
      const card = drawCard();
      playerHand.push(card);
      animateDeal(playerCardsEl, card, 500 + i * 200);
      i++;
    } else {
      clearInterval(dealInterval);
    }
  }, 300);
}

playerCardsEl.addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (!card) return;
  const index = parseInt(card.dataset.index);
  if (selectedIndices.includes(index)) {
    selectedIndices = selectedIndices.filter(i => i !== index);
  } else {
    selectedIndices.push(index);
  }
  renderHands();
});

confirmBtn.addEventListener('click', () => {
  messageEl.textContent = 'Redrawing...';
  setTimeout(() => {
    selectedIndices.forEach(i => {
      playerHand[i] = drawCard();
    });
    dealerHand = dealerOptimalRedraw();
    renderHands();
    const result = compareHands(playerHand, dealerHand);
    messageEl.textContent = result;
  }, 1000);
});

// -------------------- AI LOGIC --------------------
function dealerOptimalRedraw() {
  const original = dealerHand = [drawCard(), drawCard(), drawCard(), drawCard(), drawCard()];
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
      while (simHand.length < 5) simHand.push(tempDeck.pop());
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
  const suits = {};
  hand.forEach(c => {
    counts[c.value] = (counts[c.value] || 0) + 1;
    suits[c.suit] = (suits[c.suit] || 0) + 1;
  });

  const valuesSorted = hand.map(c => values.indexOf(c.value)).sort((a,b) => a-b);
  const isFlush = Object.values(suits).some(c => c === 5);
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
  if (score1.rank > score2.rank) return `You win with ${score1.name}`;
  if (score1.rank < score2.rank) return `Opponent wins with ${score2.name}`;
  return `It's a tie with ${score1.name}`;
}

// -------------------- INIT --------------------
dealHands();
