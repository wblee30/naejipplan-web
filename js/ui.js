// 계산기 페이지 공용 UI 도우미:
// 금액 표기, 입력 필터(커서 위치 보존)·포커스 전체 선택, 빠른 금액 칩,
// URL 쿼리 동기화(외부 UTM 보존·빈 값 복원), 공유 버튼, 모바일 하단 요약 바.

export const comma = new Intl.NumberFormat('ko-KR');

/// 원 단위 금액을 "3억 2,500만원"처럼 표기
export function wonKorean(amount) {
  const v = Math.round(amount);
  if (v === 0) return '0원';
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);
  const eok = Math.floor(abs / 1e8);
  const man = Math.floor((abs % 1e8) / 1e4);
  const parts = [];
  if (eok > 0) parts.push(`${comma.format(eok)}억`);
  if (man > 0) parts.push(`${comma.format(man)}만`);
  if (!parts.length) parts.push(comma.format(abs));
  return `${sign}${parts.join(' ')}원`;
}

/// 만원 단위로 반올림한 한글 금액
export const manwon = (won) => wonKorean(Math.round(won / 1e4) * 1e4);

/// 콤마 포함 문자열 → 숫자 (빈 값·오입력은 0)
export const num = (s) => {
  const n = parseFloat(String(s).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/// 개월 수를 "N년 M개월"로
export function monthsText(months) {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y && m) return `${y}년 ${m}개월`;
  if (y) return `${y}년`;
  return `${m}개월`;
}

/// 금액 문자열을 천 단위 콤마로 포맷하면서 기존 커서(selectionStart)에 대응하는 새 커서 위치를 계산한다.
export function formatMoneyWithCursor(rawValue, cursorIndex = rawValue.length) {
  const raw = String(rawValue ?? '');
  const clampedCursor = Math.max(0, Math.min(raw.length, cursorIndex));
  const rawDigitsBefore = raw.slice(0, clampedCursor).replace(/[^0-9]/g, '').length;
  const allDigits = raw.replace(/[^0-9]/g, '').slice(0, 8);
  if (!allDigits) {
    return { value: '', cursor: 0 };
  }
  const numericStr = String(Number(allDigits));
  const formatted = comma.format(Number(allDigits));
  const strippedLeadingZeros = allDigits.length - numericStr.length;
  const targetDigits = Math.max(0, Math.min(numericStr.length, rawDigitsBefore - strippedLeadingZeros));

  if (targetDigits === 0) {
    return { value: formatted, cursor: 0 };
  }
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (formatted[i] >= '0' && formatted[i] <= '9') {
      seen += 1;
      if (seen === targetDigits) {
        return { value: formatted, cursor: i + 1 };
      }
    }
  }
  return { value: formatted, cursor: formatted.length };
}

/// 만원 단위 숫자를 칩 라벨("+1억", "+5천만", "+1천만")로 변환
function chipLabel(man) {
  if (man >= 10000 && man % 10000 === 0) return `+${man / 10000}억`;
  if (man >= 1000 && man % 1000 === 0) return `+${man / 1000}천만`;
  return `+${comma.format(man)}만`;
}

/// data-money(만원·콤마), data-int, data-decimal 입력 필터 + 커서 보존 + 포커스 자동 선택 + 빠른 금액 칩 부착
export function attachInputFilters(form) {
  form.querySelectorAll('[data-money]').forEach((el) => el.addEventListener('input', () => {
    const sel = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
    const { value, cursor } = formatMoneyWithCursor(el.value, sel);
    el.value = value;
    try { el.setSelectionRange(cursor, cursor); } catch (_) {}
  }));
  form.querySelectorAll('[data-int]').forEach((el) => el.addEventListener('input', () => {
    const sel = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
    const before = el.value.slice(0, sel).replace(/[^0-9]/g, '').slice(0, 3).length;
    el.value = el.value.replace(/[^0-9]/g, '').slice(0, 3);
    try { el.setSelectionRange(before, before); } catch (_) {}
  }));
  form.querySelectorAll('[data-decimal]').forEach((el) => el.addEventListener('input', () => {
    const m = el.value.replace(/[^0-9.]/g, '').match(/^\d{0,2}(\.\d{0,2})?/);
    el.value = m ? m[0] : '';
  }));

  // 기본값이 채워진 인풋을 탭/클릭했을 때 바로 덮어쓸 수 있도록 첫 포커스 시 전체 선택
  form.querySelectorAll('input[data-money], input[data-int], input[data-decimal]').forEach((el) => {
    el.addEventListener('focus', () => {
      if (!el.value) return;
      setTimeout(() => {
        try { el.select(); } catch (_) {}
      }, 0);
    });
  });

  // 빠른 금액 증감 칩 (.quick-chips[data-target="id"][data-steps="10000,5000,1000"])
  form.querySelectorAll('.quick-chips[data-target]').forEach((wrap) => {
    if (wrap.children.length > 0) return;
    const target = form.querySelector(`#${CSS.escape(wrap.dataset.target)}`);
    if (!target) return;
    const steps = (wrap.dataset.steps || '10000,5000,1000')
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => n > 0);
    steps.forEach((step) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-chip';
      btn.textContent = chipLabel(step);
      btn.addEventListener('click', () => {
        const next = Math.min(99999999, num(target.value) + step);
        target.value = comma.format(next);
        target.dispatchEvent(new Event('input', { bubbles: true }));
      });
      wrap.appendChild(btn);
    });
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'quick-chip';
    clearBtn.textContent = '초기화';
    clearBtn.addEventListener('click', () => {
      target.value = '';
      target.focus();
      target.dispatchEvent(new Event('input', { bubbles: true }));
    });
    wrap.appendChild(clearBtn);
  });
}

