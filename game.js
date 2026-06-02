/* ==========================================================================
   TRADITIONAL OMOK 18x18 - Game Logic & AI
   ========================================================================== */

// --- Game State Variables ---
let board = Array(18).fill(null).map(() => Array(18).fill(0)); // 0: empty, 1: Black, 2: White
let gameMode = 'vs-computer'; // 'vs-computer' or 'vs-friend'
let currentTurn = 'player'; // vs-computer: 'player' | 'computer', vs-friend: 'player1' | 'player2'
let isGameOver = false;
let scores = { player: 0, computer: 0 }; // player/player1 vs computer/player2
let totalMoves = 0;
let lastPlacedStone = null; // Stores {r, c} of the last move

// --- Web Audio API Synth Engine ---
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playSound(type) {
  if (!audioCtx) return;
  
  const now = audioCtx.currentTime;
  
  switch (type) {
    case 'click': {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(500, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.04);
      
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.04);
      
      osc.start(now);
      osc.stop(now + 0.04);
      break;
    }
    
    case 'place': {
      // Synthesize a wood-like "thwack" of placing an Omok stone on a thick wooden board
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(450, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.08);
      
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
      
      osc.start(now);
      osc.stop(now + 0.08);
      break;
    }
    
    case 'victory': {
      // Elegant, uplifting classic arpeggio
      const notes = [261.63, 329.63, 392.00, 523.25, 659.25]; // C4 - E4 - G4 - C5 - E5
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);
        
        gain.gain.setValueAtTime(0.12, now + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.005, now + idx * 0.1 + 0.35);
        
        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.35);
      });
      break;
    }
    
    case 'defeat': {
      // Heavy traditional minor cadence
      const notes = [392.00, 349.23, 311.13, 220.00]; // G4 - F4 - Eb4 - A3
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + idx * 0.16);
        osc.frequency.exponentialRampToValueAtTime(freq - 40, now + idx * 0.16 + 0.4);
        
        gain.gain.setValueAtTime(0.1, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.005, now + idx * 0.16 + 0.45);
        
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.45);
      });
      break;
    }
    
    case 'draw': {
      // Neutral draw chime
      const notes = [293.66, 349.23]; // D4 - F4
      notes.forEach((freq) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.4);
        
        osc.start(now);
        osc.stop(now + 0.4);
      });
      break;
    }
  }
}

// --- DOM Elements ---
const introScreen = document.getElementById('intro-screen');
const gameScreen = document.getElementById('game-screen');
const resultScreen = document.getElementById('result-screen');

const vsComputerBtn = document.getElementById('vs-computer-btn');
const vsFriendBtn = document.getElementById('vs-friend-btn');
const resetBtn = document.getElementById('reset-btn');
const menuBtn = document.getElementById('menu-btn');
const rematchBtn = document.getElementById('rematch-btn');
const exitBtn = document.getElementById('exit-btn');

const boardEl = document.getElementById('board');
const turnIndicator = document.getElementById('turn-indicator');
const turnText = document.getElementById('turn-text');
const playerScoreEl = document.getElementById('player-score');
const computerScoreEl = document.getElementById('computer-score');
const playerLabelEl = document.getElementById('player-label');
const computerLabelEl = document.getElementById('computer-label');

const resultCard = document.querySelector('.result-card');
const resultTitle = document.getElementById('result-title');
const resultSubtitle = document.getElementById('result-subtitle');
const statTotalStones = document.getElementById('stat-total-stones');
const statAiLabelEl = document.getElementById('stat-ai-label');
const statAiStones = document.getElementById('stat-ai-stones');

// --- Game Board Initializer (18x18) ---
function createBoardDOM() {
  boardEl.innerHTML = '';
  // Star points for 18x18 board: Perfectly symmetric corners (3,3), (3,14), (14,3), (14,14) - 0-indexed
  const starPoints = ['3,3', '3,14', '14,3', '14,14'];

  for (let r = 0; r < 18; r++) {
    for (let c = 0; c < 18; c++) {
      const cell = document.createElement('div');
      cell.classList.add('board-cell');
      cell.dataset.row = r;
      cell.dataset.col = c;

      if (starPoints.includes(`${r},${c}`)) {
        cell.classList.add('star-point');
      }

      boardEl.appendChild(cell);
    }
  }
}

