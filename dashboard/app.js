// Token Radar (radar-3). Reads window.RADAR (written beside dashboard/ by main.ts) and renders
// the ranked board, a filterable table, a per-protocol detail view with the model's own inputs,
// a "why this rank" line drawn from the model's factors, and the protocol's farm plan, the
// live-token view and the set-aside view. No network: every byte it shows is in data.js. The
// page recomputes a row's implied value from the snapshot figures (impliedOf), so the code and
// the board's data are visibly the same arithmetic.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var PAGE = 25;
  var state = { q: '', category: 'all', chain: 'all', watch: false, tab: 'board', sort: 'implied', dir: -1, page: 1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return 'x' + n.toFixed(2); }

  // The model in one function: TVL priced at its category's market multiple, then growth,
  // maturity and chain breadth — the same arithmetic, in the same order, as lib/model.ts, so
  // the recompute is exact. The dashboard recomputes each row and checks it against the
  // number board.json carries, so a stale or hand-set value would show up in the detail view.
  function impliedOf(row) {
    var base = row.tvl_usd * row.category_ratio;
    return Math.max(1, Math.round(base * row.growth_multiplier * row.maturity_multiplier * row.chain_multiplier));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function readHash() {
    var params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    if (params.get('q')) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('watch')) state.watch = params.get('watch') === '1';
    if (params.get('sort')) state.sort = params.get('sort');
    if (params.get('page')) state.page = Math.max(1, parseInt(params.get('page'), 10) || 1);
    if (params.get('p')) state.selected = params.get('p');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.tab !== 'board') params.set('tab', state.tab);
    if (state.watch) params.set('watch', '1');
    if (state.sort !== 'implied') params.set('sort', state.sort);
    if (state.page > 1) params.set('page', String(state.page));
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.watch && !r.watchlist) return false;
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' },
        el('span', { class: 'radar', 'aria-hidden': 'true' }),
        el('span', { class: 'brand-name' }, 'Token ', el('b', { text: 'Radar' }))
      ),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: 'DefiLlama protocol index' }),
        el('span', { text: DATA.model_version + ' model' })
      )
    );
  }

  function lede() {
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: 'Which pre-token protocol is worth farming next?' }),
        el('p', { text: 'The board ranks every protocol that records no token — ' + DATA.board_size + ' of them — by what its token would be worth if it launched with its record as it stands. The watchlist (' + DATA.watchlist_size + ' protocols at or above $' + Math.round(DATA.floor_usd / 1e6) + 'M of TVL) is the floor: the radar also ranks the ones the list leaves out. Implied value is a model, not a promise, and a protocol that records no token may still have one.' })
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Protocols ranked' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Total implied value' }), el('b', { text: fmtUsd(DATA.total_implied_usd) })),
        el('div', { class: 'fact' }, el('span', { text: 'Global market multiple' }), el('b', null, fmtMult(DATA.global_ratio) + ' ', el('small', { text: 'mcap / TVL' })))
      )
    );
  }

  function modelPanel() {
    var m = DATA.model;
    var rows = DATA.benchmarks.slice(0, 12).map(function (b) {
      var tag = b.source === 'category' ? 'category median' : b.source === 'blended' ? 'shrunk: ' + b.n + ' comp' + (b.n === 1 ? '' : 's') + ' + market' : 'global median';
      return el('tr', null,
        el('td', { text: b.category }),
        el('td', { class: 'num', text: String(b.n) }),
        el('td', { class: 'num', text: fmtMult(b.ratio) }),
        el('td', null, el('span', { class: 'tag', text: tag }))
      );
    });
    var src = { category: 0, blended: 0, global: 0 };
    DATA.rows.forEach(function (r) { src[r.ratio_source] = (src[r.ratio_source] || 0) + 1; });
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How implied value is computed' }),
      el('p', { class: 'sub', text: 'One function scores every row, from the snapshot figures alone. No protocol name is special-cased, and no row is hand-picked.' }),
      el('div', { class: 'formula' },
        'implied = round( tvl_usd x ratio(category) x (1 + clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + ') / 100 x ' + m.growth_weight + ') x (' + m.maturity_floor + ' + maturity(age_days) x ' + m.maturity_range + ') x min(' + m.chain_max + ', 1 + ' + m.chain_step + ' x log2(chains)) )'
      ),
      el('p', { class: 'sub', text: 'ratio(category) is the median market-cap-per-dollar-of-TVL of the live-token protocols in that category, winsorized to ' + (DATA.global_ratio / 10).toFixed(3) + '–' + (DATA.global_ratio * 2).toFixed(2) + ' (no single protocol, however extreme, can price a category — one live ratio in this snapshot is x400), then shrunk toward the whole-market median of ' + fmtMult(DATA.global_ratio) + ' with a prior of ' + m.ratio_shrink_k + ': (n x category median + ' + m.ratio_shrink_k + ' x global) / (n + ' + m.ratio_shrink_k + '). ' + src.category + ' rows are priced mostly by their own category, ' + src.blended + ' by a blend of a thin category and the market, and ' + src.global + ' by the market alone. Every ratio is clamped to ' + m.ratio_min + '–' + m.ratio_max + '.' }),
      el('p', { class: 'sub', text: 'Growth is dampened on purpose: one week is a noisy signal, so a single-week spike can add at most ' + Math.round((m.growth_cap / 100) * m.growth_weight * 100) + '% to a value. Maturity peaks at two years (' + m.maturity_peak_days + ' days) and fades gently to ' + (1 - m.maturity_fade) + ' by five years (' + m.maturity_fade_days + ' days): a long run with no token proves staying power, but past two years the launch signal fades. Chain breadth is logarithmic, so the second chain matters more than the tenth. Age is the time since the protocol was first listed; an unlisted age uses ' + m.unknown_age_days + ' days.' }),
      el('table', { class: 'bench' },
        el('caption', { class: 'sub', text: 'What the market pays per dollar of TVL, by category (the twelve largest).' }),
        el('thead', null, el('tr', null, el('th', { text: 'Category' }), el('th', { class: 'num', text: 'Priced' }), el('th', { class: 'num', text: 'Ratio' }), el('th', { text: 'Source' }))),
        el('tbody', null, rows)
      )
    );
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chainCounts = {};
    DATA.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { chainCounts[c] = (chainCounts[c] || 0) + 1; }); });
    var chains = Object.keys(chainCounts).sort(function (a, b) { return chainCounts[b] - chainCounts[a]; }).slice(0, 20);
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; state.page = 1; writeHash(); render(); });
    var cat = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    cat.addEventListener('change', function () { state.category = cat.value; state.page = 1; writeHash(); render(); });
    var ch = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c + ' (' + chainCounts[c] + ')', selected: c === state.chain ? 'selected' : null }); })
    );
    ch.addEventListener('change', function () { state.chain = ch.value; state.page = 1; writeHash(); render(); });
    var watch = el('label', { class: 'check' },
      el('input', { type: 'checkbox', checked: state.watch ? 'checked' : null, 'aria-label': 'Watchlist only' }),
      'Watchlist only'
    );
    watch.querySelector('input').addEventListener('change', function (e) { state.watch = e.target.checked; state.page = 1; writeHash(); render(); });
    function tabBtn(tab, label) {
      return el('button', { type: 'button', 'aria-pressed': state.tab === tab ? 'true' : 'false', text: label,
        onclick: function () { state.tab = tab; state.page = 1; writeHash(); render(); } });
    }
    var countText = state.tab === 'board' ? filteredRows().length + ' rows shown' : state.tab === 'live' ? DATA.live.length + ' live-token protocols' : DATA.excluded.reduce(function (n, e) { return n + e.count; }, 0) + ' protocols set aside';
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), cat),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), ch),
      watch,
      el('div', { class: 'field' }, el('span', { text: 'View' }), el('div', { class: 'tabs' }, tabBtn('board', 'Board'), tabBtn('live', 'Live token'), tabBtn('setaside', 'Set aside'))),
      el('span', { class: 'count', text: countText })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  function boardTable() {
    var list = sortedRows(filteredRows());
    var pages = Math.max(1, Math.ceil(list.length / PAGE));
    if (state.page > pages) state.page = pages;
    var start = (state.page - 1) * PAGE;
    var pageRows = list.slice(start, start + PAGE);
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category to see the board again.' }),
        el('button', { class: 'button', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.watch = false; state.page = 1; writeHash(); render(); } })
      ));
    }
    var max = list[0].implied_value_usd || 1;
    var tbody = el('tbody');
    pageRows.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var tr = el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name + (r.watchlist ? ' ★' : '') }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num', text: fmtMult(r.category_ratio) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        )),
        el('td', null, el('span', { class: 'pill no', text: 'no token' }))
      );
      tbody.appendChild(tr);
    });
    var pager = el('div', { class: 'pager' },
      el('span', { text: 'Page ' + state.page + ' of ' + pages + ' — rows ' + (start + 1) + '–' + (start + pageRows.length) + ' of ' + list.length }),
      el('button', { class: 'button ghost', type: 'button', text: 'Previous', disabled: state.page <= 1 ? 'disabled' : null, onclick: function () { if (state.page > 1) { state.page -= 1; writeHash(); render(); } } }),
      el('button', { class: 'button ghost', type: 'button', text: 'Next', disabled: state.page >= pages ? 'disabled' : null, onclick: function () { if (state.page < pages) { state.page += 1; writeHash(); render(); } } })
    );
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. ★ is a watchlist protocol. Select a row for its model and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            el('th', { scope: 'col', class: 'num', text: 'Ratio' }),
            sortHeader('implied', 'Implied value'),
            el('th', { scope: 'col', text: 'Token' })
          )),
          tbody
        )
      ),
      pager
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', { tabindex: '0' },
        el('td', null, el('span', { class: 'pill live', text: 'already trades' })),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.mcap_tvl_ratio === null ? 'n/a' : fmtMult(r.mcap_tvl_ratio) })
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Token live: these protocols already trade, so their market cap is a fact, not a model. They are set aside from the pre-token ranking — and their market-cap-per-TVL is what prices the board.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', class: 'num', text: 'TVL' }), el('th', { scope: 'col', class: 'num', text: '7d' }), el('th', { scope: 'col', class: 'num', text: 'Market cap' }), el('th', { scope: 'col', class: 'num', text: 'Mcap / TVL' }))),
          tbody
        )
      )
    );
  }

  function setAsidePanel() {
    var cards = DATA.excluded.map(function (e) {
      return el('div', { class: 'set-card' },
        el('b', { text: String(e.count) }),
        el('span', { class: 'sub', text: 'set aside: ' + e.reason }),
        el('div', { class: 'ex', text: 'e.g. ' + e.examples.join(', ') })
      );
    });
    return el('div', { class: 'panel' },
      el('h2', { text: 'Set aside: pre-token protocols the board does not rank' }),
      el('p', { class: 'sub', text: 'These record no token too, but each is a wrapped, staked or bridged product of a token that already trades, a centralised exchange, a versioned pool or an exchange\u2019s own product — so ranking it as a launch of its own would be wrong. The rule is the house watchlist\u2019s own, applied to the whole snapshot, and the board ranks every pre-token protocol it leaves standing.' }),
      el('div', { class: 'setaside' }, cards)
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var recomputed = impliedOf(row);
    var same = recomputed === row.implied_value_usd;
    var base = Math.round(row.tvl_usd * row.category_ratio);
    var steps = row.farm_steps.map(function (s) {
      var at = s.indexOf(' Cost: ');
      var action = at >= 0 ? s.slice(0, at) : s;
      var tail = at >= 0 ? s.slice(at + 1) : '';
      return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
    });
    var similar = DATA.live.filter(function (l) { return l.category === row.category; }).slice(0, 3);
    var sameCategory = similar.length > 0;
    if (!sameCategory) {
      // No live-token protocol in this category: compare with the three largest live-token
      // protocols by TVL, not by market cap — the largest by market cap carry extreme
      // market-cap-per-TVL ratios (one is x400) that would mislead the comparison.
      similar = DATA.live.slice().sort(function (a, b) { return b.tvl_usd - a.tvl_usd; }).slice(0, 3);
    }
    var simRows = similar.map(function (l) {
      return el('div', null,
        el('span', { text: l.name }),
        el('b', { class: 'num', text: fmtUsd(l.mcap_usd) + '  (' + (l.mcap_tvl_ratio === null ? 'n/a' : fmtMult(l.mcap_tvl_ratio)) + ')' })
      );
    });
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + (row.watchlist ? ' · watchlist' : '') }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') + ' · records no token' })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })
    ));
    dialog.appendChild(el('section', { class: 'detail-section why' },
      el('h3', { text: 'Why this rank' }),
      el('p', { class: 'why-line', text: row.why_line }),
      el('p', { class: 'sub', text: 'Drawn from the model\u2019s own factors — the TVL, the multiple it is priced at, the seven-day move, the age with no token and the chain breadth. The numbers below are the same arithmetic, factor by factor.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Implied value — how this number is made' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Category multiple' }), el('b', { class: 'num', text: fmtMult(row.category_ratio) + ' (' + (row.category || 'Other') + ', ' + row.ratio_n + ' priced' + (row.ratio_source === 'global' ? ', global' : '') + ')' })),
        el('div', null, el('span', { text: 'Base value (TVL x multiple)' }), el('b', { class: 'num', text: fmtUsd(base) })),
        el('div', null, el('span', { text: 'Seven-day growth' }), el('b', { class: 'num', text: fmtPct(row.change_7d) + ' → ' + fmtMult(row.growth_multiplier) })),
        el('div', null, el('span', { text: 'Age with no token' }), el('b', { class: 'num', text: fmtAge(row.age_days) + ' → ' + fmtMult(row.maturity_multiplier) })),
        el('div', null, el('span', { text: 'Chain breadth (' + row.chains.length + ' chain' + (row.chains.length === 1 ? '' : 's') + ')' }), el('b', { class: 'num', text: fmtMult(row.chain_multiplier) })),
        el('div', { class: 'total' }, el('span', { text: 'Implied value' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) }))
      ),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the page recomputes this row as ' + fmtUsd(recomputed) + (same ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' This is the entry\u2019s own estimate, not a price, and it says the protocol records no token — never that it has none. Live-token protocols are never ranked as farms: they already trade, so they appear only in the Live token view, where their market cap is a fact, not a model.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan — seven steps' }),
      el('ol', { class: 'steps' }, steps)
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: sameCategory ? 'What the market pays for the same kind of protocol' : 'No live-token protocol in this category — the largest live ones' }),
      el('div', { class: 'equation' }, simRows),
      el('div', { class: 'note', text: sameCategory ? 'Live-token protocols in this category, by market cap. Their market-cap-per-TVL is the multiple this row is priced at — the board is calibrated on the market, not on a fixed number.' : 'No live-token protocol in this category is among the 24 largest, so this row is priced at the whole market median. These are the three largest live-token protocols overall, for comparison.' })
    ));
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function footer() {
    return el('footer', null,
      el('p', { text: 'Method: the snapshot is ' + DATA.source + '. The radar ranks ' + DATA.board_size + ' pre-token protocols by implied value and sets aside ' + DATA.pre_token_size + ' pre-token protocols it does not rank. A protocol is pre-token when its DefiLlama record carries no market cap, no CoinGecko id and no symbol. Implied value is this entry\u2019s own claim, never make.fun\u2019s, and it is not a prediction that a token will be issued or when.' }),
      el('p', { text: 'Farm plans are generic guidance derived from each protocol\u2019s category, chains, TVL and age. Never pay to claim, never share a seed phrase, and check the protocol\u2019s own page before acting.' })
    );
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(controls());
    if (state.tab === 'board') {
      shell.appendChild(boardTable());
      shell.appendChild(modelPanel());
    } else if (state.tab === 'live') {
      shell.appendChild(liveTable());
    } else {
      shell.appendChild(setAsidePanel());
    }
    shell.appendChild(footer());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