/// data-money 입력 아래 .korean[data-for=id]에 한글 금액을 표시한다.
export function showKoreanAmounts(form) {
  form.querySelectorAll('[data-money]').forEach((el) => {
    const out = form.querySelector(`.korean[data-for="${el.id}"]`);
    if (!out) return;
    const v = num(el.value) * 1e4;
    out.textContent = v > 0 ? wonKorean(v) : '';
  });
}

const TRACKING_PARAM_RE = /^(utm_|gclid$|fbclid$|msclkid$|twclid$|dclid$|n_|NaPm$)/i;

/// URL 쿼리 직렬화·역직렬화에 쓰이는 순수 파라미터 병합 도우미 (단위 테스트 겸용)
export function buildSyncedSearchParams({
  currentValues,
  defaultValues = {},
  initialSearch = '',
  forShare = false,
}) {
  const p = new URLSearchParams();
  for (const [k, rawVal] of Object.entries(currentValues)) {
    const v = String(rawVal ?? '');
    const def = String(defaultValues[k] ?? '');
    if (v !== '') {
      p.set(k, v);
    } else if (def !== '') {
      // 기본값이 있던 칸을 사용자가 비웠다면 빈 문자열 파라미터로 명시해 복원 시 기본값 회귀 방지
      p.set(k, '');
    }
  }
  if (forShare) {
    p.set('utm_source', 'web_share');
  } else if (initialSearch) {
    const incoming = new URLSearchParams(initialSearch);
    for (const [k, v] of incoming.entries()) {
      if (!(k in currentValues) && TRACKING_PARAM_RE.test(k)) {
        p.set(k, v);
      }
    }
  }
  return p;
}

function readNormalizedFieldValue(el) {
  if (!el) return '';
  if (el.type === 'checkbox') return el.checked ? '1' : '';
  return String(el.value).replace(/,/g, '');
}

/// 입력값을 URL 쿼리에 동기화한다.
/// - 초기 로드 시에는 주소창을 덮어쓰지 않아 utm_source=app_share 등 유입 파라미터가 GA4 수집 전 유실되지 않게 한다.
/// - 사용자가 실제로 조작한 뒤에만 history.replaceState를 호출하며, 유입 추적 파라미터는 유지한다.
/// - 기본값이 있던 필드를 비운 경우에도 공유 링크에서 빈 상태로 정확히 복원된다.
export function urlSync(form, keys, { onLoad } = {}) {
  const initialSearch = typeof location !== 'undefined' ? location.search : '';
  let userEdited = false;
  const markEdited = () => { userEdited = true; };
  form.addEventListener('input', markEdited, true);
  form.addEventListener('change', markEdited, true);

  // load() 호출 전 HTML 초기 기본값 스냅샷 기록
  const defaultValues = {};
  keys.forEach((k) => {
    defaultValues[k] = readNormalizedFieldValue(form.elements[k]);
  });

  function snapshotCurrentValues() {
    const current = {};
    keys.forEach((k) => {
      current[k] = readNormalizedFieldValue(form.elements[k]);
    });
    return current;
  }

  return {
    load() {
      const p = new URLSearchParams(location.search);
      keys.forEach((k) => {
        if (!p.has(k)) return;
        const v = p.get(k);
        const el = form.elements[k];
        if (!el) return;
        if (el instanceof RadioNodeList) {
          const opt = form.querySelector(`input[name="${k}"][value="${CSS.escape(v)}"]`);
          if (opt) opt.checked = true;
        } else if (el.type === 'checkbox') {
          el.checked = v === '1';
        } else if (el.tagName === 'SELECT') {
          if ([...el.options].some((o) => o.value === v)) el.value = v;
        } else if (v === '') {
          el.value = '';
        } else if (el.hasAttribute('data-money')) {
          const n = num(v);
          el.value = n > 0 ? comma.format(n) : (v === '0' ? '0' : '');
        } else {
          el.value = String(num(v));
        }
      });
      if (onLoad) onLoad(p);
    },
    save() {
      if (!userEdited) return;
      const p = buildSyncedSearchParams({
        currentValues: snapshotCurrentValues(),
        defaultValues,
        initialSearch,
        forShare: false,
      });
      const qs = p.toString();
      history.replaceState(null, '', qs ? `${location.pathname}?${qs}` : location.pathname);
    },
    toShareUrl() {
      const p = buildSyncedSearchParams({
        currentValues: snapshotCurrentValues(),
        defaultValues,
        initialSearch,
        forShare: true,
      });
      const qs = p.toString();
      return `${location.origin}${location.pathname}${qs ? `?${qs}` : ''}`;
    },
  };
}