// --- Screen Switching ---
function showScreen(screen) {
  // Fade out current active screens
  const activeScreens = document.querySelectorAll('.screen.active');
  activeScreens.forEach(s => {
    s.classList.remove('active');
  });
  
  resultScreen.classList.remove('active');

  // Activate requested screen
  screen.classList.add('active');
}

// --- Game Logic Operations ---

// Restart / Reset
function initGame() {
  board = Array(18).fill(null).map(() => Array(18).fill(0));
  currentTurn = gameMode === 'vs-computer' ? 'player' : 'player1'; // Black stone starts
  isGameOver = false;
  totalMoves = 0;
  lastPlacedStone = null;

  // Change UI text headers based on game mode
  if (gameMode === 'vs-computer') {
    playerLabelEl.innerText = '흑돌 PLAYER (YOU)';
    computerLabelEl.innerText = '백돌 COMPUTER (AI)';
    statAiLabelEl.innerText = 'AI의 수';
  } else {
    playerLabelEl.innerText = '흑돌 PLAYER 1';
    computerLabelEl.innerText = '백돌 PLAYER 2';
    statAiLabelEl.innerText = 'PLAYER 2의 수';
  }
  
  createBoardDOM();
  updateTurnIndicator();
  
  // Highlight UI reset
  const cells = boardEl.querySelectorAll('.board-cell');
  cells.forEach(cell => {
    cell.classList.remove('has-stone');
    const stone = cell.querySelector('.stone');
    if (stone) stone.remove();
  });
}

// Update turn UI state
function updateTurnIndicator() {
  if (gameMode === 'vs-computer') {
    if (currentTurn === 'player') {
      turnIndicator.className = 'turn-indicator player-turn';
      turnText.innerText = 'YOUR TURN (BLACK)';
    } else {
      turnIndicator.className = 'turn-indicator computer-turn';
      turnText.innerText = 'AI THINKING (WHITE)';
    }
  } else {
    // vs-friend mode
    if (currentTurn === 'player1') {
      turnIndicator.className = 'turn-indicator player-turn';
      turnText.innerText = 'PLAYER 1 (BLACK)';
    } else {
      turnIndicator.className = 'turn-indicator computer-turn';
      turnText.innerText = 'PLAYER 2 (WHITE)';
    }
  }
}

// Place a stone
function placeStone(row, col, player) {
  if (board[row][col] !== 0 || isGameOver) return false;

  board[row][col] = player;
  totalMoves++;

  // Update last placed coordinates
  lastPlacedStone = { r: row, c: col };

  // DOM update
  const cell = boardEl.querySelector(`[data-row="${row}"][data-col="${col}"]`);
  cell.classList.add('has-stone');

  const stone = document.createElement('div');
  stone.classList.add('stone', player === 1 ? 'player' : 'computer', 'last-move');
  
  // Remove last-move highlight from previous stone
  const previousLast = boardEl.querySelector('.stone.last-move');
  if (previousLast) {
    previousLast.classList.remove('last-move');
  }

  cell.appendChild(stone);
  playSound('place');

  // Check Game State (Win/Draw)
  const winResult = checkWin();
  if (winResult) {
    handleWin(winResult);
    return true;
  }

  if (checkDraw()) {
    handleDraw();
    return true;
  }

  // Switch turns based on gameMode
  if (gameMode === 'vs-computer') {
    currentTurn = currentTurn === 'player' ? 'computer' : 'player';
    updateTurnIndicator();

    // Trigger computer move if it is computer's turn
    if (currentTurn === 'computer') {
      setTimeout(computerPlay, 600); // Simulate thinking delay
    }
  } else {
    // vs-friend mode
    currentTurn = currentTurn === 'player1' ? 'player2' : 'player1';
    updateTurnIndicator();
  }

  return true;
}

