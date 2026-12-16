// Sentry 브라우저 설정. HTML에서 Sentry Loader Script보다 "먼저" 불러옵니다.
//   <script src="/js/sentry-config.js"></script>
//   <script src="https://js.sentry-cdn.com/<공개키>.min.js" crossorigin="anonymous"></script>
// 계산기 입력값은 js/ui.js가 주소(?…)에 남기므로, Sentry로 가는 모든 주소에서 ?·# 뒤를 지웁니다.
(function (root) {
  'use strict';

  function stripQuery(url) {
    if (typeof url !== 'string') return url;
    var cut = url.search(/[?#]/);
    return cut < 0 ? url : url.slice(0, cut);
  }

  function scrubRequest(event) {
    var req = event && event.request;
    if (!req) return event;
    if (req.url) req.url = stripQuery(req.url);
    delete req.query_string;
    delete req.cookies;
    delete req.data;
    if (req.headers) {
      delete req.headers.Referer;
      delete req.headers.referer;
      delete req.headers.Cookie;
    }
    return event;
  }

  function scrubBreadcrumb(crumb) {
    if (!crumb || !crumb.data) return crumb;
    ['url', 'from', 'to'].forEach(function (key) {
      if (crumb.data[key]) crumb.data[key] = stripQuery(crumb.data[key]);
    });
    delete crumb.data['http.query'];
    delete crumb.data['http.fragment'];
    return crumb;
  }

  // 개인정보처리방침에 없는 화면 녹화(Session Replay)는 Sentry 화면 설정과 상관없이 끕니다.
  function buildOptions() {
    return {
      environment: 'production',
      sendDefaultPii: false,
      allowUrls: [/^https:\/\/(www\.)?naejipplan\.com\//],
      tracesSampleRate: 0.1,
      enableLogs: true,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      integrations: function (defaults) {
        return defaults.filter(function (i) { return i && i.name !== 'Replay'; });
      },
      beforeSend: scrubRequest,
      beforeSendTransaction: scrubRequest,
      beforeBreadcrumb: scrubBreadcrumb,
    };
  }

  var api = { stripQuery: stripQuery, scrubRequest: scrubRequest, scrubBreadcrumb: scrubBreadcrumb, buildOptions: buildOptions };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  root.sentryOnLoad = function () {
    root.Sentry.init(buildOptions());
  };
})(typeof window !== 'undefined' ? window : globalThis);
