/* Handhold shared bits: the vibration language and the check-in rules. */
(() => {
  const PATTERNS = {
    reminder: [140],            // one short: a basic reminder or task
    wellbeing: [700],           // one long: a mental-health check
    soft: [30, 90, 30, 90, 30], // soft pulses: breathing, a task done
    tick: [12],                 // the lightest touch: in-app play
    stress: [650, 250, 650],    // two long: stress logged high
    done: [40, 60, 40],
  };

  /* iPhone Safari has no navigator.vibrate. iOS 18+ gives a light haptic tick when a
     switch-style checkbox is toggled by a tap, so we toggle a hidden one as a fallback. */
  let iosSwitch = null;
  function iosTick() {
    if (!iosSwitch) {
      const label = document.createElement('label');
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);';
      const input = document.createElement('input');
      input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1;
      label.appendChild(input); document.body.appendChild(label);
      iosSwitch = label;
    }
    iosSwitch.click();
  }

  function buzz(kind) {
    const p = PATTERNS[kind] || PATTERNS.reminder;
    if (localStorage.getItem('hh-buzz') === 'off') return false;
    if ('vibrate' in navigator) return navigator.vibrate(p);
    try { iosTick(); } catch {}
    return false;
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

  window.Handhold = { buzz, advise, PATTERNS };
})();