// Check if anyone won (18x18 boundary)
function checkWin() {
  const directions = [
    [0, 1],   // horizontal
    [1, 0],   // vertical
    [1, 1],   // diagonal right-down
    [1, -1]   // diagonal left-down
  ];

  for (let r = 0; r < 18; r++) {
    for (let c = 0; c < 18; c++) {
      const player = board[r][c];
      if (player === 0) continue;

      for (const [dr, dc] of directions) {
        const winningCoords = [{ r, c }];
        let win = true;

        for (let i = 1; i < 5; i++) {
          const nr = r + dr * i;
          const nc = c + dc * i;

          if (nr >= 0 && nr < 18 && nc >= 0 && nc < 18 && board[nr][nc] === player) {
            winningCoords.push({ r: nr, c: nc });
          } else {
            win = false;
            break;
          }
        }

        if (win) {
          return { player, coords: winningCoords };
        }
      }
    }
  }

  return null;
}

// Check for draw (18 * 18 = 324 cells)
function checkDraw() {
  return totalMoves === 324;
}

// Handle Winning Event
function handleWin(winResult) {
  isGameOver = true;
  
  // Highlight winning stones
  winResult.coords.forEach(({ r, c }) => {
    const cell = boardEl.querySelector(`[data-row="${r}"][data-col="${c}"]`);
    const stone = cell.querySelector('.stone');
    if (stone) {
      stone.classList.add('winning-stone');
    }
  });

  const isPlayer1Win = winResult.player === 1;

  if (isPlayer1Win) {
    scores.player++;
    playerScoreEl.innerText = scores.player;
    setTimeout(() => {
      showResultModal(gameMode === 'vs-computer' ? 'win' : 'player1-win');
    }, 1200);
  } else {
    scores.computer++;
    computerScoreEl.innerText = scores.computer;
    setTimeout(() => {
      showResultModal(gameMode === 'vs-computer' ? 'lose' : 'player2-win');
    }, 1200);
  }
}

// Handle Draw Event
function handleDraw() {
  isGameOver = true;
  setTimeout(() => {
    showResultModal('draw');
  }, 1200);
}

// Open result overlay modal
function showResultModal(outcome) {
  resultCard.className = 'result-card glassmorphism'; // Reset
  
  // Calculate statistics
  statTotalStones.innerText = totalMoves;
  statAiStones.innerText = Math.floor(totalMoves / 2);

  if (outcome === 'win') {
    resultCard.classList.add('win');
    resultTitle.innerText = 'VICTORY';
    resultSubtitle.innerText = '훌륭한 포석과 수읽기로 인공지능을 꺾으셨습니다!';
    playSound('victory');
  } else if (outcome === 'lose') {
    resultCard.classList.add('lose');
    resultTitle.innerText = 'DEFEAT';
    resultSubtitle.innerText = '인공지능의 깊은 수읽기에 패배했습니다. 다시 한 번 판을 짜보세요!';
    playSound('defeat');
  } else if (outcome === 'player1-win') {
    resultCard.classList.add('win'); // Uses victory styling
    resultTitle.innerText = 'BLACK WINS';
    resultSubtitle.innerText = '흑돌 플레이어가 전술 싸움에서 승리했습니다!';
    playSound('victory');
  } else if (outcome === 'player2-win') {
    resultCard.classList.add('win'); // Uses victory styling
    resultTitle.innerText = 'WHITE WINS';
    resultSubtitle.innerText = '백돌 플레이어가 전술 싸움에서 승리했습니다!';
    playSound('victory');
  } else {
    resultCard.classList.add('draw');
    resultTitle.innerText = 'DRAW';
    resultSubtitle.innerText = '한 수 양보 없는 접전 끝에 무승부를 기록했습니다.';
    playSound('draw');
  }

  resultScreen.classList.add('active');
}

// --- Smart Heuristic AI ---
function computerPlay() {
  if (isGameOver || currentTurn !== 'computer') return;

  const move = getBestMove();
  if (move) {
    placeStone(move.r, move.c, 2);
  }
}

function getBestMove() {
  let bestScore = -1;
  let bestMoves = [];

  for (let r = 0; r < 18; r++) {
    for (let c = 0; c < 18; c++) {
      if (board[r][c] === 0) {
        // Evaluate attack score for AI (player 2 - White)
        const attackScore = evaluateCell(r, c, 2);
        // Evaluate defense score for Player (player 1 - Black)
        const defenseScore = evaluateCell(r, c, 1);

        // Standard Heuristic score combining attack & defense
        // Multiply attack by 1.15 to make AI prioritize its own win or 4-in-a-row over blocking
        const totalScore = attackScore * 1.15 + defenseScore;

        if (totalScore > bestScore) {
          bestScore = totalScore;
          bestMoves = [{ r, c }];
        } else if (totalScore === bestScore) {
          bestMoves.push({ r, c });
        }
      }
    }
  }

  // Pick one randomly among the best moves to keep the computer less robotic/predictable
  if (bestMoves.length > 0) {
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }
  return null;
}

