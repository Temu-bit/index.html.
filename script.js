const SYMBOLS = [
    { char: '🍒', value: 2 },
    { char: '🍋', value: 3 },
    { char: '🍉', value: 4 },
    { char: '🔔', value: 5 },
    { char: '💎', value: 10 },
    { char: '7️⃣', value: 20 }
];

let coins = 100;
let isSpinning = false;

// Audio setup
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new AudioContext();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playTickSound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(400, audioCtx.currentTime + 0.05);

    gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
}

function playStopSound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.1);

    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
}

// DOM Elements
const balanceDisplay = document.getElementById('balance');
const betInput = document.getElementById('bet');
const spinBtn = document.getElementById('spin-btn');
const messageDisplay = document.getElementById('message');
const slotMachine = document.querySelector('.slot-machine');
const reels = [
    document.getElementById('reel1').querySelector('.symbol'),
    document.getElementById('reel2').querySelector('.symbol'),
    document.getElementById('reel3').querySelector('.symbol')
];
const bonusModal = document.getElementById('bonus-modal');
const acceptBonusBtn = document.getElementById('accept-bonus');
const declineBonusBtn = document.getElementById('decline-bonus');

// Initialize
updateBalance();

// Spin event listener
spinBtn.addEventListener('click', () => {
    initAudio(); // Initialize or resume audio context
    if (isSpinning) return;

    let bet = parseInt(betInput.value, 10);

    if (isNaN(bet) || bet <= 0) {
        showMessage('Bitte gib einen gültigen Einsatz ein!', 'lose-text');
        return;
    }

    if (bet > coins) {
        showMessage('Du hast nicht genug Coins für diesen Einsatz!', 'lose-text');
        return;
    }

    // Deduct bet
    coins -= bet;
    updateBalance();

    // Start Spin
    startSpin(bet);
});

// Bonus Modal listeners
acceptBonusBtn.addEventListener('click', () => {
    coins = 50;
    updateBalance();
    bonusModal.classList.add('hidden');
    showMessage('Du hast 50 Bonus-Coins erhalten. Viel Glück!', 'win-text');
    spinBtn.disabled = false;
    betInput.disabled = false;
});

declineBonusBtn.addEventListener('click', () => {
    bonusModal.classList.add('hidden');
    showMessage('Spiel beendet. Danke fürs Spielen!', 'lose-text');
    spinBtn.disabled = true;
    betInput.disabled = true;
});

function updateBalance() {
    balanceDisplay.textContent = coins;
    // ensure bet isn't higher than current balance to avoid confusion
    if (parseInt(betInput.value) > coins && coins > 0) {
        betInput.value = coins;
    }
}

function showMessage(msg, className = '') {
    messageDisplay.textContent = msg;
    messageDisplay.className = '';
    if (className) {
        messageDisplay.classList.add(className);
    }
}

function getRandomSymbol() {
    const randomIndex = Math.floor(Math.random() * SYMBOLS.length);
    return SYMBOLS[randomIndex];
}

async function startSpin(betAmount) {
    isSpinning = true;
    spinBtn.disabled = true;
    betInput.disabled = true;
    showMessage('Viel Glück...', '');
    slotMachine.classList.remove('win-animation');

    // Add spinning animation class to reels
    reels.forEach(reel => reel.parentElement.classList.add('spinning'));

    let tickCounter = 0;
    // Rapidly change symbols to simulate spinning
    const spinInterval = setInterval(() => {
        reels.forEach(reel => {
            reel.textContent = getRandomSymbol().char;
        });

        // Play tick sound every second interval to avoid overlapping too much
        if (tickCounter % 2 === 0) playTickSound();
        tickCounter++;
    }, 50);

    // Stop reels one by one
    const results = [];
    const stopDelays = [1000, 1500, 2000]; // milliseconds before each reel stops

    for (let i = 0; i < 3; i++) {
        await new Promise(resolve => setTimeout(resolve, stopDelays[i] - (i > 0 ? stopDelays[i - 1] : 0)));

        const finalSymbol = getRandomSymbol();
        results.push(finalSymbol);

        reels[i].textContent = finalSymbol.char;
        reels[i].parentElement.classList.remove('spinning');
        playStopSound();
    }

    clearInterval(spinInterval);

    // Evaluate Result
    evaluateResult(results, betAmount);

    isSpinning = false;

    // Check game over
    if (coins === 0) {
        setTimeout(() => {
            bonusModal.classList.remove('hidden');
        }, 1000);
    } else {
        spinBtn.disabled = false;
        betInput.disabled = false;
    }
}

function evaluateResult(results, bet) {
    const s1 = results[0].char;
    const s2 = results[1].char;
    const s3 = results[2].char;

    let payout = 0;

    // Check 3 of a kind
    if (s1 === s2 && s2 === s3) {
        payout = bet * results[0].value;
        showMessage(`JACKPOT! Du gewinnst ${payout} Coins!`, 'win-text');
        slotMachine.classList.add('win-animation');
    }
    // Check 2 of a kind (simplified: if first two match, or last two, or outer two)
    else if (s1 === s2 || s2 === s3 || s1 === s3) {
        // Small win: usually getting your bet back x 1.5 to keep playing
        payout = Math.max(bet + 1, Math.floor(bet * 1.5));
        showMessage(`Gut! Ein Paar. Du gewinnst ${payout} Coins!`, 'win-text');
    }
    else {
        // Lose
        showMessage('Schade, leider verloren.', 'lose-text');
    }

    if (payout > 0) {
        coins += payout;
        updateBalance();
    }
}
