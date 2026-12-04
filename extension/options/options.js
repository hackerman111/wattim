// wattim × One Sec × GFW — Options Controller
const DEFAULT_SINGLE_CHALLENGE = 'Я захожу на {domain} строго по делу';
const DEFAULT_CHALLENGE_PHRASES = [
  'Я захожу на {domain} строго по делу',
  'Открываю {domain} осознанно, а не по привычке',
  'Я точно знаю, зачем мне сейчас нужен {domain}',
  'Захожу на {domain} ради конкретной задачи',
  'Я контролирую своё время и не залипну на {domain}',
  'Этот визит на {domain} действительно важен сейчас',
  'Я проверю нужное на {domain} и сразу закрою вкладку',
  'Мой фокус важнее бесконечной ленты на {domain}',
  'Я выбираю осознанный заход на {domain} по цели',
  'На {domain} я иду за конкретным результатом',
  'Обещаю себе не тратить лишнее время на {domain}',
  'Сейчас мне правда нужно открыть {domain} для дела'
];

document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['settings'], (data) => {
    const s = data.settings || {};
    document.getElementById('hideYoutubeShorts').checked = s.hideYoutubeShorts !== false;
    document.getElementById('requireChallengePhrase').checked = s.requireChallengePhrase !== false;
    const phrasesList = (Array.isArray(s.challengePhrases) && s.challengePhrases.length)
      ? s.challengePhrases
      : (s.challengePhrase && s.challengePhrase !== DEFAULT_SINGLE_CHALLENGE
        ? [s.challengePhrase]
        : DEFAULT_CHALLENGE_PHRASES);
    document.getElementById('challengePhrases').value = phrasesList.join('\n');
    document.getElementById('requireIntention').checked = s.requireIntention !== false;
    document.getElementById('baseDelay').value = s.baseDelay || 10;
    document.getElementById('reinterventionMinutes').value = s.reinterventionMinutes || 5;
    document.getElementById('backoffMode').value = s.backoffMode || 'exponential';
    document.getElementById('domains').value = (s.domains || []).join(', ');
    document.getElementById('phrases').value = (s.phrases || []).join('\n');
  });

  document.getElementById('saveBtn').addEventListener('click', () => {
    chrome.storage.local.get(['settings'], (data) => {
      const s = data.settings || {};
      s.themePalette = 'nord';
      s.canvasStyle = 'NONE';
      s.hideYoutubeShorts = document.getElementById('hideYoutubeShorts').checked;
      s.requireChallengePhrase = document.getElementById('requireChallengePhrase').checked;
      const parsedChallengePhrases = document.getElementById('challengePhrases').value
        .split('\n').map(p => p.trim()).filter(Boolean);
      s.challengePhrases = parsedChallengePhrases.length ? parsedChallengePhrases : DEFAULT_CHALLENGE_PHRASES;
      s.challengePhrase = s.challengePhrases[0];
      s.requireIntention = document.getElementById('requireIntention').checked;
      s.baseDelay = Math.max(3, parseInt(document.getElementById('baseDelay').value, 10) || 10);
      s.reinterventionMinutes = Math.max(1, parseInt(document.getElementById('reinterventionMinutes').value, 10) || 5);
      s.backoffMode = document.getElementById('backoffMode').value;
      s.domains = document.getElementById('domains').value.split(/[\n,]+/).map(d => d.trim().toLowerCase()).filter(Boolean);
      s.phrases = document.getElementById('phrases').value.split('\n').map(p => p.trim()).filter(Boolean);

      chrome.storage.local.set({ settings: s }, () => {
        const t = document.getElementById('toast');
        t.style.display = 'inline';
        setTimeout(() => { t.style.display = 'none'; }, 2000);
      });
    });
  });
});