// Heuristic Evaluation of a Cell for a Player (18x18 board dimensions)
function evaluateCell(row, col, player) {
  let score = 0;
  const opponent = player === 1 ? 2 : 1;
  
  const directions = [
    [0, 1],   // horizontal
    [1, 0],   // vertical
    [1, 1],   // diagonal right-down
    [1, -1]   // diagonal left-down
  ];

  for (const [dr, dc] of directions) {
    // Check 5 consecutive windows that cover (row, col) in this direction
    // i is the starting offset of the 5-cell window, from -4 to 0
    for (let i = -4; i <= 0; i++) {
      let playerCount = 0;
      let opponentCount = 0;
      let inBounds = true;

      for (let j = 0; j < 5; j++) {
        const r = row + (i + j) * dr;
        const c = col + (i + j) * dc;

        if (r >= 0 && r < 18 && c >= 0 && c < 18) {
          const val = board[r][c];
          if (val === player) {
            playerCount++;
          } else if (val === opponent) {
            opponentCount++;
          }
        } else {
          inBounds = false;
          break;
        }
      }

      if (inBounds) {
        // If the window has opponent stones, it's blocked for this player
        if (opponentCount === 0) {
          if (playerCount === 4) {
            score += 100000; // Winning move (for attack) or critical block (for defense)
          } else if (playerCount === 3) {
            score += 5000;   // Creates open 4-in-a-row (nearly guaranteed win)
          } else if (playerCount === 2) {
            score += 500;    // Standard build-up
          } else if (playerCount === 1) {
            score += 50;
          } else if (playerCount === 0) {
            score += 10;
          }
        }
      }
    }
  }

  // Center proximity bonus for 18x18 (Center coordinate is at 8.5)
  // Prefers centering stones early on rather than playing on the edges
  const centerBonus = (8.5 - Math.abs(row - 8.5)) + (8.5 - Math.abs(col - 8.5));
  score += centerBonus;

  return score;
}

// --- Event Listeners ---

// Click grid to place stone
boardEl.addEventListener('click', (e) => {
  if (isGameOver) return;
  
  // Guard turns based on gameMode
  if (gameMode === 'vs-computer' && currentTurn !== 'player') return;
  if (gameMode === 'vs-friend' && currentTurn !== 'player1' && currentTurn !== 'player2') return;

  const cell = e.target.closest('.board-cell');
  if (!cell || cell.classList.contains('has-stone')) return;

  const row = parseInt(cell.dataset.row);
  const col = parseInt(cell.dataset.col);

  initAudio(); // Initialize audio context on player's interaction
  
  if (gameMode === 'vs-computer') {
    placeStone(row, col, 1); // Player is Black (1)
  } else {
    // vs-friend local multiplayer
    const currentPlayerStone = currentTurn === 'player1' ? 1 : 2;
    placeStone(row, col, currentPlayerStone);
  }
});

// Start Vs Computer Button
vsComputerBtn.addEventListener('click', () => {
  playSound('click');
  initAudio();
  gameMode = 'vs-computer';
  initGame();
  showScreen(gameScreen);
});

// Start Vs Friend Button
vsFriendBtn.addEventListener('click', () => {
  playSound('click');
  initAudio();
  gameMode = 'vs-friend';
  initGame();
  showScreen(gameScreen);
});

// Reset Button
resetBtn.addEventListener('click', () => {
  playSound('click');
  initGame();
});

// Menu Button
menuBtn.addEventListener('click', () => {
  playSound('click');
  showScreen(introScreen);
});

// Rematch Button
rematchBtn.addEventListener('click', () => {
  playSound('click');
  initGame();
  showScreen(gameScreen);
});

// Exit to Main Menu
exitBtn.addEventListener('click', () => {
  playSound('click');
  showScreen(introScreen);
});

// Initialize Board on page load
createBoardDOM();
updateTurnIndicator();
