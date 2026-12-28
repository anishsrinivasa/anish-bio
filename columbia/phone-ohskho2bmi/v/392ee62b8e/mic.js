// The button for voice, what it explains, and the key: all of voice that a page has before somebody turns it on. The rest (voice.js) is fetched only then.
const $ = i => document.getElementById(i), COARSE = matchMedia('(pointer:coarse)').matches;
const HOW = { hold: COARSE ? 'Listen, and speak while I hold a button' : 'Listen, and speak while I hold V', open: 'Listen, and leave my microphone open', listen: 'Only listen' };

export function createMic(net, hud, { ask, say, store, muted, here }) {      // say: a line in the chat; here: may I be heard at this moment? Only on the campus; with a held key only while nothing is open that has the keys
  const button = $('voiceopen'), words = $('voicesay'), pad = $('talkpad'); let engine = null, voice = null, how = '', held = false, tapped = false, shut = false, rests = false, sent = '', off = 0, opening = false, all = false, waits = 0;
  const plays = typeof AudioDecoder !== 'undefined' && typeof AudioWorkletNode !== 'undefined', sends = typeof AudioEncoder !== 'undefined' && !!navigator.mediaDevices;
  const open = () => !!voice?.mouth && here(how !== 'open') && !document.hidden && Date.now() > off && (how === 'open' ? !shut : held || tapped);
  // My microphone is open exactly while this sign says so: both follow from open(), and nothing else opens it
  function show(loud = 0) {
    const on = open(); if (voice?.mouth) voice.speak(on); const is = !voice ? '' : on ? 'live' : voice.mouth ? 'ready' : 'hears'; button.hidden = !engine || !net.hears; if (button.dataset.is !== is) { button.dataset.is = is; button.classList.toggle('live', on); }
    const text = !voice ? '' : on ? 'Microphone open' : Date.now() < off ? rests ? 'Voice is resting until tomorrow' : 'You cannot speak' : !voice.mouth ? 'Listening' : how === 'open' ? 'Microphone off' : COARSE ? 'Listening' : 'Hold V to speak'; if (words.textContent !== text) words.textContent = text; words.hidden = !text;
    button.setAttribute('aria-label', `Voice: ${text || 'off'}`); pad.hidden = !voice?.mouth || how === 'open'; pad.classList.toggle('held', on); button.style.setProperty('--loud', on ? loud.toFixed(2) : 0); $('hearnone').closest('label').hidden = !voice;
  }
  const mine = (is, loud) => { hud.speaks(0, is); show(loud); };
  // whom the server is to pass nothing of: of those who are muted only who is here, and only when it has changed
  function tellServer(again) { if (!voice || net.state !== 'on') return; const mute = [...muted().keys()].filter(id => net.people.get(id)?.online).slice(0, 250), is = JSON.stringify({ t: 'voice', on: true, mute, all }); if (is === sent && !again) return; sent = is; net.voice(is); for (const id of mute) voice.forget(id); }

  function question() {
    if (!plays) return ask({ head: 'Voice', words: 'This browser cannot play the voices of others yet. Chrome, Edge, Firefox on a computer and Safari from version 26 on can.', yes: 'Close', only: true });
    const picks = Object.entries(HOW).filter(([k]) => sends || k === 'listen').map(([k, v]) => [k, v]), was = voice ? how : store.get('voice') || 'hold'; picks.sort((a, b) => (b[0] === was) - (a[0] === was)); if (voice) picks.push(['off', 'Turn voice off']);
    ask({ head: 'Speak with people nearby', words: `Whoever stands near you hears you, and you hear them: clearly up to about 13 feet (4 meters), then less and less, and not at all beyond 80 feet (25 meters). Only those who have turned voice on hear anything.\n\nYour voice goes through our server, so nobody learns your internet address. Nothing is recorded or kept there. Others could still record what they hear.\n\nFor ages 13 and up. In the list of people you can mute and report anybody. ${sends ? 'The browser asks for the microphone when you choose to speak.' : 'This browser can only listen: it cannot send a voice yet.'}`, yes: voice ? 'Change' : 'Turn voice on', pick: picks, async run(what) { if (what === 'off') return stop(); await begin(what); } });
  }
  async function begin(what) {
    if (opening) return; opening = true; const fresh = !voice; try {
      if (!voice) { let m; try { m = await import('./voice.js'); } catch { throw Error('Voice could not be loaded. Please try again.'); } voice = await m.createVoice({ net, engine, onSpeaks: (id, on) => hud.speaks(id, on), onMine: mine, onError: w => { say(w); show(); }, muted: id => muted().has(id) }); }
      how = what; held = tapped = false; shut = false; if (what === 'listen') voice.quiet(); else try { await voice.microphone(); } catch (e) { if (fresh) stop(); else how = voice.mouth ? how : 'listen'; throw e; } store.set('voice', what); voice?.mute(all); tellServer(fresh); hud.redraw();
    } finally { opening = false; show(); }
  }
  function stop(quietly) { const v = voice; voice = null; held = tapped = false; sent = ''; v?.close(); hud.speaks(null); if (v && !quietly && net.state === 'on') net.voice(JSON.stringify({ t: 'voice', on: false })); hud.redraw(); show(); }

  net.on('voice', m => {
    if (m.t !== 'voice' || !voice) return; if (m.why === 'again') return tellServer(true);      // the server has slept and forgotten whom I have muted
    rests = m.why === 'day'; if (m.why === 'free') off = 0; else off = m.until ? m.until * 1000 : Date.now() + (m.why === 'busy' ? 2000 + Math.random() * 2000 : 5000); clearTimeout(waits); waits = setTimeout(show, Math.min(2 ** 31 - 1, Math.max(0, off - Date.now() + 50))); tapped = false; if (m.words && (voice.mouth || rests)) say(m.until ? `${m.words} (Until ${new Date(m.until * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.)` : m.words); show();
  });
  net.on('state', s => { if (s === 'on' && voice) { if (net.hears) tellServer(true); else stop(true); } if (s === 'off' || s === 'refused' || s === 'elsewhere') stop(true); show(); }); net.on('people', () => tellServer());
  button.onclick = question; $('hearnone').onchange = () => { all = $('hearnone').checked; voice?.mute(all); tellServer(); };
  // the button for thumbs: to hold, or a tap that leaves it open until the next
  let at = 0; pad.addEventListener('pointerdown', e => { e.preventDefault(); at = performance.now(); try { pad.setPointerCapture(e.pointerId); } catch { /* already lifted */ } if (tapped) { tapped = false; at = -1; } else held = true; show(); });
  for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { if (held && t === 'pointerup' && at > 0 && performance.now() - at < 300) tapped = true; held = false; show(); }); pad.addEventListener('contextmenu', e => e.preventDefault()); pad.addEventListener('click', e => { if (!e.detail) { tapped = !tapped; show(); } });
  addEventListener('blur', () => { held = false; show(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) held = tapped = false; show(); });

  return { start(eng) { engine = eng; show(); }, rest() { held = tapped = false; show(); }, show,
    key(down) { if (!net.hears || !engine) return; if (!down) { if (held) { held = false; show(); } return; } if (!voice) return question(); if (how === 'open') { shut = !shut; return show(); } if (voice.mouth) { held = true; show(); } },
    muted: () => tellServer(), stop, get on() { return !!voice; }, get voice() { return voice; }, get open() { return open(); } };
}
