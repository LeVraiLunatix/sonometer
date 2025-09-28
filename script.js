const levelEl = document.querySelector('.level');
const notifEl = document.getElementById('notif');
const settingsBtn = document.getElementById('settingsBtn');
const settingsMenu = document.getElementById('settingsMenu');
const micSelect = document.getElementById('micSelect');
const sensitivityRange = document.getElementById('sensitivityRange');
const sensitivityValue = document.getElementById('sensitivityValue');
const saveSettings = document.getElementById('saveSettings');
const closeSettings = document.getElementById('closeSettings');

let audioContext, analyser, dataArray, source;
let sensitivity = 1;
let lastZone = "green"; 
let notifTimeout;
let currentPriority = 0; // 0 = rien, 1 = orange, 2 = rouge

// --- Bips ---
function playBeep(times = 1, type = "sine", freq = 1000) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  for (let i = 0; i < times; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = type;
    osc.frequency.value = freq;

    gain.gain.setValueAtTime(0.1, ctx.currentTime + i * 0.4);
    osc.start(ctx.currentTime + i * 0.4);
    osc.stop(ctx.currentTime + i * 0.4 + 0.25);
  }
}

// --- Notifications ---
function showNotif(message, color, beepFn, priority) {
  // Le bip joue toujours
  beepFn();

  // Mais le texte ne change que si priorité >=
  if (priority < currentPriority) return;

  clearTimeout(notifTimeout);
  notifEl.innerText = message;
  notifEl.style.color = color;
  notifEl.style.display = "block";
  currentPriority = priority;

  notifTimeout = setTimeout(() => {
    notifEl.style.display = "none";
    currentPriority = 0;
  }, 5000);
}

// --- Micro ---
async function startMic(deviceId = null) {
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const constraints = deviceId ? { audio: { deviceId } } : { audio: true };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    source = audioContext.createMediaStreamSource(stream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    dataArray = new Uint8Array(analyser.frequencyBinCount);
    source.connect(analyser);

    draw();
  } catch (err) {
    alert("Impossible d'accéder au micro : " + err.message);
  }
}

function draw() {
  requestAnimationFrame(draw);
  analyser.getByteFrequencyData(dataArray);

  let values = 0;
  for (let i = 0; i < dataArray.length; i++) {
    values += dataArray[i];
  }
  let average = values / dataArray.length;
  let volumePercent = Math.min(100, (average / 150) * 100 * sensitivity);

  levelEl.style.height = volumePercent + "%";

  // Zones + notifs
  if (volumePercent < 50) {
    levelEl.style.background = "limegreen";
    lastZone = "green";
  } else if (volumePercent >= 50 && volumePercent < 75) {
    levelEl.style.background = "orange";
    if (lastZone !== "orange") {
      showNotif(
        "⚠️ Attention, trop de bruit !",
        "orange",
        () => playBeep(1, "sine", 1000),
        1
      );
      lastZone = "orange";
    }
  } else {
    levelEl.style.background = "red";
    if (lastZone !== "red") {
      showNotif(
        "🚨 Beaucoup trop de bruit !",
        "red",
        () => playBeep(2, "square", 500),
        2
      );
      lastZone = "red";
    }
  }
}

// --- Paramètres ---
settingsBtn.addEventListener("click", async () => {
  // Charger les micros
  const devices = await navigator.mediaDevices.enumerateDevices();
  const mics = devices.filter(d => d.kind === "audioinput");

  micSelect.innerHTML = "";
  mics.forEach((mic, i) => {
    const option = document.createElement("option");
    option.value = mic.deviceId;
    option.textContent = mic.label || `Micro ${i + 1}`;
    micSelect.appendChild(option);
  });

  settingsMenu.style.display = "flex";
});

// Mise à jour sensibilité
sensitivityRange.addEventListener("input", () => {
  sensitivityValue.textContent = parseFloat(sensitivityRange.value).toFixed(1);
});


// Valider
saveSettings.addEventListener("click", () => {
  sensitivity = parseFloat(sensitivityRange.value);
  const deviceId = micSelect.value;
  startMic(deviceId);
  settingsMenu.style.display = "none";
});

// Fermer
closeSettings.addEventListener("click", () => {
  settingsMenu.style.display = "none";
});

// Lancement auto
startMic();
