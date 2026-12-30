function spell(el, text) {
  const spoken = document.createElement('span');
  spoken.className = 'spoken';
  spoken.textContent = text;
  const shown = document.createElement('span');
  shown.className = 'letters';
  shown.setAttribute('aria-hidden', 'true');
  for (const ch of text) {
    const letter = document.createElement('span');
    letter.textContent = ch;
    letter.style.animationDelay = `${Math.floor(Math.random() * 6) * 60}ms`;
    shown.append(letter);
  }
  el.replaceChildren(spoken, shown);
}

document.querySelectorAll('[data-spell]').forEach((el) => spell(el, el.textContent));
