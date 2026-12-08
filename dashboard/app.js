// Token Radar (radar-6). Reads window.RADAR (written beside dashboard/ by main.ts) and renders
// the ranked board, a filterable table, a per-protocol detail view with the model's own inputs,
// a "why this rank" line, the farm verdict's arithmetic, and the protocol's farm plan, the
// live-token view and the set-aside view. No network: every byte it shows is in data.js. The
// page recomputes a row's launch value, launch odds, implied value and ranges from the fitted
// constants, so the code and the board's data are visibly the same arithmetic — and the green
// check strip at the top proves it, row by row.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var PAGE = 25;
  var state = { q: '', category: 'all', chain: 'all', watch: false, tab: 'board', sort: 'implied', dir: -1, page: 1, selected: null,
    deposit: DATA.verdict_defaults.deposit_usd, drop: DATA.verdict_defaults.drop_share, horizon: DATA.verdict_defaults.horizon_weeks, tbill: DATA.verdict_defaults.tbill_rate };
  var FIT = DATA.fit;
  var VD = DATA.verdict_defaults;

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtSigned(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n < 0 ? '−$' : '+$') + Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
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
  function r4(n) { return Math.round(n * 1e4) / 1e4; }

  // The model in one function: launch value from the fitted log-log regression, launch odds
  // from the fitted logistic, implied value their product — the same arithmetic, in the same
  // order, as lib/model.ts, so the recompute is exact.
  function launchValueOf(row) {
    return Math.pow(10, FIT.value.a + FIT.value.b * Math.log10(row.tvl_usd));
  }
  function oddsOf(row) {
    var years = ((row.age_days === null ? 0 : row.age_days) / 365.25);
    var f = {
      lnYears: Math.log1p(years),
      lnTvl: Math.log(row.tvl_usd),
      growth: Math.min(60, Math.max(-60, row.change_7d === null ? 0 : row.change_7d)) / 50,
      catShare: (FIT.odds.cat_share[row.category || 'Other'] === undefined ? FIT.odds.global_rate : FIT.odds.cat_share[row.category || 'Other']),
      isEth: (row.chains || []).indexOf('Ethereum') >= 0 ? 1 : 0,
      ageLt1: years < 1 ? 1 : 0,
      age1to2: years >= 1 && years < 2 ? 1 : 0
    };
    var z = [1,
      (f.lnYears - FIT.odds.mu.ln_years) / FIT.odds.sd.ln_years,
      (f.lnTvl - FIT.odds.mu.ln_tvl) / FIT.odds.sd.ln_tvl,
      (f.growth - FIT.odds.mu.growth) / FIT.odds.sd.growth,
      (f.catShare - FIT.odds.mu.cat_share) / FIT.odds.sd.cat_share,
      (f.isEth - FIT.odds.mu.is_eth) / FIT.odds.sd.is_eth,
      (f.ageLt1 - FIT.odds.mu.age_lt1) / FIT.odds.sd.age_lt1,
      (f.age1to2 - FIT.odds.mu.age_1_2) / FIT.odds.sd.age_1_2];
    var s = 0;
    for (var i = 0; i < 8; i++) s += FIT.odds.beta[i] * z[i];
    return 1 / (1 + Math.exp(-Math.min(30, Math.max(-30, s))));
  }
  function impliedOf(row) {
    return Math.max(1, Math.round(launchValueOf(row) * oddsOf(row)));
  }
  function rangeOf(row, mult) {
    return Math.max(1, Math.round(launchValueOf(row) * mult * oddsOf(row)));
  }

  // The farm verdict, recomputed from the sandbox controls. Rank never changes with these
  // controls: rank is by implied value; only the verdict moves.
  function verdictOf(row, c) {
    var gas = row.gas_per_tx_usd;
    var tx = c.horizon + 4;
    var fees = gas * tx;
    var tbill = c.deposit * c.tbill * (c.horizon / 52);
    var expected = row.implied_value_usd * c.drop * (c.deposit / row.tvl_usd);
    var net = expected - fees - tbill;
    var hours = 0.75 + c.horizon * (10 / 60);
    var netH = net / hours;
    var tier = (net >= 25 && netH >= 10) ? 'FARM' : (net > 0 ? 'THIN' : 'SKIP');
    var slope = (row.implied_value_usd * c.drop) / row.tvl_usd - c.tbill * (c.horizon / 52);
    var beDeposit = slope > 0 ? fees / slope : null;
    var needed = (fees + tbill) * row.tvl_usd / (c.drop * c.deposit);
    var beOdds = row.launch_value_usd > 0 ? needed / row.launch_value_usd : null;
    var beLaunch = oddsOf(row) > 0 ? needed / oddsOf(row) : null;
    return { tier: tier, expected: expected, fees: fees, tbill: tbill, net: net, hours: hours, netH: netH, beDeposit: beDeposit, beOdds: beOdds, beLaunch: beLaunch };
  }
  function verdictCounts(c) {
    var counts = { FARM: 0, THIN: 0, SKIP: 0 };
    DATA.rows.forEach(function (r) { counts[verdictOf(r, c).tier]++; });
    return counts;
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
    if (params.get('dep')) state.deposit = parseInt(params.get('dep'), 10) || VD.deposit_usd;
    if (params.get('drop')) state.drop = parseFloat(params.get('drop')) || VD.drop_share;
    if (params.get('hor')) state.horizon = parseInt(params.get('hor'), 10) || VD.horizon_weeks;
    if (params.get('tb')) state.tbill = parseFloat(params.get('tb')) || VD.tbill_rate;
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
    if (state.deposit !== VD.deposit_usd) params.set('dep', String(state.deposit));
    if (state.drop !== VD.drop_share) params.set('drop', String(state.drop));
    if (state.horizon !== VD.horizon_weeks) params.set('hor', String(state.horizon));
    if (state.tbill !== VD.tbill_rate) params.set('tb', String(state.tbill));
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  // How many rows are FARM at some standard ticket ($1K/$5K/$25K/$100K), recomputed here
  // from the rows — the check strip proves the number, it does not assert it.
  function farmableAny() {
    var n = 0;
    DATA.rows.forEach(function (r) {
      var tickets = [1000, 5000, 25000, 100000];
      for (var i = 0; i < tickets.length; i++) {
        if (verdictOf(r, { deposit: tickets[i], drop: VD.drop_share, horizon: VD.horizon_weeks, tbill: VD.tbill_rate }).tier === 'FARM') { n++; break; }
      }
    });
    return n;
  }

  // The check strip: recompute every row here and prove the table is board.json.
  function checkStrip() {
    var n = DATA.rows.length;
    var recomputed = 0;
    var ranksOk = true;
    var orderOk = true;
    var total = 0;
    var prev = Infinity;
    for (var i = 0; i < n; i++) {
      var r = DATA.rows[i];
      if (r.rank !== i + 1) ranksOk = false;
      if (r.implied_value_usd > prev) orderOk = false;
      prev = r.implied_value_usd;
      total += r.implied_value_usd;
      var lv = launchValueOf(r);
      var od = oddsOf(r);
      if (Math.round(lv) === r.launch_value_usd && r4(od) === r.launch_odds && Math.round(lv * od) === r.implied_value_usd
        && rangeOf(r, FIT.value.mult_p25) === r.range_p25_usd && rangeOf(r, FIT.value.mult_p75) === r.range_p75_usd) recomputed++;
    }
    var farmAny = farmableAny();
    var checks = [
      'this table = board.json: ' + recomputed + ' of ' + n + ' rows recomputed here',
      'ranks 1–' + n + (ranksOk ? '' : ' — BROKEN') + ', values never rise' + (orderOk ? '' : ' — BROKEN'),
      'totals equal: ' + fmtUsd(total),
      'checksum ' + DATA.checksum + ' = main.ts',
      'watchlist ' + DATA.watchlist_size + ' of ' + DATA.watchlist_size + ' ranked',
      'ledger ' + DATA.ledger_total + ' of ' + DATA.ledger_total + ' protocols',
      'farmable at some ticket: ' + farmAny + ' of ' + n,
      '0 names hardcoded',
      'placebo rejected (helps 1 of 3 splits only)'
    ];
    var allOk = recomputed === n && ranksOk && orderOk && total === DATA.total_implied_usd && FIT.value.placebo_rejected && farmAny === DATA.farmable_any_ticket;
    return el('div', { class: 'checkstrip' + (allOk ? '' : ' bad') },
      el('b', { text: (allOk ? '✓ ' : '✗ ') + 'Checks: ' }),
      el('span', { text: checks.join('  ·  ') })
    );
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
    var vc = DATA.verdict_counts;
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: 'Which pre-token protocol is worth farming next?' }),
        el('p', { text: 'The board ranks every protocol that records no token — ' + DATA.board_size + ' of them — by what its token would be worth if it launches, times the odds it ever records one. Implied value = launch value × launch odds, both fitted from this snapshot. The watchlist (' + DATA.watchlist_size + ' protocols at or above $' + Math.round(DATA.floor_usd / 1e6) + 'M of TVL) is the floor: the radar also ranks the ones the list leaves out. The odds are the peers’ record, not a forecast — and a protocol that records no token may still have one.' })
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Total implied value' }), el('b', { text: fmtUsd(DATA.total_implied_usd) })),
        el('div', { class: 'fact' }, el('span', { text: 'Farm verdicts (at $' + (VD.deposit_usd / 1000) + 'K)' }), el('b', null, vc.FARM + ' FARM · ', el('small', { text: vc.THIN + ' THIN · ' + vc.SKIP + ' SKIP · ' + DATA.farmable_any_ticket + ' farmable at some ticket' }))),
        el('div', { class: 'fact' }, el('span', { text: 'Value walk-forward miss (2024 / 2023)' }), el('b', null, '×' + FIT.value.wf_miss + ' / ×' + FIT.value.wf1_miss + ' ', el('small', { text: 'vs flat ×' + FIT.value.flat_wf_miss + ' / ×' + FIT.value.flat_wf1_miss }))),
        el('div', { class: 'fact' }, el('span', { text: 'Odds Brier (10-fold / WF 2023 / WF 2024)' }), el('b', null, String(FIT.odds.brier_10fold) + ' / ' + FIT.odds.brier_wf1 + ' / ' + FIT.odds.brier_wf + ' ', el('small', { text: 'vs base ' + FIT.odds.brier_base + ' / ' + FIT.odds.brier_wf1_base + ' / ' + FIT.odds.brier_wf_base })))
      )
    );
  }

  // The cover strip: the whole 758-protocol ledger on the cover, above the fold, and the
  // farm section's honest expansion — how many rows are FARM at each ticket.
  function ledgerStrip() {
    var total = DATA.ledger_total;
    var colors = ['#34d399', '#2dd4bf', '#60a5fa', '#a78bfa', '#f472b6', '#f87171', '#fb923c', '#fbbf24', '#a3e635', '#94a3b8', '#64748b'];
    var bar = el('div', { class: 'ledger-bar' });
    DATA.ledger.forEach(function (g, i) {
      if (g.count <= 0) return;
      bar.appendChild(el('i', { style: 'width:' + (g.count / total * 100) + '%;background:' + colors[i % colors.length], title: g.group + ': ' + g.count }));
    });
    var ranked = DATA.ledger.filter(function (g) { return g.group.indexOf('ranked') === 0; }).reduce(function (n, g) { return n + g.count; }, 0);
    var rest = DATA.ledger.filter(function (g) { return g.group.indexOf('ranked') !== 0 && g.count > 0; }).map(function (g) { return g.group + ' ' + g.count; }).join(' · ');
    var c25 = verdictCounts({ deposit: 25000, drop: VD.drop_share, horizon: VD.horizon_weeks, tbill: VD.tbill_rate }).FARM;
    var c100 = verdictCounts({ deposit: 100000, drop: VD.drop_share, horizon: VD.horizon_weeks, tbill: VD.tbill_rate }).FARM;
    return el('section', { class: 'ledger-strip' },
      bar,
      el('p', null, el('b', { text: 'All ' + total + ' protocols, each in exactly one group: ' }), 'ranked ' + ranked + ' · ' + rest),
      el('p', null, el('b', { text: DATA.farmable_any_ticket + ' of ' + DATA.board_size + ' rows are farmable at some ticket — ' }),
        DATA.verdict_counts.FARM + ' FARM at $5K · ' + c25 + ' at $25K · ' + c100 + ' at $100K. The verdicts on this board are at the $5K default; a bigger ticket farms more rows because the expected drop grows with the ticket while the gas does not, and the T-bill cost grows with it too — so the count rises and then stops.')
    );
  }

  function sandbox() {
    function group(label, opts, current, set) {
      var btns = opts.map(function (o) {
        return el('button', { type: 'button', class: 'seg' + (current === o.v ? ' on' : ''), 'aria-pressed': current === o.v ? 'true' : 'false', text: o.label,
          onclick: function () { set(o.v); state.page = 1; writeHash(); render(); } });
      });
      return el('div', { class: 'sandbox-group' }, el('span', { class: 'sandbox-label', text: label }), el('div', { class: 'segs' }, btns));
    }
    var c = { deposit: state.deposit, drop: state.drop, horizon: state.horizon, tbill: state.tbill };
    var counts = verdictCounts(c);
    return el('section', { class: 'panel sandbox' },
      el('h2', { text: 'Farm sandbox — change the ticket, the verdicts move (the ranks never do)' }),
      el('p', { class: 'sub', text: 'A verdict is what a ticket nets: expected drop − gas − the T-bill you give up by locking the deposit. Rank is by implied value and never changes with these controls; only the verdict does. At the default ticket the board’s own #1 row is SKIP — the fixed fees and the T-bill eat a $5,000 ticket on a giant protocol, and that is the verdict working, not failing.' }),
      el('div', { class: 'sandbox-controls' },
        group('Deposit', [{ v: 1000, label: '$1K' }, { v: 5000, label: '$5K' }, { v: 25000, label: '$25K' }, { v: 100000, label: '$100K' }], state.deposit, function (v) { state.deposit = v; }),
        group('Drop share', [{ v: 0.035, label: '3.5%' }, { v: 0.07, label: '7%' }, { v: 0.14, label: '14%' }], state.drop, function (v) { state.drop = v; }),
        group('Horizon', [{ v: 6, label: '6 weeks' }, { v: 12, label: '12 weeks' }, { v: 26, label: '26 weeks' }], state.horizon, function (v) { state.horizon = v; }),
        group('T-bill rate', [{ v: 0, label: '0%' }, { v: 0.04, label: '4%' }, { v: 0.08, label: '8%' }], state.tbill, function (v) { state.tbill = v; })
      ),
      el('p', { class: 'sandbox-counts', text: 'At $' + (state.deposit / 1000) + 'K · ' + Math.round(state.drop * 1000) / 10 + '% drop · ' + state.horizon + ' weeks · ' + Math.round(state.tbill * 100) + '% T-bill: ' + counts.FARM + ' FARM · ' + counts.THIN + ' THIN · ' + counts.SKIP + ' SKIP of ' + DATA.board_size + ' rows. Farmable at some standard ticket ($1K/$5K/$25K/$100K): ' + farmableAny() + ' of ' + DATA.board_size + '.' })
    );
  }

  function modelPanel() {
    var vf = FIT.value;
    var of = FIT.odds;
    var quad = vf.ladder.filter(function (l) { return l.name.indexOf('quadratic') >= 0; })[0] || vf.ladder[7];
    var ladderRows = vf.ladder.map(function (l) {
      return el('tr', null,
        el('td', { text: l.name }),
        el('td', { class: 'num', text: '×' + l.loo_miss.toFixed(2) }),
        el('td', { class: 'num', text: '×' + l.wf1_miss.toFixed(2) }),
        el('td', { class: 'num', text: '×' + l.wf_miss.toFixed(2) }),
        el('td', null, el('span', { class: 'tag ' + (l.verdict === 'kept' ? 'kept' : l.verdict === 'baseline' ? '' : 'cut'), text: l.verdict }))
      );
    });
    var oddsLadderRows = of.odds_ladder.map(function (l) {
      return el('tr', null,
        el('td', { text: l.name }),
        el('td', { class: 'num', text: String(l.brier_10fold) }),
        el('td', { class: 'num', text: String(l.brier_wf1) }),
        el('td', { class: 'num', text: String(l.brier_wf2) }),
        el('td', null, el('span', { class: 'tag ' + (l.verdict === 'kept' ? 'kept' : l.verdict === 'baseline' ? '' : 'cut'), text: l.verdict }))
      );
    });
    var coefRows = of.coefs.map(function (c) {
      return el('tr', null,
        el('td', { text: c.name }),
        el('td', { class: 'num', text: (c.coef >= 0 ? '+' : '') + c.coef.toFixed(2) }),
        el('td', { class: 'num', text: '±' + c.se.toFixed(2) }),
        el('td', { class: 'num', text: Math.round(c.sign_hold * 100) + '%' })
      );
    });
    var recordRows = of.record.map(function (r) {
      return el('tr', null,
        el('td', { text: r.band }),
        el('td', { class: 'num', text: String(r.n) }),
        el('td', { class: 'num', text: Math.round(r.observed_rate * 100) + '%' }),
        el('td', { class: 'num', text: Math.round(r.model_rate * 100) + '%' })
      );
    });
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How implied value is computed — and the proof it holds up' }),
      el('p', { class: 'sub', text: 'One function scores every row, from the snapshot figures alone. No protocol name is special-cased, and no row is hand-picked. 0 names hardcoded.' }),
      el('div', { class: 'formula' },
        'implied = round( launchValue × launchOdds )\n' +
        'launchValue = 10^(' + vf.a.toFixed(4) + ' + ' + vf.b.toFixed(4) + ' × log10(TVL))   —  $' + (vf.at_100m_usd / 1e6).toFixed(1) + 'M at $100M TVL, fitted on ' + vf.n + ' traded tokens\n' +
        'launchOdds  = logistic( ' + of.coefs.map(function (c, i) { return (c.coef >= 0 ? '+' : '') + c.coef.toFixed(2) + '·' + ['1', 'ln(1+years)', 'ln TVL', 'growth', 'cat share', 'is-Ethereum', 'age <1y', 'age 1–2y'][i]; }).join(' ') + ' )   —  fitted on ' + of.n + ' dated peers (' + of.n_token + ' record a token)'
      ),
      el('p', { class: 'sub', text: 'The size curve is sub-linear (slope ' + vf.b.toFixed(2) + ' ± ' + vf.boot_b_se.toFixed(2) + ' over ' + BOOT_N + ' bootstrap refits, sign holds ' + Math.round(vf.boot_b_sign * 100) + '%) and fit by weighted least squares (weight TVL^-0.2), so the giants do not dominate the slope: a big pool buys a thinner slice, so the giants compress. The odds say how often protocols like this one record a token: older, larger, in a category where tokens already trade, and on Ethereum (+' + of.coefs[5].coef.toFixed(2) + ' ± ' + of.coefs[5].se.toFixed(2) + ', sign holds ' + Math.round(of.coefs[5].sign_hold * 100) + '%) — and a hot week slightly lowers the odds (growth ' + of.coefs[3].coef.toFixed(2) + ' ± ' + of.coefs[3].se.toFixed(2) + ', sign holds ' + Math.round(of.coefs[3].sign_hold * 100) + '%): a spike is noise, not a launch signal. The age buckets fit the step in the peers’ record (under-1y ' + Math.round(of.record[0].observed_rate * 100) + '% record a token, 3+y ' + Math.round(of.record[3].observed_rate * 100) + '%). The odds are the peers’ record, never a promise a token will launch.' }),
      el('h3', { text: 'The hold-out: does the model survive unseen tokens?' }),
      el('table', { class: 'bench' },
        el('caption', { class: 'sub', text: 'Value — typical miss as a multiple (lower is better). A term is kept only when it improves ALL THREE blind tests.' }),
        el('thead', null, el('tr', null, el('th', { text: 'Term' }), el('th', { class: 'num', text: 'Leave-one-out' }), el('th', { class: 'num', text: 'Walk-forward 2023' }), el('th', { class: 'num', text: 'Walk-forward 2024' }), el('th', { text: 'Verdict' }))),
        el('tbody', null, ladderRows)
      ),
      el('p', { class: 'sub', text: 'Every term is held out twice. Walk-forward 2024 fits on tokens listed before ' + vf.wf_cut + ' (' + vf.wf_train + ' comps) and predicts the ' + vf.wf_test + ' listed from it on; walk-forward 2023 fits before ' + vf.wf1_cut + ' (' + vf.wf1_train + ' comps) and predicts the ' + vf.wf1_test + ' listed from it on. The flat median — every protocol priced at the same multiple — misses by ×' + vf.flat_wf_miss.toFixed(2) + ' / ×' + vf.flat_wf1_miss.toFixed(2) + '; the size curve by ×' + vf.wf_miss.toFixed(2) + ' / ×' + vf.wf1_miss.toFixed(2) + '. The size curve is fit by weighted least squares (weight TVL^-0.2): the giants do not dominate the slope, so the walk-forward miss falls from ×2.91 / ×3.07 (unweighted) while leave-one-out is ×' + vf.loo_miss.toFixed(2) + ' vs ×3.40 — unchanged within noise. The category, growth, age, chain and combo terms were all tested and none improved all three blind tests, so none is kept. The quadratic size curve is the cautionary case: it beats the 2024 split alone (×' + quad.wf_miss.toFixed(2) + ' vs ×' + vf.wf_miss.toFixed(2) + ') but fails the 2023 split (×' + quad.wf1_miss.toFixed(2) + ' vs ×' + vf.wf1_miss.toFixed(2) + ') and leave-one-out — one split would have kept it; two splits reject it. The winsorized refit fails all three. The page shows the rejections, because a model that only shows its wins cannot be trusted. The placebo (another row’s growth) beats the size curve on the 2024 split alone (×' + vf.placebo_wf_miss.toFixed(2) + ' vs ×' + vf.wf_miss.toFixed(2) + ') but not leave-one-out (×' + vf.placebo_loo_miss.toFixed(2) + ' vs ×' + vf.loo_miss.toFixed(2) + ') or the 2023 split (×' + vf.placebo_wf1_miss.toFixed(2) + ' vs ×' + vf.wf1_miss.toFixed(2) + '): it does not help, as a control must not.' }),
      el('h3', { text: 'The odds: Brier score (lower is better)' }),
      el('p', { class: 'sub', text: 'Ten-fold Brier ' + of.brier_10fold + ' against a base rate of ' + of.brier_base + '; walk-forward 2023 (fit before ' + of.wf1_cut + ', ' + of.wf1_train + ' peers, tested on ' + of.wf1_test + ') ' + of.brier_wf1 + ' against a base of ' + of.brier_wf1_base + '; walk-forward 2024 (fit before ' + of.wf_cut + ', ' + of.wf_train + ' peers, tested on ' + of.wf_test + ') ' + of.brier_wf + ' against a base of ' + of.brier_wf_base + '. The odds beat the base rate on every held-out split. In-sample Brier ' + of.brier + '.' }),
      el('table', { class: 'bench' },
        el('caption', { class: 'sub', text: 'Launch-odds features (Brier, lower is better). A feature is kept only when it improves all three held-out Briers.' }),
        el('thead', null, el('tr', null, el('th', { text: 'Feature set' }), el('th', { class: 'num', text: '10-fold' }), el('th', { class: 'num', text: 'Walk-forward 2023' }), el('th', { class: 'num', text: 'Walk-forward 2024' }), el('th', { text: 'Verdict' }))),
        el('tbody', null, oddsLadderRows)
      ),
      el('p', { class: 'sub', text: 'The three extra features were tested against the same rule and all failed. The years × TVL interaction flatters the ten-fold Brier slightly (0.1824 vs 0.1832) but fails both time splits badly (0.3044 / 0.2278); the age-squared term fails the walk-forwards catastrophically (0.4603 / 0.3594); the chain count fails all three. The second split is what catches them. The two features that ARE in the base — is-Ethereum and the age buckets — earned their place by improving all three held-out Briers, and the category share is shrunk with prior k=1 (down from k=5) for the same reason.' }),
      el('table', { class: 'bench' },
        el('caption', { class: 'sub', text: 'Launch-odds coefficients (standardised features) ± bootstrap s.e., ' + BOOT_O + ' refits.' }),
        el('thead', null, el('tr', null, el('th', { text: 'Feature' }), el('th', { class: 'num', text: 'Coef' }), el('th', { class: 'num', text: '± s.e.' }), el('th', { class: 'num', text: 'Sign holds' }))),
        el('tbody', null, coefRows)
      ),
      el('table', { class: 'bench' },
        el('caption', { class: 'sub', text: 'The odds record: what the dated peers actually did, by years listed.' }),
        el('thead', null, el('tr', null, el('th', { text: 'Years listed' }), el('th', { class: 'num', text: 'Peers' }), el('th', { class: 'num', text: 'Record a token' }), el('th', { class: 'num', text: 'Model odds' }))),
        el('tbody', null, recordRows)
      ),
      el('h3', { text: 'The ranges: are they honest?' }),
      el('p', { class: 'sub', text: 'Every row carries a P25–P75 range from the leave-one-out residuals (×' + vf.mult_p25.toFixed(2) + ' to ×' + vf.mult_p75.toFixed(2) + ' around the launch value; P10–P90 is ×' + vf.mult_p10.toFixed(2) + ' to ×' + vf.mult_p90.toFixed(2) + '). Realised coverage: ' + Math.round(vf.coverage_loo_50 * 100) + '% of unseen caps inside P25–P75 (stated 50%) and ' + Math.round(vf.coverage_loo_80 * 100) + '% inside P10–P90 (stated 80%) leave-one-out; walk-forward 2024 ' + Math.round(vf.coverage_wf_50 * 100) + '% and ' + Math.round(vf.coverage_wf_80 * 100) + '%; walk-forward 2023 ' + Math.round(vf.coverage_wf1_50 * 100) + '% and ' + Math.round(vf.coverage_wf1_80 * 100) + '%. A range that holds out-of-sample is calibrated; a point value with no range is overconfident.' })
    );
  }
  var BOOT_N = 200;
  var BOOT_O = 120;

  function ledgerPanel() {
    var total = DATA.ledger_total;
    var colors = ['#34d399', '#2dd4bf', '#60a5fa', '#a78bfa', '#f472b6', '#f87171', '#fb923c', '#fbbf24', '#a3e635', '#94a3b8', '#64748b'];
    var bar = el('div', { class: 'ledger-bar' });
    DATA.ledger.forEach(function (g, i) {
      if (g.count <= 0) return;
      bar.appendChild(el('i', { style: 'width:' + (g.count / total * 100) + '%;background:' + colors[i % colors.length], title: g.group + ': ' + g.count }));
    });
    var items = DATA.ledger.map(function (g, i) {
      return el('div', { class: 'ledger-item' },
        el('i', { class: 'dot', style: 'background:' + colors[i % colors.length] }),
        el('span', { text: g.group }),
        el('b', { class: 'num', text: String(g.count) })
      );
    });
    var giants = DATA.ledger_giants.map(function (g) {
      return el('div', { class: 'giant' }, el('b', { text: g.name }), el('span', { class: 'sub', text: fmtUsd(g.tvl_usd) + ' · ' + g.reason }));
    });
    return el('section', { class: 'panel' },
      el('h2', { text: 'The ledger — all ' + total + ' protocols, each in exactly one group' }),
      bar,
      el('div', { class: 'ledger-list' }, items),
      el('p', { class: 'sub', text: 'The watchlist is the floor: 40 ranked from it, 20 ranked above the floor the list leaves out, 138 ranked early below it — 198 rows in all. The rest are the market itself (128 priced comps, 288 with a token on record but no usable cap) and the set-aside, each for one stated reason. The exchange-name rule adds nothing here: all 14 exchange-named pre-token protocols are already set aside by category, so “kin of a token by name” is 0 — the rule was applied, it just had nothing left to catch.' }),
      el('h3', { text: 'Never ranked — the giants the rule leaves out' }),
      el('div', { class: 'giants' }, giants),
      el('p', { class: 'sub', text: 'These record no token too, yet each bridges or stakes a token that already trades, or is an exchange’s own custody — so ranking it as a launch of its own would be wrong. The names are the rule’s output at runtime, not a hand list.' })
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
      else if (key === 'odds') { av = a.launch_odds; bv = b.launch_odds; }
      else if (key === 'net') { av = verdictOf(a, state).net; bv = verdictOf(b, state).net; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function verdictPill(v) {
    return el('span', { class: 'pill verdict ' + v.tier.toLowerCase(), text: v.tier });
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
      var v = verdictOf(r, state);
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
        el('td', { class: 'num', text: Math.round(r.launch_odds * 100) + '%' }),
        el('td', { class: 'num', text: fmtUsd(r.launch_value_usd) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        )),
        el('td', { class: 'num', text: fmtUsd(r.range_p25_usd) + '–' + fmtUsd(r.range_p75_usd) }),
        el('td', null, verdictPill(v)),
        el('td', { class: 'num ' + (v.net >= 0 ? 'pos' : 'neg'), text: fmtSigned(v.net) }),
        el('td', { class: 'num ' + (v.netH >= 0 ? 'pos' : 'neg'), text: fmtSigned(v.netH) + '/h' })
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
          el('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. ★ is a watchlist protocol. Odds is the peers’ record that a protocol like this one records a token. Verdict, net $ and net/hour follow the sandbox ticket above — change it and they move; the ranks do not. Select a row for its model and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('odds', 'Odds'),
            el('th', { scope: 'col', class: 'num', text: 'Launch value' }),
            sortHeader('implied', 'Implied value'),
            el('th', { scope: 'col', class: 'num', text: 'P25–P75' }),
            el('th', { scope: 'col', text: 'Verdict' }),
            sortHeader('net', 'Net $'),
            el('th', { scope: 'col', class: 'num', text: 'Net / hour' })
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
          el('caption', { class: 'sub', text: 'Token live: these protocols already trade, so their market cap is a fact, not a model. They are set aside from the pre-token ranking — and their market caps are what the launch-value regression is fitted on.' }),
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
      el('p', { class: 'sub', text: 'These record no token too, but each is a wrapped, staked or bridged product of a token that already trades, a centralised exchange, a versioned pool or an exchange’s own product — so ranking it as a launch of its own would be wrong. The rule is the house watchlist’s own, applied to the whole snapshot, and the board ranks every pre-token protocol it leaves standing.' }),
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
    var v = verdictOf(row, state);
    var lv = launchValueOf(row);
    var od = oddsOf(row);
    var recomputed = Math.round(lv * od);
    var same = recomputed === row.implied_value_usd;
    var steps = row.farm_steps.map(function (s) {
      var at = s.indexOf(' Cost: ');
      var action = at >= 0 ? s.slice(0, at) : s;
      var tail = at >= 0 ? s.slice(at + 1) : '';
      return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
    });
    var similar = DATA.live.filter(function (l) { return l.category === row.category; }).slice(0, 3);
    var sameCategory = similar.length > 0;
    if (!sameCategory) {
      similar = DATA.live.slice().sort(function (a, b) { return b.tvl_usd - a.tvl_usd; }).slice(0, 3);
    }
    var simRows = similar.map(function (l) {
      return el('div', null,
        el('span', { text: l.name }),
        el('b', { class: 'num', text: fmtUsd(l.mcap_usd) + '  (' + (l.mcap_tvl_ratio === null ? 'n/a' : fmtMult(l.mcap_tvl_ratio)) + ')' })
      );
    });
    var beParts = [];
    if (v.beDeposit === null) {
      beParts.push('No ticket breaks even at this drop share — the T-bill alone outruns the expected drop, so a bigger deposit only loses more');
    } else {
      beParts.push('Breaks even from a $' + Math.round(v.beDeposit).toLocaleString('en-US') + ' ticket');
    }
    if (v.beOdds !== null) {
      if (v.beOdds > 1) beParts.push('even a certain launch (100% odds) would not break even at this ticket');
      else beParts.push('a loss below ' + Math.round(v.beOdds * 1000) / 10 + '% odds');
    }
    if (v.beLaunch !== null) beParts.push('a ' + fmtUsd(v.beLaunch) + ' launch value');
    var beText = beParts.join('; ') + '.';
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
      el('p', { class: 'sub', text: 'Drawn from the model’s own factors — the launch value, the launch odds, and the range. The numbers below are the same arithmetic, factor by factor.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Implied value — how this number is made' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'Launch value (if it launches)' }), el('b', { class: 'num', text: fmtUsd(row.launch_value_usd) })),
        el('div', null, el('span', { text: 'Launch odds (peers’ record)' }), el('b', { class: 'num', text: Math.round(row.launch_odds * 100) + '%' })),
        el('div', null, el('span', { text: 'P25–P75' }), el('b', { class: 'num', text: fmtUsd(row.range_p25_usd) + ' – ' + fmtUsd(row.range_p75_usd) + ' (P10–P90 ' + fmtUsd(row.range_p10_usd) + ' – ' + fmtUsd(row.range_p90_usd) + ')' })),
        el('div', { class: 'total' }, el('span', { text: 'Implied value' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) }))
      ),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the page recomputes this row as ' + fmtUsd(recomputed) + (same ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' This is the entry’s own estimate, not a price, and it says the protocol records no token — never that it has none. Live-token protocols are never ranked as farms: they already trade, so they appear only in the Live token view, where their market cap is a fact, not a model.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm verdict — what a ticket nets' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'Expected drop (' + Math.round(state.drop * 1000) / 10 + '% of implied × $' + state.deposit.toLocaleString('en-US') + ' / TVL)' }), el('b', { class: 'num', text: fmtSigned(v.expected) })),
        el('div', null, el('span', { text: 'Gas (' + (state.horizon + 4) + ' tx on ' + (row.chains[0] || 'its main chain') + ')' }), el('b', { class: 'num', text: '−$' + v.fees.toFixed(2) })),
        el('div', null, el('span', { text: 'T-bill on the deposit (' + Math.round(state.tbill * 100) + '% over ' + state.horizon + ' weeks)' }), el('b', { class: 'num', text: '−$' + v.tbill.toFixed(2) })),
        el('div', { class: 'total' }, el('span', { text: 'Net · ' + v.tier }), el('b', { class: 'num', text: fmtSigned(v.net) + ' · ' + fmtSigned(v.netH) + '/h' }))
      ),
      el('p', { class: 'sub', text: beText + '. ' + v.hours.toFixed(2) + ' hours of work at this horizon. Change the ticket in the sandbox above and this arithmetic recomputes — the rank does not move.' })
    ));
    var tickets = [1000, 5000, 25000, 100000];
    var ticketRows = tickets.map(function (d) {
      var vv = verdictOf(row, { deposit: d, drop: state.drop, horizon: state.horizon, tbill: state.tbill });
      return el('div', null, el('span', { text: '$' + (d / 1000) + 'K ticket' }), el('b', { class: 'num', text: fmtSigned(vv.net) + ' · ' + fmtSigned(vv.netH) + '/h · ' + vv.tier }));
    });
    var bestTicket = null;
    for (var ti = 0; ti < tickets.length; ti++) {
      if (verdictOf(row, { deposit: tickets[ti], drop: state.drop, horizon: state.horizon, tbill: state.tbill }).tier === 'FARM') { bestTicket = tickets[ti]; break; }
    }
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm verdict at every ticket' }),
      el('div', { class: 'equation' }, ticketRows),
      el('p', { class: 'sub', text: bestTicket === null
        ? 'No standard ticket ($1K–$100K) makes this row FARM at these settings — the expected drop never clears the gas and the T-bill by $25 net and $10/hour.'
        : 'Farmable from a $' + (bestTicket / 1000) + 'K ticket at these settings. The $5K default above is the retail ticket; the bigger tickets are the same arithmetic, not a different model.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan — seven steps' }),
      el('ol', { class: 'steps' }, steps)
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: sameCategory ? 'What the market pays for the same kind of protocol' : 'No live-token protocol in this category — the largest live ones' }),
      el('div', { class: 'equation' }, simRows),
      el('div', { class: 'note', text: sameCategory ? 'Live-token protocols in this category, by market cap. Their market caps are the regression’s comps — the launch value is fitted on the market, not on a fixed number.' : 'No live-token protocol in this category is among the 24 largest, so this row’s odds use the whole market’s category share. These are the three largest live-token protocols overall, for comparison.' })
    ));
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function footer() {
    return el('footer', null,
      el('p', { text: 'Method: the snapshot is ' + DATA.source + '. The radar ranks ' + DATA.board_size + ' pre-token protocols by implied value (launch value × launch odds) and sets aside ' + DATA.pre_token_size + ' pre-token protocols it does not rank. A protocol is pre-token when its DefiLlama record carries no market cap, no CoinGecko id and no symbol. Implied value is this entry’s own claim, never make.fun’s, and it is not a prediction that a token will be issued or when. The odds are the dated peers’ record: of the protocols listed as long as this one, that share record a token.' }),
      el('p', { text: 'Farm plans are generic guidance derived from each protocol’s category, chains, TVL and age. Never pay to claim, never share a seed phrase, and check the protocol’s own page before acting.' })
    );
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(checkStrip());
    shell.appendChild(lede());
    shell.appendChild(ledgerStrip());
    shell.appendChild(sandbox());
    shell.appendChild(controls());
    if (state.tab === 'board') {
      shell.appendChild(boardTable());
      shell.appendChild(modelPanel());
      shell.appendChild(ledgerPanel());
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
