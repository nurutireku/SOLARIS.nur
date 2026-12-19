(function () {
  const language = (document.documentElement.lang || 'ru').toLowerCase().split('-')[0];
  const locale = language === 'en' ? 'en' : 'ru';
  const form = document.getElementById('ai-form');
  const input = document.getElementById('ai-message');
  const messages = document.getElementById('ai-messages');
  const suggestions = document.getElementById('ai-suggestions');
  const csrfInput = form.querySelector('[name="csrfmiddlewaretoken"]');
  const params = new URLSearchParams(window.location.search);
  const planetId = params.get('planet');

  const planetNames = {
    mercury: { ru: 'Меркурий', en: 'Mercury' },
    venus: { ru: 'Венера', en: 'Venus' },
    earth: { ru: 'Земля', en: 'Earth' },
    mars: { ru: 'Марс', en: 'Mars' },
    jupiter: { ru: 'Юпитер', en: 'Jupiter' },
    saturn: { ru: 'Сатурн', en: 'Saturn' },
    uranus: { ru: 'Уран', en: 'Uranus' },
    neptune: { ru: 'Нептун', en: 'Neptune' }
  };
  const context = {
    page: 'ai',
    planetId: planetId || null
  };

  const text = {
    ru: {
      title: 'SOLARIS AI — Интеллектуальный спутник',
      explorer: '3D Исследователь',
      comparison: 'Сравнение',
      aiEyebrow: 'ИНТЕЛЛЕКТУАЛЬНЫЙ НАУЧНЫЙ ПОМОЩНИК',
      aiSubtitle: 'Ваш интеллектуальный спутник в астрономии.',
      aiContextGeneral: 'Контекст: общая Солнечная система',
      aiWelcome: 'Задайте научный вопрос о Солнечной системе. Я отвечаю по локальной базе SOLARIS.nur и указываю источники.',
      aiInputLabel: 'Вопрос для SOLARIS AI',
      aiPlaceholder: 'Например: Почему Марс красный?',
      aiSend: 'Отправить',
      thinking: 'Анализирую данные SOLARIS.nur…',
      sendError: 'Не удалось отправить запрос.'
    },
    en: {
      title: 'SOLARIS AI — Astronomy Companion',
      explorer: '3D Explorer',
      comparison: 'Comparison',
      aiEyebrow: 'INTELLIGENT SCIENCE COMPANION',
      aiSubtitle: 'Your Intelligent Astronomy Companion.',
      aiContextGeneral: 'Context: the general Solar System',
      aiWelcome: 'Ask a scientific question about the Solar System. I answer from the SOLARIS.nur local database and cite sources.',
      aiInputLabel: 'Question for SOLARIS AI',
      aiPlaceholder: 'For example: Why is Mars red?',
      aiSend: 'Send',
      thinking: 'Analyzing SOLARIS.nur data…',
      sendError: 'The request could not be sent.'
    }
  }[locale];

  document.title = text.title;
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    if (text[element.dataset.i18n]) element.textContent = text[element.dataset.i18n];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    if (text[element.dataset.i18nPlaceholder]) element.setAttribute('placeholder', text[element.dataset.i18nPlaceholder]);
  });

  if (planetId && planetNames[planetId]) {
    const name = planetNames[planetId][locale];
    document.getElementById('context-chip').textContent =
      locale === 'ru' ? `Контекст: ${name}` : `Context: ${name}`;
  }

  function appendMessage(role, textValue) {
    const article = document.createElement('article');
    article.className = `ai-message ai-message-${role}`;
    article.textContent = textValue;
    messages.appendChild(article);
    messages.scrollTop = messages.scrollHeight;
  }

  function renderSuggestions(items) {
    suggestions.replaceChildren();
    (items || []).forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ai-suggestion';
      button.textContent = item;
      button.addEventListener('click', () => {
        input.value = item;
        form.requestSubmit();
      });
      suggestions.appendChild(button);
    });
  }

  async function sendMessage(message) {
    appendMessage('user', message);
    appendMessage('assistant', text.thinking);
    const assistantMessage = messages.lastElementChild;
    renderSuggestions([]);

    try {
      const response = await fetch('/api/ai/chat/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrfInput?.value || ''
        },
        body: JSON.stringify({ message, context, language: locale })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || text.sendError);
      assistantMessage.textContent = result.answer;
      renderSuggestions(result.suggestions || []);
    } catch (error) {
      assistantMessage.textContent = error.message || text.sendError;
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message) return;
    input.value = '';
    sendMessage(message);
  });
})();
