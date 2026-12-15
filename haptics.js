/* Handhold shared bits: the vibration language and the check-in rules. */
(() => {
  // Lengths in milliseconds: buzz, pause, buzz. Anything under about 30 is too short for many phones to feel.
  const PATTERNS = {
    reminder: [220],              // one short: a basic reminder or task
    wellbeing: [750],             // one long: a mental-health check
    soft: [70, 110, 70, 110, 70], // soft pulses: breathing, a task done
    tick: [35],                   // the lightest touch: in-app play
    stress: [650, 250, 650],      // two long: stress logged high
    done: [80, 80, 120],
  };
  const phone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  // Android can vibrate from a website. iPhones cannot: Safari ignores the request. There, a low soft thump stands in.
  const canBuzz = 'vibrate' in navigator && !phone;
  const on = (k, d) => { try { return (localStorage.getItem(k) || d) === 'on'; } catch { return d === 'on'; } };

  let ac = null;
  const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; } };
  // browsers only allow sound after a tap, so get ready on the first one
  addEventListener('pointerdown', () => { if (!canBuzz && on('hh-thump', 'off')) wake(); }, { passive: true });
  function thump(p) {
    wake(); if (!ac) return false;
    let t = ac.currentTime + 0.02;
    p.forEach((ms, i) => {
      const d = Math.max(0.07, ms / 1000);
      if (i % 2 === 0) {
        const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), h = ac.createGain();
        o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(92, t + 0.08); o2.frequency.value = 184; h.gain.value = 0.22;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.02); g.gain.setValueAtTime(0.5, t + d * 0.6); g.gain.linearRampToValueAtTime(0, t + d + 0.05);
        o.connect(g); o2.connect(h).connect(g); g.connect(ac.destination); o.start(t); o2.start(t); o.stop(t + d + 0.08); o2.stop(t + d + 0.08);
      }
      t += ms / 1000;
    });
    return true;
  }

  // older iPhones (iOS 17.4 to 26.4) give one light tap when a switch is flipped during a touch
  function iosTap() {
    try {
      const l = document.createElement('label'), i = document.createElement('input'); l.setAttribute('aria-hidden', 'true'); l.style.display = 'none';
      i.type = 'checkbox'; i.setAttribute('switch', ''); l.append(i); document.head.append(l); l.click(); l.remove();
    } catch { /* nothing to feel, nothing broken */ }
  }

  /* loud: the person pressed a button asking to feel it, so a phone that cannot buzz plays the thump even if it is off */
  function buzz(kind, loud = false) {
    const p = PATTERNS[kind] || PATTERNS.reminder;
    if (!on('hh-buzz', 'on') && !loud) return 'off';
    if (canBuzz) return navigator.vibrate(p) ? 'buzz' : 'blocked';
    iosTap();
    return (loud || on('hh-thump', 'off')) && thump(p) ? 'thump' : 'none';
  }

  /* one next step from three levels, 0 to 10 */
  function advise({ stress = 5, energy = 5, mood = 5, sleep = null }) {
    if (stress >= 8) return { text: 'Your stress is high. Two minutes of slow breathing will help your body settle first.', label: 'Breathe with me', tab: 'breathe', buzz: 'stress' };
    if (mood <= 2) return { text: "That sounds heavy. Send one message to someone you trust, even just hi. You don't have to explain.", label: 'Reach someone', tab: 'help', buzz: 'wellbeing' };
    if (stress >= 6) return { text: 'Some pressure building. Take one slow breath, then pick the smallest task on your list.', label: 'Breathe first', tab: 'breathe', buzz: 'wellbeing' };
    if (energy <= 2 || (sleep !== null && sleep < 5)) return { text: 'Running low. Pick one five-minute task, or take a real break first.', label: 'Take a break', tab: 'unwind', buzz: 'wellbeing' };
    if (mood <= 4) return { text: 'A low patch. Do one small thing you usually enjoy, then check a task off.', label: 'See my plan', tab: 'today', buzz: 'wellbeing' };
    return { text: "You're steady. A good moment for the next thing on your list.", label: "Open today's plan", tab: 'today', buzz: 'soft' };
  }

  window.Handhold = { buzz, advise, PATTERNS, canBuzz, phone };
})();
