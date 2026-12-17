// Simple keyboard & button navigation for the 7-slide Review 2 presentation
(function () {
  'use strict';

  const slides = Array.from(document.querySelectorAll('.slide'));
  const counter = document.getElementById('slide-counter');
  let idx = 0;

  function showSlide(n) {
    idx = (n + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle('active', i === idx));
    if (counter) counter.textContent = `${idx + 1} / ${slides.length}`;
  }

  document.getElementById('prev-slide')?.addEventListener('click', () => showSlide(idx - 1));
  document.getElementById('next-slide')?.addEventListener('click', () => showSlide(idx + 1));
  document.getElementById('print-deck')?.addEventListener('click', () => window.print());

  document.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === ' ') showSlide(idx + 1);
    if (e.key === 'ArrowLeft') showSlide(idx - 1);
  });

  showSlide(0);
})();
