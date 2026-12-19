/* Sections added December 2026: self-employed businesses, SBA loans, county economy (BEA),
   commuting (LEHD), population change, new homes (building permits), farms (USDA) and home internet.
   Every section follows the county picker: one county when one is selected, else all 13. */
(function () {
  const f = (k, v) => window.smtnFmt(k, v);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; };
  const pick = () => dash.params().county || '';
  const where = () => (pick() ? window.smtnCountyName(pick()) + ' County' : 'the 13-county region');
  const get = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; };
  const failed = (id) => dash.data(id).status === 'error';
  const sum = (rows, k) => { let s = 0, n = 0; rows.forEach((r) => { if (r[k] !== null && r[k] !== undefined) { s += Number(r[k]); n++; } }); return n ? s : null; };
  const pct = (a, b) => (a !== null && b ? Math.round((a - b) / b * 1000) / 10 : null);
  const mine = (rows, key = 'fips') => rows.filter((r) => (pick() ? r[key] === pick() : r[key] !== '000'));
  const empty = (box, id) => box.replaceChildren(el('div', 'smtn-note', failed(id) ? 'This section could not load.' : '—'));

  function kpis(box, items) {
    box.replaceChildren(...items.map(([label, val, sub]) => {
      const c = el('div', 'smtn-card');
      c.append(el('div', 'smtn-k-label', label), el('div', 'smtn-k-val', val));
      if (sub) c.append(el('div', 'smtn-k-sub', sub));
      return c;
    }));
  }

  function bars(box, rows, color) {
    rows = rows.filter((r) => r.value !== null && r.value !== undefined);
    if (!rows.length) { box.replaceChildren(el('div', 'smtn-note', '—')); return; }
    const max = Math.max(...rows.map((r) => Number(r.value) || 0)) || 1;
    const p = pick();
    box.replaceChildren(...rows.map((r) => {
      const isHl = r.fips && p && r.fips === p;
      const row = el('div', 'smtn-bar-row' + (isHl ? ' is-hl' : ''));
      const lab = el('span', 'smtn-bar-label', r.label); lab.title = r.label;
      const tr = el('div', 'smtn-bar-track'); const fill = el('div', 'smtn-bar-fill');
      fill.style.width = ((Number(r.value) || 0) / max * 100) + '%';
      fill.style.background = (r.fips && p && !isHl) ? 'var(--cds-chart-muted)' : (color || 'var(--nova-orange)');
      tr.append(fill);
      row.append(lab, tr, el('span', 'smtn-bar-val', r.text));
      if (r.title) row.title = r.title;
      if (r.fips) {
        row.classList.add('is-click'); row.tabIndex = 0;
        const go = () => dash.setParams({county: p === r.fips ? null : r.fips});
        row.onclick = go;
        row.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
      }
      return row;
    }));
  }

  /* Yearly columns. series: [{k, label, color}], stacked when more than one. */
  function yearBars(box, rows, series, fmt, aria, dom) {
    if (!rows.length) { box.replaceChildren(el('div', 'smtn-note', '—')); return; }
    const W = Math.max(280, box.clientWidth || 600), H = 230, m = {t: 10, r: 8, b: (box.clientWidth || 600) < 560 ? 44 : 26, l: 56};
    const x = d3.scaleBand().domain(rows.map((d) => d.label || d.year)).range([m.l, W - m.r]).padding(0.2);
    const tot = (d) => series.reduce((s, q) => s + Math.max(0, Number(d[q.k]) || 0), 0);
    const lo = Math.min(0, d3.min(rows, (d) => series.reduce((s, q) => s + Math.min(0, Number(d[q.k]) || 0), 0)));
    const y = dom ? d3.scaleLinear().domain(dom).range([H - m.b, m.t]) : d3.scaleLinear().domain([lo, d3.max(rows, tot) || 1]).nice().range([H - m.b, m.t]);
    const tf = fmt === 'usdShort' ? (v) => f('usdShort', v) : d3.format('~s');
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', aria);
    const ax = svg.append('g').attr('transform', `translate(0,${dom ? H - m.b : y(0)})`).call(d3.axisBottom(x).tickSizeOuter(0));
    if (x.bandwidth() < 30) ax.selectAll('text').attr('transform', 'rotate(-45)').attr('text-anchor', 'end').attr('dx', '-0.4em').attr('dy', '0.5em');
    if (lo < 0) ax.selectAll('text').attr('y', H - m.b - y(0) + 8);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call((dom ? (() => { const r = dom[1] - dom[0]; const st = [1, 2, 2.5, 5].flatMap((m) => [1e2, 1e3, 1e4, 1e5].map((p) => m * p)).sort((p, q) => p - q).find((v) => r % v === 0 && r / v >= 4 && r / v <= 8); return st ? d3.axisLeft(y).tickValues(d3.range(dom[0], dom[1] + st / 2, st)) : d3.axisLeft(y).ticks(5); })() : d3.axisLeft(y).ticks(5)).tickFormat(tf).tickSize(-(W - m.l - m.r))).call((g) => g.select('.domain').remove()).call((g) => g.selectAll('.tick line').attr('stroke-opacity', 0.6));
    const tip = el('div', 'smtn-tip'); tip.hidden = true;
    const g = svg.append('g');
    rows.forEach((d) => {
      let pos = 0, neg = 0;
      series.forEach((q) => {
        const v = Number(d[q.k]) || 0;
        const base = v >= 0 ? pos : neg;
        const top = dom ? y(v) : Math.min(y(base), y(base + v)), h = dom ? y(dom[0]) - y(v) : Math.abs(y(base + v) - y(base));
        g.append('rect').attr('x', x(d.label || d.year)).attr('width', x.bandwidth()).attr('y', top).attr('height', Math.max(0, h)).attr('rx', 1.5).attr('fill', q.color)
          .on('mousemove', (ev) => {
            tip.replaceChildren(el('b', null, String(d.label || d.year)), ...series.map((s) => el('div', null, s.label + ': ' + f(fmt, d[s.k]))), ...(d.note ? [el('div', null, d.note)] : []));
            tip.hidden = false;
            const [px, py] = d3.pointer(ev, box);
            tip.style.left = Math.max(0, Math.min(px + 12, box.clientWidth - (tip.offsetWidth || 160))) + 'px';
            tip.style.top = Math.max(0, py - 50) + 'px';
          })
          .on('mouseleave', () => { tip.hidden = true; });
        if (series.length > 1) { if (v >= 0) pos += v; else neg += v; }
      });
    });
    const out = [svg.node(), tip];
    if (series.length > 1) {
      const lg = el('div', 'smtn-legend');
      series.forEach((s) => { const sw = el('span', 'smtn-sw'); sw.style.background = s.color; lg.append(sw, document.createTextNode(s.label + ' ')); });
      out.push(lg);
    }
    box.replaceChildren(...out);
  }

  /* County table rows: cells are [text, sortValue]. Clicking a row selects the county. */
  function rowsTable(tb, rows, cells, total) {
    const p = pick();
    const mk = (r, isTotal) => {
      const tr = el('tr', isTotal ? 'is-total' : 'is-click' + (p && r.fips === p ? ' is-hl' : ''));
      if (!isTotal && r.fips) {
        tr.tabIndex = 0;
        const go = () => dash.setParams({county: p === r.fips ? null : r.fips});
        tr.onclick = go;
        tr.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
      }
      cells(r).forEach((c) => tr.append(el('td', null, c)));
      return tr;
    };
    tb.replaceChildren(...rows.map((r) => mk(r, false)), ...(total ? [mk(total, true)] : []));
  }
  const pop = () => {
    const p = get('popest');
    if (!p) return {};
    const out = {};
    p.rows.filter((r) => r.year === p.vintage).forEach((r) => { out[r.fips] = r.population; });
    out.region = Object.keys(out).filter((k) => k !== '000').reduce((s, k) => s + out[k], 0);
    return out;
  };
  const popOf = () => { const P = pop(); return pick() ? P[pick()] : P.region; };
  const NAMES = [];

  /* ---------- 1. Self-employed businesses (Census Nonemployer Statistics) ---------- */
  dash.draw('nes-kpis', (box) => {
    const d = get('nes'); if (!d) return empty(box, 'nes');
    const tot = d.filter((r) => r.naics === '00');
    const last = Math.max(...tot.map((r) => r.year)), first = Math.min(...tot.map((r) => r.year));
    const at = (y) => mine(tot.filter((r) => r.year === y));
    const b = sum(at(last), 'businesses'), b1 = sum(at(last - 1), 'businesses'), b0 = sum(at(first), 'businesses');
    const rc = sum(at(last), 'receipts');
    const P = popOf();
    kpis(box, [
      ['Self-employed businesses, ' + last, f('int', b), f('spct', pct(b, b1)) + ' vs. ' + (last - 1)],
      ['Change since ' + first, f('spct', pct(b, b0)), f('signed', b !== null && b0 !== null ? b - b0 : null) + ' businesses'],
      ['Their total sales', f('usdShort', rc), 'Receipts in ' + last],
      ['Average sales per business', f('usd', b ? rc / b : null), 'Per year'],
      ['Per 1,000 residents', f('dec1', P && b ? b / P * 1000 : null), 'Self-employment density']
    ]);
  });
  dash.draw('nes-chart', (box) => {
    const d = get('nes'); if (!d) return empty(box, 'nes');
    const tot = mine(d.filter((r) => r.naics === '00'));
    const years = [...new Set(tot.map((r) => r.year))].sort();
    yearBars(box, years.map((y) => ({year: y, businesses: sum(tot.filter((r) => r.year === y), 'businesses')})), [{k: 'businesses', label: 'Self-employed businesses', color: 'var(--nova-deep)'}], 'int', 'Self-employed businesses by year');
  });
  dash.draw('nes-sectors', (box) => {
    const d = get('nes'); if (!d) return empty(box, 'nes');
    const last = Math.max(...d.map((r) => r.year));
    const rows = mine(d.filter((r) => r.year === last && r.naics !== '00'));
    const by = {};
    rows.forEach((r) => { if (r.businesses !== null) by[r.sector] = (by[r.sector] || 0) + r.businesses; });
    const total = Object.values(by).reduce((a, b) => a + b, 0);
    bars(box, Object.keys(by).sort((a, b) => by[b] - by[a]).map((k) => ({label: k, value: by[k], text: f('int', by[k]) + ' (' + (by[k] / total * 100).toFixed(1) + '%)'})), 'var(--nova-green)');
  });
  dash.draw('nes-rows', (tb) => {
    const d = get('nes'); if (!d) return;
    const tot = d.filter((r) => r.naics === '00');
    const last = Math.max(...tot.map((r) => r.year)), first = Math.min(...tot.map((r) => r.year));
    const P = pop();
    const rows = tot.filter((r) => r.year === last).map((r) => {
      const o = tot.find((q) => q.fips === r.fips && q.year === first);
      return {fips: r.fips, county: r.county, b: r.businesses, rc: r.receipts, per: P[r.fips] ? r.businesses / P[r.fips] * 1000 : null, ch: o ? pct(r.businesses, o.businesses) : null};
    });
    const tb0 = tot.filter((r) => r.year === first);
    const T = {county: '13-county region', b: sum(rows, 'b'), rc: sum(rows, 'rc')};
    T.per = P.region ? T.b / P.region * 1000 : null; T.ch = pct(T.b, sum(tb0, 'businesses'));
    rowsTable(tb, rows, (r) => [r.county, f('int', r.b), f('usdShort', r.rc), f('usd', r.b ? r.rc / r.b : null), f('dec1', r.per), f('spct', r.ch)], T);
  });

  /* ---------- 2. SBA-backed loans ---------- */
  const sbaRows = () => { const d = get('sba_loans'); return d ? mine(d.loans) : null; };
  const lastFY = () => { const d = get('sba_loans'); return d ? Math.max(...d.loans.map((r) => r.fy)) : null; };
  dash.draw('sba-kpis', (box) => {
    const L = sbaRows(); if (!L) return empty(box, 'sba_loans');
    const fy = lastFY(), five = L.filter((r) => r.fy > fy - 5), one = L.filter((r) => r.fy === fy), prev = L.filter((r) => r.fy === fy - 1);
    kpis(box, [
      ['SBA loans, fiscal ' + fy, f('int', one.length), f('signed', one.length - prev.length) + ' vs. fiscal ' + (fy - 1)],
      ['Loan dollars, fiscal ' + fy, f('usdShort', sum(one, 'amount')), 'Approved amount'],
      ['Loans, past five fiscal years', f('int', five.length), f('usdShort', sum(five, 'amount')) + ' in total'],
      ['Average loan, past five years', f('usd', five.length ? sum(five, 'amount') / five.length : null), 'Fiscal ' + (fy - 4) + ' to ' + fy],
      ['Jobs supported, past five years', f('int', sum(five, 'jobs')), 'As reported on the loans']
    ]);
  });
  dash.draw('sba-chart', (box) => {
    const L = sbaRows(); if (!L) return empty(box, 'sba_loans');
    const fy = lastFY(), rows = [];
    for (let y = fy - 12; y <= fy; y++) {
      const a = L.filter((r) => r.fy === y);
      rows.push({year: y, label: 'FY' + String(y).slice(2), a7: a.filter((r) => r.program === '7(a)').length, a504: a.filter((r) => r.program === '504').length, note: 'Dollars: ' + f('usdShort', sum(a, 'amount') || 0)});
    }
    yearBars(box, rows, [{k: 'a7', label: '7(a) loans', color: 'var(--nova-orange)'}, {k: 'a504', label: '504 loans', color: 'var(--nova-deep)'}], 'int', 'SBA loans by fiscal year');
  });
  dash.draw('sba-industries', (box) => {
    const L = sbaRows(); if (!L) return empty(box, 'sba_loans');
    const fy = lastFY(), by = {};
    L.filter((r) => r.fy > fy - 5 && r.industry).forEach((r) => { by[r.industry] = by[r.industry] || {n: 0, amt: 0}; by[r.industry].n++; by[r.industry].amt += r.amount || 0; });
    bars(box, Object.keys(by).sort((a, b) => by[b].n - by[a].n || by[b].amt - by[a].amt).slice(0, 10).map((k) => ({label: k, value: by[k].n, text: by[k].n + ' (' + f('usdShort', by[k].amt) + ')'})), 'var(--nova-green)');
  });
  dash.draw('sba-lenders', (tb) => {
    const L = sbaRows(); if (!L) return;
    const fy = lastFY(), by = {};
    L.filter((r) => r.fy > fy - 5 && r.lender).forEach((r) => { const k = r.lender; by[k] = by[k] || {n: 0, amt: 0, p: r.program}; by[k].n++; by[k].amt += r.amount || 0; });
    const rows = Object.keys(by).sort((a, b) => by[b].n - by[a].n || by[b].amt - by[a].amt).slice(0, 10);
    rowsTable(tb, rows.map((k) => ({lender: k, ...by[k]})), (r) => [r.lender, r.p === '504' ? '504' : '7(a)', f('int', r.n), f('usdShort', r.amt)]);
  });
  dash.draw('sba-rows', (tb) => {
    const d = get('sba_loans'); if (!d) return;
    const fy = lastFY(), P = pop();
    const five = d.loans.filter((r) => r.fy > fy - 5);
    const rows = NAMES.map(([fips, county]) => {
      const a = five.filter((r) => r.fips === fips);
      return {fips, county, n: a.length, amt: sum(a, 'amount') || 0, jobs: sum(a, 'jobs'), per: P[fips] ? a.length / P[fips] * 10000 : null};
    });
    const T = {county: '13-county region', n: five.length, amt: sum(five, 'amount'), jobs: sum(five, 'jobs')};
    T.per = P.region ? T.n / P.region * 10000 : null;
    rowsTable(tb, rows, (r) => [r.county, f('int', r.n), f('usdShort', r.amt), f('usd', r.n ? r.amt / r.n : null), f('int', r.jobs), f('dec1', r.per)], T);
  });

  /* ---------- 3. County economy (BEA) ---------- */
  dash.draw('bea-kpis', (box) => {
    const d = get('bea'); if (!d) return empty(box, 'bea');
    const y = d.latest_year;
    const at = (yr) => mine(d.years.filter((r) => r.year === yr));
    const g = sum(at(y), 'gdp'), rg = sum(at(y), 'real_gdp'), rg1 = sum(at(y - 1), 'real_gdp'), rg5 = sum(at(y - 5), 'real_gdp');
    const pi = sum(at(y), 'personal_income'), pp = sum(at(y), 'population');
    const tn = d.years.find((r) => r.fips === '000' && r.year === y);
    const pci = pp ? pi / pp : null;
    kpis(box, [
      ['Economic output (GDP), ' + y, f('usdShort', g), 'Current dollars'],
      ['Real GDP growth, past year', f('spct', pct(rg, rg1)), 'After inflation, ' + (y - 1) + ' to ' + y],
      ['Real GDP growth, five years', f('spct', pct(rg, rg5)), 'After inflation, since ' + (y - 5)],
      ['Personal income per resident', f('usd', pci), tn && pci ? (pci / tn.per_capita_income * 100).toFixed(0) + '% of the Tennessee average (BEA measure)' : ''],
      ['Total personal income', f('usdShort', pi), f('spct', pct(pi, sum(at(y - 1), 'personal_income'))) + ' vs. ' + (y - 1)]
    ]);
  });
  dash.draw('bea-chart', (box) => {
    const d = get('bea'); if (!d) return empty(box, 'bea');
    const rows = [];
    for (let y = d.latest_year - 10; y <= d.latest_year; y++) rows.push({year: y, gdp: sum(mine(d.years.filter((r) => r.year === y)), 'gdp')});
    yearBars(box, rows, [{k: 'gdp', label: 'GDP, current dollars', color: 'var(--nova-deep)'}], 'usdShort', 'GDP by year');
  });
  dash.draw('bea-sectors', (box) => {
    const d = get('bea'); if (!d) return empty(box, 'bea');
    const rows = mine(d.gdp_by_industry).filter((r) => r.line !== 1);
    const by = {}, withheld = {};
    rows.forEach((r) => { if (r.gdp === null) withheld[r.sector] = true; else by[r.sector] = (by[r.sector] || 0) + r.gdp; });
    const all = sum(mine(d.gdp_by_industry).filter((r) => r.line === 1), 'gdp');
    bars(box, Object.keys(by).filter((k) => by[k] > 0).sort((a, b) => by[b] - by[a]).map((k) => ({label: k + (withheld[k] ? ' *' : ''), value: by[k], text: f('usdShort', by[k]) + (all ? ' (' + (by[k] / all * 100).toFixed(1) + '%)' : '')})), 'var(--nova-green)');
  });
  dash.draw('bea-rows', (tb) => {
    const d = get('bea'); if (!d) return;
    const y = d.latest_year;
    const rows = d.years.filter((r) => r.year === y && r.fips !== '000').map((r) => {
      const p1 = d.years.find((q) => q.fips === r.fips && q.year === y - 1), p5 = d.years.find((q) => q.fips === r.fips && q.year === y - 5);
      return {fips: r.fips, county: r.county, gdp: r.gdp, g1: p1 ? pct(r.real_gdp, p1.real_gdp) : null, g5: p5 ? pct(r.real_gdp, p5.real_gdp) : null, pci: r.per_capita_income, pi: r.personal_income};
    });
    const tn = d.years.find((r) => r.fips === '000' && r.year === y);
    const tn1 = d.years.find((r) => r.fips === '000' && r.year === y - 1), tn5 = d.years.find((r) => r.fips === '000' && r.year === y - 5);
    const T = tn ? {county: 'Tennessee', gdp: tn.gdp, g1: pct(tn.real_gdp, tn1 && tn1.real_gdp), g5: pct(tn.real_gdp, tn5 && tn5.real_gdp), pci: tn.per_capita_income, pi: tn.personal_income} : null;
    rowsTable(tb, rows, (r) => [r.county, f('usdShort', r.gdp), f('spct', r.g1), f('spct', r.g5), f('usd', r.pci), f('usdShort', r.pi)], T);
  });

  /* ---------- 4. Commuting (LEHD) ---------- */
  const commute = () => { const d = get('commuting'); return d ? d.counties.find((c) => c.fips === (pick() || '000')) : null; };
  dash.draw('commute-kpis', (box) => {
    const c = commute(); if (!c) return empty(box, 'commuting');
    const home = pick() ? 'their home county' : 'the region';
    kpis(box, [
      ['Jobs located here', f('int', c.jobs_here), 'Held by people living anywhere'],
      ['Working residents', f('int', c.residents_working), 'Jobs held by people who live here'],
      ['Residents who work in ' + home, f('pct', c.residents_working ? c.live_and_work / c.residents_working * 100 : null), f('int', c.live_and_work) + ' jobs'],
      ['Commute out each day', f('int', c.commute_out), 'Residents working elsewhere'],
      ['Commute in each day', f('int', c.commute_in), 'Workers living elsewhere']
    ]);
  });
  const flowBars = (box, key, color) => {
    const c = commute(); if (!c) return empty(box, 'commuting');
    bars(box, c[key].slice(0, 8).map((r) => ({label: r.name.replace(', TN', ''), value: r.jobs, text: f('int', r.jobs), title: r.name + (r.in_region ? ' (in the NOVA region)' : '')})), color);
  };
  dash.draw('commute-out', (box) => flowBars(box, 'work_destinations', 'var(--nova-orange)'));
  dash.draw('commute-in', (box) => flowBars(box, 'worker_origins', 'var(--nova-green)'));
  dash.draw('commute-rows', (tb) => {
    const d = get('commuting'); if (!d) return;
    const rows = d.counties.filter((c) => c.fips !== '000');
    const R = d.counties.find((c) => c.fips === '000');
    const cells = (r) => [r.county, f('int', r.residents_working), f('int', r.jobs_here), f('pct', r.residents_working ? r.live_and_work / r.residents_working * 100 : null), f('int', r.commute_out), f('int', r.commute_in), f('signed', r.commute_in - r.commute_out)];
    rowsTable(tb, rows, cells, R);
  });

  /* ---------- 5. Population change (Census estimates) ---------- */
  dash.draw('pop-kpis', (box) => {
    const d = get('popest'); if (!d) return empty(box, 'popest');
    const v = d.vintage, R = mine(d.rows);
    const at = (y) => R.filter((r) => r.year === y);
    const p = sum(at(v), 'population'), p1 = sum(at(v - 1), 'population'), p0 = sum(at(2020), 'population');
    kpis(box, [
      ['Population, July ' + v, f('int', p), 'Census estimate'],
      ['Net change, past year', f('signed', p - p1), 'July ' + (v - 1) + ' to July ' + v],
      ['Net change since 2020', f('signed', p - p0), 'July 2020 to July ' + v],
      ['Growth since 2020', f('spct', pct(p, p0)), 'Percent change']
    ]);
  });
  dash.draw('pop-chart', (box) => {
    const d = get('popest'); if (!d) return empty(box, 'popest');
    const R = mine(d.rows), rows = [];
    const at = (y) => sum(R.filter((r) => r.year === y), 'population');
    for (let y = 2020; y <= d.vintage; y++) rows.push({year: y, pop: at(y), note: y > 2020 ? 'Change from ' + (y - 1) + ': ' + f('signed', at(y) - at(y - 1)) : 'Starting point'});
    // Axis does not start at zero, so year-to-year growth is visible: 400k to 550k+ for the region, a matching window for one county.
    const lo0 = d3.min(rows, (r) => r.pop), hi0 = d3.max(rows, (r) => r.pop);
    // Region: 400k to 550k, raised in 50k steps once the population passes 550k.
    let dom = [400000, Math.max(550000, Math.ceil(hi0 / 50000) * 50000)];
    if (lo0 < dom[0] || hi0 > 1000000) { const st = Math.pow(10, Math.floor(Math.log10(hi0)) - 1); dom = [Math.floor(lo0 * 0.85 / st) * st, Math.ceil(hi0 * 1.1 / st) * st]; }
    yearBars(box, rows, [{k: 'pop', label: 'Population', color: 'var(--nova-orange)'}], 'int', 'Total population by year', dom);
  });
  dash.draw('pop-rows', (tb) => {
    const d = get('popest'); if (!d) return;
    const v = d.vintage;
    const row = (fips, county, R) => {
      const at = (y) => sum(R.filter((r) => r.year === y), 'population');
      return {fips, county, p0: at(2020), p1: at(v - 1), p: at(v)};
    };
    const rows = NAMES.map(([fips, county]) => row(fips, county, d.rows.filter((r) => r.fips === fips)));
    const T = row(null, '13-county region', d.rows.filter((r) => r.fips !== '000'));
    rowsTable(tb, rows, (r) => [r.county, f('int', r.p0), f('int', r.p), f('signed', r.p - r.p1), f('signed', r.p - r.p0), f('spct', pct(r.p, r.p0))], T);
  });

  /* ---------- 6. New homes (building permits) ---------- */
  dash.draw('permit-kpis', (box) => {
    const d = get('permits'); if (!d) return empty(box, 'permits');
    const R = mine(d.rows), full = R.filter((r) => r.period === 'year');
    const y = Math.max(...full.map((r) => r.year));
    const at = (yr) => full.filter((r) => r.year === yr);
    const u = sum(at(y), 'units'), u1 = sum(at(y - 1), 'units'), sf = sum(at(y), 'single_family');
    const ytd = R.filter((r) => r.period !== 'year');
    const P = popOf();
    const items = [
      ['New homes permitted, ' + y, f('int', u), f('spct', pct(u, u1)) + ' vs. ' + (y - 1)],
      ['Single-family share', f('pct', u ? sf / u * 100 : null), f('int', sf) + ' single-family homes'],
      ['Construction value, ' + y, f('usdShort', sum(at(y), 'value')), 'Permitted value'],
      ['Per 1,000 residents', f('dec1', P && u ? u / P * 1000 : null), 'Homes permitted in ' + y]
    ];
    if (ytd.length) {
      items.push([ytd[0].year + ' so far', f('int', sum(ytd, 'units')), 'January ' + ytd[0].period]);
    }
    kpis(box, items);
  });
  dash.draw('permit-chart', (box) => {
    const d = get('permits'); if (!d) return empty(box, 'permits');
    const R = mine(d.rows), years = [...new Set(R.map((r) => r.year))].sort();
    yearBars(box, years.map((y) => {
      const a = R.filter((r) => r.year === y);
      const part = a[0] && a[0].period !== 'year';
      return {year: y, label: part ? y + '*' : String(y), sf: sum(a, 'single_family'), mf: sum(a, 'multi_family'), note: part ? 'Partial year, ' + a[0].period : null};
    }), [{k: 'sf', label: 'Single-family', color: 'var(--nova-green)'}, {k: 'mf', label: 'Apartments and multi-family', color: 'var(--nova-orange)'}], 'int', 'New housing units permitted by year');
  });
  dash.draw('permit-rows', (tb) => {
    const d = get('permits'); if (!d) return;
    const full = d.rows.filter((r) => r.period === 'year');
    const y = Math.max(...full.map((r) => r.year)), P = pop();
    const rows = full.filter((r) => r.year === y).map((r) => {
      const five = full.filter((q) => q.fips === r.fips && q.year > y - 5);
      return {fips: r.fips, county: r.county, u: r.units, sf: r.single_family, mf: r.multi_family, v: r.value, five: sum(five, 'units'), per: P[r.fips] ? r.units / P[r.fips] * 1000 : null};
    });
    const T = {county: '13-county region', u: sum(rows, 'u'), sf: sum(rows, 'sf'), mf: sum(rows, 'mf'), v: sum(rows, 'v'), five: sum(rows, 'five')};
    T.per = P.region ? T.u / P.region * 1000 : null;
    rowsTable(tb, rows, (r) => [r.county, f('int', r.u), f('int', r.sf), f('int', r.mf), f('usdShort', r.v), f('dec1', r.per), f('int', r.five)], T);
  });

  /* ---------- 7. Farms (USDA Census of Agriculture) ---------- */
  const farmVal = (rows, item) => sum(rows.filter((r) => r.item === item), 'value');
  dash.draw('farm-kpis', (box) => {
    const d = get('farms'); if (!d) return empty(box, 'farms');
    const R = mine(d.rows);
    const farms = farmVal(R, 'farms'), sales = farmVal(R, 'sales');
    const prod = R.filter((r) => r.item === 'producers'), age = R.filter((r) => r.item === 'producer_age');
    let avgAge = null, w = 0, s = 0;
    age.forEach((a) => { const p = prod.find((q) => q.fips === a.fips); if (a.value !== null && p && p.value) { s += a.value * p.value; w += p.value; } });
    if (w) avgAge = s / w;
    kpis(box, [
      ['Farms, ' + d.year, f('int', farms), f('int', farmVal(R, 'acres')) + ' acres'],
      ['Farm product sales', f('usdShort', sales), 'Crops ' + f('usdShort', farmVal(R, 'crop_sales')) + ', livestock ' + f('usdShort', farmVal(R, 'animal_sales'))],
      ['Average sales per farm', f('usd', farms ? sales / farms : null), 'Most farms are small'],
      ['Net cash farm income', f('usdShort', farmVal(R, 'net_cash_income')), 'All farms combined'],
      ['Average producer age', avgAge ? avgAge.toFixed(1) + ' years' : '—', f('int', farmVal(R, 'producers')) + ' producers']
    ]);
  });
  dash.draw('farm-products', (box) => {
    const d = get('farms'); if (!d) return empty(box, 'farms');
    const R = mine(d.rows).filter((r) => r.item === 'product');
    const by = {}, wh = {};
    R.forEach((r) => { if (r.value === null) { if (r.withheld) wh[r.product] = true; } else by[r.product] = (by[r.product] || 0) + r.value; });
    const tot = Object.values(by).reduce((a, b) => a + b, 0);
    bars(box, Object.keys(by).filter((k) => by[k] > 0).sort((a, b) => by[b] - by[a]).map((k) => ({label: k + (wh[k] ? ' *' : ''), value: by[k], text: f('usdShort', by[k]) + ' (' + (by[k] / tot * 100).toFixed(1) + '%)'})), 'var(--nova-green)');
  });
  dash.draw('farm-rows', (tb) => {
    const d = get('farms'); if (!d) return;
    const rows = NAMES.map(([fips, county]) => {
      const R = d.rows.filter((r) => r.fips === fips);
      const v = (k) => farmVal(R, k);
      return {fips, county, farms: v('farms'), acres: v('acres'), sales: v('sales'), net: v('net_cash_income'), cattle: v('cattle'), direct: v('direct_sales')};
    });
    const T = {county: '13-county region'};
    ['farms', 'acres', 'sales', 'net', 'cattle', 'direct'].forEach((k) => { T[k] = sum(rows, k); });
    rowsTable(tb, rows, (r) => [r.county, f('int', r.farms), f('int', r.acres), f('usdShort', r.sales), f('usd', r.farms ? r.sales / r.farms : null), f('usdShort', r.net), f('int', r.cattle), f('usdShort', r.direct)], T);
  });

  /* ---------- 8. Home internet (Census ACS) ---------- */
  const bb = () => {
    const d = get('broadband'); if (!d) return null;
    const rows = d.counties.slice(1).map((r) => ({fips: r[6], county: (r[0] || '').replace(' County, Tennessee', ''), hh: +r[1], pc: +r[2], bb: +r[3]}));
    const one = (t) => (t && t[1] ? {hh: +t[1][1], pc: +t[1][2], bb: +t[1][3]} : null);
    return {year: d.year, rows, tn: one(d.state), us: one(d.us)};
  };
  dash.draw('bb-kpis', (box) => {
    const B = bb(); if (!B) return empty(box, 'broadband');
    const R = mine(B.rows), hh = sum(R, 'hh'), b = sum(R, 'bb'), pc = sum(R, 'pc');
    kpis(box, [
      ['Households with broadband', f('pct', hh ? b / hh * 100 : null), 'Tennessee ' + f('pct', B.tn ? B.tn.bb / B.tn.hh * 100 : null) + ', U.S. ' + f('pct', B.us ? B.us.bb / B.us.hh * 100 : null)],
      ['Households without broadband', f('int', hh - b), 'Any type: cable, fiber, DSL, satellite or a cell data plan'],
      ['Households with a computer', f('pct', hh ? pc / hh * 100 : null), 'Desktop, laptop, tablet or smartphone'],
      ['Total households', f('int', hh), 'Census ACS ' + (B.year - 4) + ' to ' + B.year]
    ]);
  });
  dash.draw('bb-bars', (box) => {
    const B = bb(); if (!B) return empty(box, 'broadband');
    bars(box, B.rows.slice().sort((a, b) => b.bb / b.hh - a.bb / a.hh).map((r) => ({label: r.county, value: r.bb / r.hh * 100, text: f('pct', r.bb / r.hh * 100), fips: r.fips})), 'var(--nova-orange)');
  });

  /* ---------- 9. Remote workers (Census ACS DP03) ---------- */
  const rw = () => {
    const d = get('remote_work'); if (!d) return null;
    const rows = d.counties.slice(1).map((r) => ({fips: r[6], county: (r[0] || '').replace(' County, Tennessee', ''), w: +r[1], h: +r[2], moe: +r[3]}));
    const one = (t) => (t && t[1] ? {w: +t[1][1], h: +t[1][2]} : null);
    return {year: d.year, rows, tn: one(d.state), us: one(d.us)};
  };
  dash.draw('rw-kpis', (box) => {
    const D = rw(); if (!D) return empty(box, 'remote_work');
    const R = mine(D.rows), w = sum(R, 'w'), h = sum(R, 'h');
    const p1 = pick() ? R[0] : null;
    kpis(box, [
      ['Work from home', f('pct', w ? h / w * 100 : null), 'Tennessee ' + f('pct', D.tn ? D.tn.h / D.tn.w * 100 : null) + ', U.S. ' + f('pct', D.us ? D.us.h / D.us.w * 100 : null)],
      ['Remote workers', f('int', h), p1 ? 'Margin of error ±' + f('int', p1.moe) : 'Sum of the 13 county estimates'],
      ['All workers 16 and older', f('int', w), 'Living in ' + (pick() ? 'the county' : 'the region')],
      ['Survey years', (D.year - 4) + '–' + D.year, 'Census ACS five-year estimates']
    ]);
  });
  dash.draw('rw-bars', (box) => {
    const D = rw(); if (!D) return empty(box, 'remote_work');
    bars(box, D.rows.slice().sort((a, b) => b.h / b.w - a.h / a.w).map((r) => ({label: r.county, value: r.h / r.w * 100, text: f('pct', r.h / r.w * 100) + ' (' + f('int', r.h) + ')', fips: r.fips})), 'var(--nova-orange)');
  });
  dash.draw('rw-rows', (tb) => {
    const D = rw(); if (!D) return;
    const rows = D.rows.slice().sort((a, b) => a.county.localeCompare(b.county));
    const T = {county: '13-county region', w: sum(rows, 'w'), h: sum(rows, 'h'), moe: null};
    rowsTable(tb, rows, (r) => [r.county, f('int', r.w), f('int', r.h), r.moe ? '±' + f('int', r.moe) : '—', f('pct', r.w ? r.h / r.w * 100 : null)], T);
  });

  /* Overview tiles: tapping anywhere on a tile goes to its Details section. */
  document.querySelectorAll('#headline .smtn-card, #startups .smtn-card').forEach((card) => {
    const link = card.querySelector('a.smtn-tile-link'); if (!link) return;
    card.classList.add('is-tile-link'); card.tabIndex = 0; card.setAttribute('role', 'link');
    card.setAttribute('aria-label', card.querySelector('.smtn-k-label').textContent.trim() + ': ' + link.title);
    const go = () => { const t = document.getElementById(link.getAttribute('href').slice(1)); if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); };
    card.addEventListener('click', (e) => { if (e.target.closest('a')) return; go(); });
    card.addEventListener('keydown', (e) => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); } });
  });

  /* Jump links: scroll to the section without touching the #county=... part of the address. */
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a.smtn-jump-link'); if (!a) return;
    const t = document.getElementById(a.getAttribute('href').slice(1)); if (!t) return;
    e.preventDefault(); t.scrollIntoView({behavior: 'smooth', block: 'start'});
  });

  /* Names for county lists, from the population estimates file. */
  dash.onData(() => {
    const d = get('popest');
    if (d && !NAMES.length) d.rows.filter((r) => r.fips !== '000' && r.year === d.vintage).sort((a, b) => a.county.localeCompare(b.county)).forEach((r) => NAMES.push([r.fips, r.county]));
  });

  /* ---------- Focus cards: follow the county picker, and show a different
     fact on each page load. Each card picks a random starting fact once per
     load; a fact with no data for the selected area falls through to the next. ---------- */
  const SPACE = ['031', '051'];
  const T = (x) => document.createTextNode(x);
  const B = (x) => el('b', null, x);
  const rotate = (facts) => {
    const start = Math.floor(Math.random() * facts.length);
    return () => { for (let i = 0; i < facts.length; i++) { const r = facts[(start + i) % facts.length](); if (r) return r; } return null; };
  };
  const card = (box, fallbackTitle, fact) => {
    const h = el('h3'), t = el('p');
    h.textContent = (fact && fact.title) || fallbackTitle;
    if (fact) t.append(...fact.parts); else t.textContent = '—';
    box.replaceChildren(h, t);
  };
  const ind = (key) => { const d = get('biz_industries'); return d ? d.find((r) => r.key === key) || null : null; };
  const beaShare = (sector) => {
    const d = get('bea'); if (!d) return null;
    const y = d.latest_year, R = mine(d.gdp_by_industry.filter((r) => r.year === y));
    const S = R.filter((r) => r.sector === sector), A = R.filter((r) => r.sector === 'All industries');
    if (!S.length || !A.length) return null;
    const ok = S.filter((r) => r.gdp !== null);
    if (!ok.length) return null;
    return {year: y, gdp: sum(ok, 'gdp'), all: sum(A, 'gdp'), partial: ok.length < S.length};
  };
  const farmFacts = () => { const d = get('farms'); return d ? {year: d.year, R: mine(d.rows)} : null; };

  const mfgFact = rotate([
    () => { const r = ind('manufacturing'); if (!r || !r.establishments) return null; return {parts: [B(f('int', r.establishments)), ...(r.employees ? [T(' manufacturers employing at least '), B(f('int', r.employees)), T(' people')] : [T(' manufacturers with payroll (BLS does not disclose their job count here)')])]}; },
    () => { const r = ind('manufacturing'); return r && r.avg_yearly_wage ? {parts: [T('Manufacturing jobs pay an average of '), B(f('usd', r.avg_yearly_wage)), T(' a year, per BLS payroll data')]} : null; },
    () => { const r = ind('manufacturing'), a = ind('all'); return r && a && r.employees && a.employees ? {parts: [B(f('pct', r.employees / a.employees * 100)), T(' of private-sector jobs are in manufacturing, '), B(f('int', r.employees)), T(' in all')]} : null; },
    () => { const g = beaShare('Manufacturing'); return g ? {parts: [T('Manufacturing added ' + (g.partial ? 'at least ' : '')), B(f('usdShort', g.gdp)), T(' to the economy in ' + g.year + ', ' + (g.partial ? 'at least ' : '')), B(f('pct', g.gdp / g.all * 100)), T(' of GDP (BEA)')]} : null; },
  ]);
  dash.draw('focus-mfg', (box) => card(box, 'Advanced manufacturing', mfgFact()));

  const agFact = rotate([
    () => { const r = ind('natural_resources'), F = farmFacts(); if (!r || !r.establishments) return null; const n = F ? farmVal(F.R, 'farms') : 0;
      return {parts: [B(f('int', r.establishments)), T(' farm, forestry and mining businesses with payroll'), ...(n ? [T(', plus '), B(f('int', n)), T(' farms in the ' + F.year + ' Census of Agriculture')] : [])]}; },
    () => { const F = farmFacts(); if (!F) return null; const n = farmVal(F.R, 'farms'), a = farmVal(F.R, 'acres');
      return n && a ? {parts: [B(f('int', n)), T(' farms cover '), B(f('int', a)), T(' acres, per the ' + F.year + ' Census of Agriculture')]} : null; },
    () => { const F = farmFacts(); if (!F) return null; const s = farmVal(F.R, 'sales'), n = farmVal(F.R, 'farms');
      return s ? {parts: [T('Farms sold '), B(f('usdShort', s)), T(' of crops and livestock in ' + F.year + (n ? ', about ' : '')), ...(n ? [B(f('usd', s / n)), T(' per farm')] : [])]} : null; },
    () => { const F = farmFacts(); if (!F) return null; const prod = F.R.filter((r) => r.item === 'producers'); let s = 0, w = 0;
      F.R.filter((r) => r.item === 'producer_age').forEach((a) => { const p = prod.find((q) => q.fips === a.fips); if (a.value !== null && p && p.value) { s += a.value * p.value; w += p.value; } });
      return w ? {parts: [B(f('int', w)), T(' farm producers with an average age of '), B(f('dec1', s / w)), T(', per the ' + F.year + ' Census of Agriculture')]} : null; },
  ]);
  dash.draw('focus-ag', (box) => card(box, 'Agriculture and agtech', agFact()));

  /* Icons for the third focus card, one per kind of fact (64x64, same style as the other cards). */
  const ICONS = {
    employers: '<rect width="64" height="64" rx="12" fill="#145233"/><path d="M14 52V16h22v36z" fill="#FCFBF0"/><path d="M36 52V28h14v24z" fill="#FCFBF0" opacity=".8"/><g fill="#145233"><rect x="18" y="20" width="5" height="5"/><rect x="27" y="20" width="5" height="5"/><rect x="18" y="29" width="5" height="5"/><rect x="27" y="29" width="5" height="5"/><rect x="18" y="38" width="5" height="5"/><rect x="27" y="38" width="5" height="5"/><rect x="40" y="32" width="6" height="4"/><rect x="40" y="40" width="6" height="4"/></g><rect x="22" y="45" width="6" height="7" fill="#FF8200"/><rect x="10" y="52" width="44" height="3" fill="#FCFBF0"/>',
    people: '<rect width="64" height="64" rx="12" fill="#1F7A3D"/><circle cx="20" cy="24" r="6" fill="#FCFBF0" opacity=".8"/><path d="M9 46c0-7 5-12 11-12s11 5 11 12z" fill="#FCFBF0" opacity=".8"/><circle cx="44" cy="24" r="6" fill="#FCFBF0" opacity=".8"/><path d="M33 46c0-7 5-12 11-12s11 5 11 12z" fill="#FCFBF0" opacity=".8"/><circle cx="32" cy="22" r="7" fill="#FCFBF0"/><path d="M19 50c0-8 6-14 13-14s13 6 13 14z" fill="#FCFBF0"/><path d="M48 12l6 6h-4v6h-4v-6h-4z" fill="#FF8200"/>',
    loans: '<rect width="64" height="64" rx="12" fill="#145233"/><path d="M32 10l22 11H10z" fill="#FCFBF0"/><rect x="10" y="21" width="44" height="3" fill="#FCFBF0"/><g fill="#FCFBF0"><rect x="14" y="26" width="5" height="18"/><rect x="24" y="26" width="5" height="18"/><rect x="35" y="26" width="5" height="18"/><rect x="45" y="26" width="5" height="18"/></g><rect x="10" y="45" width="44" height="4" fill="#FCFBF0"/><circle cx="46" cy="48" r="9" fill="#FF8200"/><text x="46" y="52.5" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="13" font-weight="700" fill="#145233">$</text>',
  };
  const setIcon = (box, key) => {
    const svg = box.parentElement && box.parentElement.querySelector('svg'); if (!svg) return;
    if (!svg.dataset.space) svg.dataset.space = svg.innerHTML;
    const want = key && ICONS[key] ? key : 'space';
    if (svg.dataset.icon === want) return;
    svg.innerHTML = want === 'space' ? svg.dataset.space : ICONS[want];
    svg.dataset.icon = want;
  };
  const thirdFact = rotate([
    () => { const p = pick(); if (p && !SPACE.includes(p)) return null;
      return {title: 'Space and aerospace', parts: [T(p ? 'Arnold Air Force Base, home of the Arnold Engineering Development Complex (AEDC), sits in ' + (p === '031' ? 'Coffee and Franklin counties, next to Tullahoma' : 'Franklin and Coffee counties, next to Tullahoma') + ', with the University of Tennessee Space Institute nearby'
        : 'Home to Arnold Air Force Base and its Arnold Engineering Development Complex (AEDC), plus the University of Tennessee Space Institute, near Tullahoma')]}; },
    () => { const E = mine(get('tnecd_employers') || []).sort((a, b) => (pick() ? a.rank - b.rank : b.employees - a.employees)).slice(0, 2);
      if (!E.length) return null;
      return {title: 'Largest employers', icon: 'employers', parts: [...E.flatMap((e, i) => [T(i ? ' and ' : ''), B(e.employer), T(' (' + f('int', e.employees) + (pick() ? '' : ', ' + e.county) + ')')]), T(', from TNECD')]}; },
    () => { const d = get('popest'); if (!d) return null; const R = mine(d.rows), first = Math.min(...R.map((r) => r.year));
      const now = sum(R.filter((r) => r.year === d.vintage), 'population'), then = sum(R.filter((r) => r.year === first), 'population');
      if (!now || !then || first === d.vintage) return null;
      return {title: 'A growing place', icon: 'people', parts: [B(f('int', now)), T(' residents in ' + d.vintage + ', '), B(f('signed', now - then)), T(' since ' + first + ' (Census estimates)')]}; },
    () => { const L = sbaRows(), fy = lastFY(); if (!L || !fy) return null; const five = L.filter((r) => r.fy > fy - 5); if (!five.length) return null;
      return {title: 'SBA-backed lending', icon: 'loans', parts: [B(f('int', five.length)), T(' SBA 7(a) and 504 loans worth '), B(f('usdShort', sum(five, 'amount'))), T(' in fiscal ' + (fy - 4) + ' to ' + fy)]}; },
  ]);
  dash.draw('focus-third', (box) => { const x = thirdFact(); setIcon(box, x && x.icon); card(box, 'Space and aerospace', x); });
})();