/// 조건 공유(링크 복사) 버튼 연결
export function setupShareButton(btn, getShareUrl) {
  if (!btn) return;
  const defaultLabel = btn.textContent || '조건 링크 복사';
  let timer = null;
  btn.addEventListener('click', async () => {
    const url = getShareUrl();
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch (_) {}
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove();
    }
    if (ok) {
      btn.textContent = '링크 복사됨 ✓';
      btn.classList.add('copied');
      clearTimeout(timer);
      timer = setTimeout(() => {
        btn.textContent = defaultLabel;
        btn.classList.remove('copied');
      }, 2000);
      if (typeof window.__njpTrack === 'function') {
        window.__njpTrack('calc_share', { path: location.pathname });
      }
    }
  });
}

/// 모바일 화면(≤780px)에서 결과 카드가 뷰포트 밖에 있을 때 하단 고정 요약 바를 표시한다.
export function setupMobileResultBar(resultEl) {
  if (!resultEl || typeof document === 'undefined') return { update() {} };
  document.body.classList.add('has-mobile-bar');
  const bar = document.createElement('div');
  bar.className = 'mobile-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', '계산 결과 요약');
  bar.innerHTML = `
    <div class="mobile-bar-info">
      <div class="mobile-bar-label"></div>
      <div class="mobile-bar-val"></div>
    </div>
    <button type="button" class="mobile-bar-btn">결과 보기 ↓</button>`;
  document.body.appendChild(bar);

  const labelEl = bar.querySelector('.mobile-bar-label');
  const valEl = bar.querySelector('.mobile-bar-val');
  const btnEl = bar.querySelector('.mobile-bar-btn');
  let inView = false;
  let hasData = false;

  function refreshVisibility() {
    const rect = resultEl.getBoundingClientRect();
    const above = rect.bottom < 0;
    btnEl.textContent = above ? '결과 보기 ↑' : '결과 보기 ↓';
    bar.classList.toggle('visible', hasData && !inView);
  }

  btnEl.addEventListener('click', () => {
    resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting);
      refreshVisibility();
    }, { threshold: 0.15 });
    io.observe(resultEl);
  }
  window.addEventListener('scroll', refreshVisibility, { passive: true });

  return {
    update({ label = '', value = '', isLoss = false, valid = true } = {}) {
      hasData = Boolean(valid && value && value !== '—');
      labelEl.textContent = label;
      valEl.textContent = value;
      valEl.classList.toggle('loss', Boolean(isLoss));
      refreshVisibility();
    },
  };
}

/// Play 설치 링크(.app-link)에 유입 경로를 중복 없이 붙인다 (Play Console 획득 보고서용).
export function tagAppLinks(campaign) {
  document.querySelectorAll('.app-link').forEach((a) => {
    let url;
    try {
      url = new URL(a.href);
    } catch (_) {
      return;
    }
    const placement = a.dataset.placement ||
      (a.closest('header.site') ? 'header' :
        a.closest('.result-cta') ? 'result_inline' :
        a.closest('.cta') ? 'bottom_cta' : 'inline');
    const ref = new URLSearchParams(url.searchParams.get('referrer') || '');
    ref.set('utm_source', 'web');
    ref.set('utm_medium', 'calculator');
    ref.set('utm_campaign', campaign);
    ref.set('utm_content', placement);
    url.searchParams.set('referrer', ref.toString());
    a.href = url.toString();
  });
}
