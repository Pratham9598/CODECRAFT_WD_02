const display = document.getElementById("display");
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const lapBtn = document.getElementById("lapBtn");
const resetBtn = document.getElementById("resetBtn");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const setTimerBtn = document.getElementById("setTimerBtn");
const timerInput = document.getElementById("timerInput");
const progressBar = document.querySelector(".progress-bar");
const lapsList = document.getElementById("lapsList");

const body = document.body;
let audioCtx = null;

try {
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
} catch {
  // AudioContext creation may fail in some environments; audio features will be disabled.
}

let startTime = 0;
let elapsed = 0;
let timerId = null;
let currentTheme = "dark";
let isCountdown = false;
let countdownTime = 0;
let totalCountdownTime = 0;

function formatTime(milliseconds) {
  const isNegative = milliseconds < 0;
  const absMs = Math.abs(milliseconds);
  const totalCentiseconds = Math.floor(absMs / 10);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);

  const padded = (value, length = 2) => String(value).padStart(length, "0");

  return `${isNegative ? '-' : ''}${padded(minutes)}:${padded(seconds)}:${padded(centiseconds)}`;
}

function playTone({ frequency = 440, duration = 120, type = "sine", vibrate = false } = {}) {
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.25, audioCtx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration / 1000);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration / 1000);
  } catch {
    // Silent failure if audio context is not available.
  }

  if (vibrate && navigator.vibrate) {
    navigator.vibrate(duration);
  }
}

function setTheme(theme) {
  currentTheme = theme;
  document.body.classList.toggle("light-theme", theme === "light");
  themeToggleBtn.textContent = theme === "light" ? "Night" : "Light";
  localStorage.setItem("stopwatch-theme", theme);
}

function updateDisplay() {
  display.textContent = formatTime(isCountdown ? countdownTime - elapsed : elapsed);
  updateProgressBar();
}

function updateProgressBar() {
  if (isCountdown && totalCountdownTime > 0) {
    const progress = Math.max(0, (countdownTime - elapsed) / totalCountdownTime);
    const circumference = 2 * Math.PI * 54; // radius is 54
    const offset = circumference - (progress * circumference);
    progressBar.style.strokeDashoffset = offset;
  } else if (!isCountdown && elapsed > 0) {
    // For stopwatch, show progress every minute
    const minutes = Math.floor(elapsed / 60000) % 60;
    const progress = (minutes / 60);
    const circumference = 2 * Math.PI * 54;
    const offset = circumference - (progress * circumference);
    progressBar.style.strokeDashoffset = offset;
  } else {
    progressBar.style.strokeDashoffset = 339.292; // full circle
  }
}

function setRunning(isRunning) {
  startBtn.disabled = isRunning;
  pauseBtn.disabled = !isRunning;
  lapBtn.disabled = !isRunning;
  resetBtn.disabled = isRunning && elapsed === 0;

  startBtn.classList.toggle("btn-primary", !isRunning);
  pauseBtn.classList.toggle("btn-danger", isRunning);
  display.classList.toggle("running", isRunning);
}

function tick() {
  elapsed = Date.now() - startTime;
  updateDisplay();

  if (isCountdown && countdownTime - elapsed <= 0) {
    // Timer finished
    elapsed = countdownTime; // Stop at zero
    updateDisplay();
    pause();
    playTone({ frequency: 800, duration: 500, type: "sawtooth", vibrate: true });
    setTimeout(() => playTone({ frequency: 600, duration: 500, type: "sawtooth", vibrate: true }), 200);
    setTimeout(() => playTone({ frequency: 400, duration: 500, type: "sawtooth", vibrate: true }), 400);
    alert("Time's up!");
  }
}

function start() {
  if (timerId) return;

  // Resume audio context if suspended
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  startTime = Date.now() - elapsed;
  timerId = setInterval(tick, 10);
  setRunning(true);
  updateDisplay(); // Update immediately
  playTone({ frequency: 520, duration: 120, type: "triangle" });
}

function pause() {
  if (!timerId) return;

  clearInterval(timerId);
  timerId = null;
  setRunning(false);
  playTone({ frequency: 330, duration: 110, type: "sine" });
}

function reset() {
  clearInterval(timerId);
  timerId = null;
  elapsed = 0;
  startTime = 0;
  isCountdown = false;
  countdownTime = 0;
  totalCountdownTime = 0;
  updateDisplay();
  setRunning(false);
  lapsList.innerHTML = "";
  localStorage.removeItem("stopwatch-laps");
  playTone({ frequency: 240, duration: 120, type: "triangle" });
}

function setTimer() {
  const minutes = parseInt(timerInput.value);
  if (minutes > 0 && minutes <= 60) {
    countdownTime = minutes * 60000; // convert to milliseconds
    totalCountdownTime = countdownTime;
    elapsed = 0;
    isCountdown = true;
    updateDisplay();
    playTone({ frequency: 440, duration: 150, type: "sine" });
    // Auto-start the countdown
    start();
  }
}

function addLap() {
  if (!timerId || isCountdown) return;

  const lapTime = elapsed;
  const lapEl = document.createElement("li");
  lapEl.innerHTML = `
    <span class="lap-index">Lap ${lapsList.children.length + 1}</span>
    <span class="lap-time">${formatTime(lapTime)}</span>
  `.trim();

  lapsList.prepend(lapEl);
  playTone({ frequency: 680, duration: 100, type: "square" });

  // Save laps to localStorage
  const laps = JSON.parse(localStorage.getItem("stopwatch-laps") || "[]");
  laps.unshift(lapTime);
  localStorage.setItem("stopwatch-laps", JSON.stringify(laps));
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(err => {
      console.log(`Error attempting to enable fullscreen: ${err.message}`);
    });
  } else {
    document.exitFullscreen();
  }
}

startBtn.addEventListener("click", start);
pauseBtn.addEventListener("click", pause);
resetBtn.addEventListener("click", reset);
lapBtn.addEventListener("click", addLap);
themeToggleBtn.addEventListener("click", () => setTheme(currentTheme === "light" ? "dark" : "light"));
fullscreenBtn.addEventListener("click", toggleFullscreen);
setTimerBtn.addEventListener("click", setTimer);

document.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target.isContentEditable) return;

  switch (event.code) {
    case "Space":
      event.preventDefault();
      timerId ? pause() : start();
      break;
    case "KeyL":
      addLap();
      break;
    case "KeyR":
      reset();
      break;
    case "KeyT":
      setTheme(currentTheme === "light" ? "dark" : "light");
      break;
    case "KeyF":
      toggleFullscreen();
      break;
    case "Enter":
      if (event.target === timerInput) {
        setTimer();
      }
      break;
    default:
      break;
  }
});

// Initialize default state
const savedTheme = localStorage.getItem("stopwatch-theme");
setTheme(savedTheme === "light" ? "light" : "dark");

// Load saved laps
const savedLaps = JSON.parse(localStorage.getItem("stopwatch-laps") || "[]");
savedLaps.forEach((lapTime, index) => {
  const lapEl = document.createElement("li");
  lapEl.innerHTML = `
    <span class="lap-index">Lap ${savedLaps.length - index}</span>
    <span class="lap-time">${formatTime(lapTime)}</span>
  `.trim();
  lapsList.append(lapEl);
});

updateDisplay();
setRunning(false);
