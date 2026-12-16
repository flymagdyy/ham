(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var id = (params.get('id') || 'abubakr').replace(/[^a-z0-9_-]/gi, '');
  var player = null;

  var headTitle = document.getElementById('headTitle');
  var headBox = document.getElementById('storyHero');
  var playerBox = document.getElementById('player');
  var stationsBox = document.getElementById('stations');
  var stationsWrap = document.getElementById('stationsWrap');
  var transcriptBox = document.getElementById('transcript');
  var transcriptNote = document.getElementById('transcriptNote');
  var chaptersBox = document.getElementById('chapters');
  var creditsBox = document.getElementById('credits');
  var sourcesBox = document.getElementById('sources');

  function fmtDur(seconds) {
    var s = Math.max(0, Math.round(seconds || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function renderHead(story) {
    headBox.appendChild(el('p', 'story-kicker', story.kicker || ''));
    headBox.appendChild(el('h1', 'story-title', story.title));
    if (story.subtitle) headBox.appendChild(el('p', 'story-sub', story.subtitle));

    var meta = el('div', 'story-meta');
    meta.appendChild(el('span', 'chip', fmtDur(story.media.audio.duration)));
    meta.appendChild(el('span', 'chip', (story.stations || []).length + ' محطة'));
    if (story.narrator) meta.appendChild(el('span', 'chip', 'بصوت ' + story.narrator));
    headBox.appendChild(meta);
  }

  function renderPlayerHead(story) {
    var head = el('div', 'player-head');
    var left = el('div', 'player-head-text');
    left.appendChild(el('p', 'player-title', story.title));
    if (story.narrator) left.appendChild(el('p', 'player-narrator', 'التعليق الصوتي: ' + story.narrator));
    head.appendChild(left);
    var badge = el('span', 'player-badge');
    badge.appendChild(el('span', 'player-dot'));
    badge.appendChild(document.createTextNode('مسموعة'));
    head.appendChild(badge);
    playerBox.appendChild(head);
  }

  function renderStations(story) {
    var stations = story.stations || [];
    if (!stations.length) { stationsWrap.hidden = true; return []; }
    var items = [];

    stations.forEach(function (station) {
      var li = el('li');
      var btn = el('button', 'station');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'انتقل إلى ' + station.title + ' عند ' + fmtDur(station.t));
      btn.appendChild(el('span', 'station-time', fmtDur(station.t)));
      btn.appendChild(el('span', 'station-title', station.title));
      btn.addEventListener('click', function () {
        if (!player) return;
        player.seek(station.t);
        player.play();
      });
      li.appendChild(btn);
      stationsBox.appendChild(li);
      items.push(btn);
    });

    return items;
  }

  function markStation(items, index) {
    if (!items || !items.length) return;
    items.forEach(function (btn, i) {
      var on = i === index;
      btn.classList.toggle('is-active', on);
      if (on) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });
  }

  function renderTranscript(story) {
    var lines = story.transcript || [];
    if (!lines.length) {
      transcriptBox.parentNode.hidden = true;
      return;
    }
    transcriptNote.textContent = 'كما يُروى في التسجيل' + (story.narrator ? ' بصوت ' + story.narrator : '') + '.';
    lines.forEach(function (line) {
      transcriptBox.appendChild(el('p', null, line));
    });
  }

  function renderStoryText(story) {
    if (story.intro) chaptersBox.appendChild(el('p', 'intro-text', story.intro));

    (story.chapters || []).forEach(function (chapter) {
      var box = el('div', 'chapter');
      box.appendChild(el('h3', null, chapter.title));
      (chapter.body || []).forEach(function (p) {
        box.appendChild(el('p', null, p));
      });
      chaptersBox.appendChild(box);
    });

    var credits = story.credits || {};
    [credits.narration, credits.art, credits.note].forEach(function (line) {
      if (line) creditsBox.appendChild(el('p', null, line));
    });
    if (!creditsBox.childNodes.length) creditsBox.hidden = true;

    if ((story.sources || []).length) {
      sourcesBox.appendChild(el('b', null, 'المراجع: '));
      sourcesBox.appendChild(document.createTextNode(story.sources.join(' · ')));
    } else {
      sourcesBox.hidden = true;
    }
  }

  function fail() {
    document.body.classList.add('is-error');
    headBox.appendChild(el('p', 'notice', 'لم نجد هذه الحكاية. ارجع إلى قائمة الحكايات.'));
  }

  fetch('data/stories/' + id + '.json', { cache: 'no-store' })
    .then(function (res) {
      if (!res.ok) throw new Error('story ' + id + ' ' + res.status);
      return res.json();
    })
    .then(function (story) {
      document.title = 'حم — ' + story.title;
      if (headTitle) headTitle.textContent = story.title;
      renderHead(story);
      renderPlayerHead(story);
      var items = renderStations(story);
      renderTranscript(story);
      renderStoryText(story);

      if (window.HimPlayer) {
        var host = document.createElement('div');
        playerBox.appendChild(host);
        player = window.HimPlayer.create(host, {
          audioSrc: story.media.audio.src,
          coverSrc: story.cover,
          duration: story.media.audio.duration,
          stations: story.stations || []
        });
      }
      if (player) {
        markStation(items, 0);
        player.on('time', function (e) {
          var t = e && typeof e.time === 'number' ? e.time : 0;
          var idx = -1;
          (story.stations || []).forEach(function (station, i) {
            if (station.t <= t + 0.05) idx = i;
          });
          markStation(items, idx);
        });
      }
    })
    .catch(fail);

  var shareBtn = document.getElementById('shareBtn');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var data = { title: document.title, url: window.location.href };
      if (navigator.share) {
        navigator.share(data).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(window.location.href).then(function () {
          shareBtn.setAttribute('aria-label', 'تم نسخ الرابط');
        }).catch(function () {});
      }
    });
  }
})();
