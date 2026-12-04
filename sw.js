var CACHE = 'tucao-pwa-v3';
var ASR_CACHE = 'tucao-asr-v1';
var ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', function(e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c) { return c.addAll(ASSETS); }));
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(k) { return k !== CACHE && k !== ASR_CACHE; }).map(function(k) { return caches.delete(k); }));
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e) {
  if (e.request.method !== 'GET') return;
  var req = e.request;

  // 页面导航：网络优先，保证用户拿到最新版本；离线时回退缓存
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function(res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function(c) { c.put('./index.html', copy); });
        }
        return res;
      }).catch(function() {
        return caches.match('./index.html') || caches.match('./');
      })
    );
    return;
  }

  // ASR 大模型资源：单独缓存，不进主缓存，避免拖慢首次安装
  if (req.url.indexOf('/asr/') !== -1) {
    e.respondWith(
      caches.open(ASR_CACHE).then(function(c) {
        return c.match(req).then(function(hit) {
          if (hit) return hit;
          return fetch(req).then(function(res) {
            if (res && res.status === 200) c.put(req, res.clone());
            return res;
          });
        });
      })
    );
    return;
  }

  // 静态资源：缓存优先
  e.respondWith(
    caches.match(req).then(function(hit) {
      if (hit) return hit;
      return fetch(req).then(function(res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function(c) { c.put(req, copy); });
        }
        return res;
      }).catch(function() {
        return caches.match('./index.html');
      });
    })
  );
});
