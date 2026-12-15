// DOM widgets for the Predict and Speak steps.
import { LEARNING, gradePrediction } from './content.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function renderPredict(slot, sceneId, app) {
  const p = LEARNING[sceneId]?.predict;
  if (!slot || !p) return;
  const prev = app.answers[sceneId];
  slot.innerHTML = `<h2><span class="n">2</span>Predict first</h2>
    <p id="${sceneId}-pq">${esc(p.question)}</p>
    <div class="pill-row" role="group" aria-labelledby="${sceneId}-pq">
      ${p.options.map((o, i) => `<button type="button" class="choice" data-opt="${i}" aria-pressed="${prev?.index === i}">${esc(o.label)}</button>`).join('')}
    </div>
    <div class="feedback-slot" aria-live="polite"></div>`;
  const fb = slot.querySelector('.feedback-slot');
  const show = (i) => {
    const g = gradePrediction(sceneId, i);
    fb.innerHTML = `<div class="feedback ${g.correct ? 'good' : 'try'}"><b>${g.correct ? 'Good prediction.' : 'Interesting guess.'}</b> ${esc(g.feedback)}</div>`;
    slot.querySelectorAll('[data-opt]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.opt) === i)));
  };
  if (prev) show(prev.index);
  slot.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.opt);
    app.answers[sceneId] = { index: i, correct: gradePrediction(sceneId, i).correct };
    show(i);
  }));
}

export function renderSpeak(slot, sceneId, app) {
  const prompts = LEARNING[sceneId]?.speak;
  if (!slot || !prompts) return;
  slot.innerHTML = `<h2><span class="n">6</span>Speak · oral-exam practice</h2>
    <p class="small">Answer aloud before revealing. Then tick the ideas you actually said.</p>
    ${prompts.map((s, i) => `<div class="oral" data-i="${i}">
      <p><b>${s.seconds} s:</b> ${esc(s.prompt)}</p>
      <div class="row"><button type="button" class="btn" data-timer>Start ${s.seconds} s timer</button><span class="timer" data-left aria-live="off">${s.seconds}s</span>
      <button type="button" class="btn" data-reveal aria-expanded="false" aria-controls="${sceneId}-ans-${i}">Reveal model answer</button></div>
      <div id="${sceneId}-ans-${i}" hidden>
        <p class="small">${esc(s.answer)}</p>
        <fieldset class="small" style="border:0;padding:0;margin:0"><legend>Did you mention…</legend>
          ${s.keyTerms.map((k, j) => `<label style="margin-right:10px"><input type="checkbox" data-term="${j}"> ${esc(k)}</label>`).join('')}
        </fieldset>
      </div></div>`).join('')}`;
  slot.querySelectorAll('.oral').forEach((card) => {
    const i = Number(card.dataset.i), s = prompts[i];
    const btn = card.querySelector('[data-timer]'), left = card.querySelector('[data-left]');
    const reveal = card.querySelector('[data-reveal]'), ans = card.querySelector(`#${sceneId}-ans-${i}`);
    let timer = null, remaining = s.seconds;
    const stop = () => { clearInterval(timer); timer = null; btn.textContent = `Start ${s.seconds} s timer`; };
    btn.addEventListener('click', () => {
      if (timer) { stop(); return; }
      remaining = s.seconds; left.textContent = `${remaining}s`; btn.textContent = 'Stop';
      timer = setInterval(() => {
        remaining -= 1; left.textContent = `${remaining}s`;
        if (remaining <= 0) { stop(); left.textContent = 'time'; app.announce('Time is up. Reveal the model answer to compare.'); }
      }, 1000);
      app.timers.push(() => stop());
    });
    reveal.addEventListener('click', () => {
      const open = ans.hidden;
      ans.hidden = !open; reveal.setAttribute('aria-expanded', String(open));
      reveal.textContent = open ? 'Hide model answer' : 'Reveal model answer';
    });
  });
}
