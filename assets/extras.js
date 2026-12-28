/* Interactive extras: trend lines, county compare, startup map with year slider,
   county profile card with ranks, photo slot, share link and PDF. */
(function () {
  const fmt = (k, v) => window.smtnFmt(k, v);
  const ok = (id) => { const d = dash.data(id); return d.status === 'ok' && d.data ? d.data : null; };
  const NAMES = {'003': 'Bedford', '031': 'Coffee', '051': 'Franklin', '055': 'Giles', '081': 'Hickman', '099': 'Lawrence', '101': 'Lewis', '103': 'Lincoln', '117': 'Marshall', '119': 'Maury', '127': 'Moore', '135': 'Perry', '181': 'Wayne'};
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  /* ---------- History loaders (BLS series -> rows) ---------- */
  const blsRows = ({answer}) => {
    const series = answer && answer.Results && answer.Results.series;
    if (!Array.isArray(series)) throw new Error('BLS returned no series.');
    const rows = [];
    series.forEach((s) => (s.data || []).forEach((d) => {
      if (!/^[MQ]\d\d$/.test(d.period) || d.period === 'M13') return;
      const v = Number(d.value);
      if (!isFinite(v)) return;
      rows.push({id: s.seriesID, year: Number(d.year), p: Number(d.period.slice(1)), q: d.period[0] === 'Q', label: d.periodName + ' ' + d.year, value: v});
    }));
    return {data: rows};
  };
  dash.loader('laus_history', {fn: blsRows});
  dash.loader('qcew_history', {fn: blsRows});

  /* ---------- Trends for the selected area ---------- */
  dash.calc('trends', {inputs: ['laus_history', 'qcew_history', 'bfs_apps', 'nes', 'popest', 'acs_history'], fn: (laus, qcew, apps, nes, popest, acsH) => {
    const pick = dash.params().county || '';
    const sum = (rows, test) => {
      const by = {};
      rows.forEach((r) => { if (!test(r)) return; const k = r.year * 100 + r.p; (by[k] = by[k] || {t: k, label: r.label, v: 0, n: 0}); by[k].v += r.value; by[k].n += 1; });
      const full = Object.values(by);
      const need = d3.max(full, (d) => d.n) || 0;
      return full.filter((d) => d.n === need).sort((a, b) => a.t - b.t);
    };
    const fipsL = (id) => id.slice(7, 10), measL = (id) => id.slice(-2);
    const fipsQ = (id) => id.slice(5, 8), measQ = (id) => id.charAt(8);
    const un = sum(laus, (r) => measL(r.id) === '04' && (!pick || fipsL(r.id) === pick));
    const lf = sum(laus, (r) => measL(r.id) === '06' && (!pick || fipsL(r.id) === pick));
    const lfBy = {}; lf.forEach((d) => { lfBy[d.t] = d.v; });
    const ur = un.filter((d) => lfBy[d.t]).map((d) => ({t: d.t, label: d.label, v: Math.round(d.v / lfBy[d.t] * 1000) / 10}));
    const est = sum(qcew, (r) => measQ(r.id) === '2' && (!pick || fipsQ(r.id) === pick));
    const jobs = sum(qcew, (r) => measQ(r.id) === '1' && (!pick || fipsQ(r.id) === pick));
    const ab = {};
    apps.forEach((r) => { if ((!pick || r.fips === pick) && r.applications !== null && r.year >= d3.max(apps, (x) => x.year) - 10) ab[r.year] = (ab[r.year] || 0) + Number(r.applications); });
    const ap = Object.keys(ab).map(Number).sort().map((y) => ({t: y, label: String(y), v: ab[y]}));
    // Self-employed businesses (Census Nonemployer), all industries, by year
    const nb = {};
    (nes || []).forEach((r) => { if (r.naics === '00' && r.fips !== '000' && (!pick || r.fips === pick) && r.businesses !== null) nb[r.year] = (nb[r.year] || 0) + Number(r.businesses); });
    const nesSeries = Object.keys(nb).map(Number).sort().map((y) => ({t: y, label: String(y), v: nb[y]}));
    // Population (Census July 1 estimates), summed over the selected counties
    const pb = {};
    ((popest && popest.rows) || []).forEach((r) => { if (r.fips !== '000' && r.fips !== '999' && r.fips.length === 3 && (!pick || r.fips === pick) && r.population != null) { pb[r.year] = pb[r.year] || {v: 0, n: 0}; pb[r.year].v += Number(r.population); pb[r.year].n++; } });
    const pn = d3.max(Object.values(pb), (d) => d.n) || 0;
    const pop = Object.keys(pb).map(Number).sort().filter((y) => pb[y].n === pn).map((y) => ({t: y, label: String(y), v: pb[y].v}));
    // ACS 5-year history, combined the same way as the headline: income per person weighted by population,
    // home value by occupied homes, age by population. Label is the last year of each 5-year period.
    const pci = [], mhv = [], age = [];
    Object.keys((acsH && acsH.years) || {}).map(Number).sort().forEach((y) => {
      const t = acsH.years[String(y)]; if (!Array.isArray(t) || t.length < 2) return;
      const h = t[0], ix = (k) => h.indexOf(k);
      const rows = t.slice(1).filter((r) => !pick || r[ix('county')] === pick);
      let P = 0, I = 0, O = 0, V = 0, A = 0;
      rows.forEach((r) => { const p = +r[ix('B01003_001E')], o = +r[ix('B25003_001E')]; P += p; I += p * +r[ix('B19301_001E')]; O += o; V += o * +r[ix('B25077_001E')]; A += p * +r[ix('B01002_001E')]; });
      if (!rows.length || !P) return;
      pci.push({t: y, label: String(y), v: Math.round(I / P)});
      if (O) mhv.push({t: y, label: String(y), v: Math.round(V / O)});
      age.push({t: y, label: String(y), v: Math.round(A / P * 10) / 10});
    });
    return {ur, lf: lf.map((d) => ({t: d.t, label: d.label, v: d.v})), est, jobs, apps: ap, nes: nesSeries, pop, pci, mhv, age};
  }});

  // Percent change over the last N years for a trend series (annual t = year; quarterly/monthly t = year*100 + period)
  const growthDraw = (box) => {
    const tr = ok('trends'), pts = tr ? tr[box.dataset.series || 'apps'] || [] : [], n = Number(box.dataset.years || 5);
    const last = pts[pts.length - 1], step = last && last.t > 10000 ? 100 : 1;
    const base = last && pts.find((d) => d.t === last.t - n * step);
    if (!base || !base.v) { box.textContent = '—'; box.title = ''; return; }
    const v = Math.round((last.v / base.v - 1) * 1000) / 10;
    box.textContent = fmt('spct', v);
    box.title = `${base.label}: ${fmt('int', base.v)} → ${last.label}: ${fmt('int', last.v)}`;
    box.classList.toggle('smtn-up', v > 0);
  };
  dash.draw('growth', growthDraw);
  dash.draw('apps-growth', growthDraw);

  dash.draw('spark', (box) => {
    const tr = ok('trends');
    let pts = tr ? tr[box.dataset.series] || [] : [];
    if (box.dataset.last) pts = pts.slice(-Number(box.dataset.last));
    if (box.dataset.years && pts.length) { const lt = pts[pts.length - 1].t, st = lt > 10000 ? 100 : 1; pts = pts.filter((d) => d.t >= lt - Number(box.dataset.years) * st); }
    if (pts.length < 2) { box.replaceChildren(); return; }
    const kind = box.dataset.fmt || 'int';
    const W = Math.max(120, box.clientWidth || 160), H = 34;
    const x = d3.scaleLinear().domain([0, pts.length - 1]).range([2, W - 4]);
    const y = d3.scaleLinear().domain(d3.extent(pts, (d) => d.v)).nice().range([H - 3, 3]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'smtn-spark-svg').attr('role', 'img');
    const first = pts[0], last = pts[pts.length - 1];
    svg.attr('aria-label', `${first.label}: ${fmt(kind, first.v)}, ${last.label}: ${fmt(kind, last.v)}`);
    const up = last.v >= first.v, good = box.dataset.lowerBetter ? !up : up;
    const color = box.dataset.neutral ? 'var(--nova-deep)' : good ? 'var(--nova-green)' : 'var(--nova-orange)';
    svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 1.8).attr('d', d3.line().x((d, i) => x(i)).y((d) => y(d.v)).curve(d3.curveMonotoneX));
    const dot = svg.append('circle').attr('r', 2.8).attr('fill', color).attr('cx', x(pts.length - 1)).attr('cy', y(last.v));
    // Short period names: "2nd Quarter 2021" -> "Q2 2021", "June 2021" -> "Jun 2021"
    const short = (l) => String(l).replace(/^(\d)\w* Quarter (\d{4})$/, 'Q$1 $2').replace(/^([A-Z][a-z]{2})[a-z]+ (\d{4})$/, '$1 $2');
    const capText = () => `(${short(first.label)}) ${fmt(kind, first.v)}  →  ${fmt(kind, last.v)} (${short(last.label)})`;
    const cap = el('div', 'smtn-spark-cap', capText());
    svg.on('mousemove', (ev) => {
      const [mx] = d3.pointer(ev);
      const i = Math.max(0, Math.min(pts.length - 1, Math.round(x.invert(mx))));
      dot.attr('cx', x(i)).attr('cy', y(pts[i].v));
      cap.textContent = `${short(pts[i].label)}: ${fmt(kind, pts[i].v)}`;
    }).on('mouseleave', () => {
      dot.attr('cx', x(pts.length - 1)).attr('cy', y(last.v));
      cap.textContent = capText();
    });
    box.replaceChildren(svg.node(), cap);
  });

  /* ---------- One row per county with everything, plus ranks ---------- */
  const METRICS = [
    {k: 'population', label: 'Population', fmt: 'int'},
    {k: 'unemployment_rate', label: 'Unemployment rate', fmt: 'pct', low: true},
    {k: 'median_hh_income', label: 'Median household income', fmt: 'usd'},
    {k: 'per_capita_income', label: 'Income per person', fmt: 'usd'},
    {k: 'establishments', label: 'Private businesses with payroll', fmt: 'int'},
    {k: 'nes_businesses', label: 'Self-employed businesses (no payroll)', fmt: 'int'},
    {k: 'nes_per_1k', label: 'Self-employed businesses per 1,000 residents', fmt: 'dec1'},
    {k: 'est_per_1k', label: 'Businesses per 1,000 residents', fmt: 'dec1'},
    {k: 'est_change_pct', label: 'Business growth, past year', fmt: 'spct'},
    {k: 'private_jobs', label: 'Private sector jobs', fmt: 'int'},
    {k: 'apps', label: 'New business applications', fmt: 'int'},
    {k: 'apps_per_1k', label: 'Applications per 1,000 residents', fmt: 'dec1'},
    {k: 'apps_growth', label: 'Application growth, 5 years', fmt: 'spct'},
    {k: 'bachelors', label: "Bachelor's degree or higher, 25 to 64", fmt: 'pct'},
    {k: 'median_home_value', label: 'Median home value', fmt: 'usd'}
  ];
  window.smtnCompareMetrics = METRICS;
  dash.calc('county_all', {inputs: ['county_metrics', 'bfs_apps', 'tnecd_facts'], fn: (cm, apps, facts) => {
    const last = d3.max(apps, (r) => r.year);
    const rows = cm.map((c) => {
      const a = apps.find((r) => r.fips === c.fips && r.year === last), a5 = apps.find((r) => r.fips === c.fips && r.year === last - 5);
      const f = facts.find((r) => r.fips === c.fips) || {};
      const appsN = a && a.applications !== null ? Number(a.applications) : null;
      return Object.assign({}, c, {
        apps: appsN, apps_year: last,
        apps_per_1k: appsN !== null && c.population ? Math.round(appsN / c.population * 10000) / 10 : null,
        apps_growth: appsN !== null && a5 && a5.applications ? Math.round((appsN - a5.applications) / a5.applications * 1000) / 10 : null,
        bachelors: f.bachelors_25_64 ?? null
      });
    });
    METRICS.forEach((m) => {
      const vals = rows.filter((r) => r[m.k] !== null && r[m.k] !== undefined).sort((a, b) => m.low ? a[m.k] - b[m.k] : b[m.k] - a[m.k]);
      vals.forEach((r, i) => { r['rank_' + m.k] = i + 1; });
    });
    return rows;
  }});

  /* ---------- County profile card ---------- */
  dash.onData(() => {
    const pick = dash.params().county || '';
    document.querySelectorAll('#profile .smtn-profile-empty').forEach((e) => { e.hidden = !!pick; });
    document.querySelectorAll('#profile .smtn-profile-body').forEach((e) => { e.hidden = !pick; });
  });
  dash.draw('chips', (box) => {
    const pick = dash.params().county || '';
    box.replaceChildren(...Object.entries(NAMES).sort((a, b) => a[1].localeCompare(b[1])).map(([f, n]) => {
      const b = el('button', 'smtn-chip' + (f === pick ? ' is-on' : ''), n);
      b.type = 'button';
      b.onclick = () => dash.setParams({county: pick === f ? null : f});
      return b;
    }));
  });
  dash.draw('profile', (box) => {
    const pick = dash.params().county || '';
    const all = ok('county_all');
    if (!pick || !all) { box.replaceChildren(); return; }
    const r = all.find((x) => x.fips === pick);
    if (!r) { box.replaceChildren(); return; }
    const name = r.county + ' County';
    const head = el('div', 'smtn-profile-head');
    const img = el('img', 'smtn-profile-photo');
    img.alt = name + ', Tennessee';
    img.loading = 'lazy';
    img.onerror = () => { img.remove(); head.classList.add('no-photo'); };
    img.src = 'assets/counties/' + r.county.toLowerCase() + '.jpg';
    const ht = el('div', 'smtn-profile-title');
    ht.append(el('div', 'smtn-eyebrow', 'County profile'), el('h3', null, name + ', Tennessee'));
    const pop = el('p', null, `${fmt('int', r.population)} residents · ${fmt('int', r.establishments)} private businesses · ${fmt('pct', r.unemployment_rate)} unemployment`);
    ht.append(pop);
    const btns = el('div', 'smtn-profile-btns');
    const share = el('button', 'smtn-btn', 'Copy share link');
    share.type = 'button';
    share.onclick = async () => {
      const url = location.origin + location.pathname + '#county=' + pick;
      try { await navigator.clipboard.writeText(url); share.textContent = 'Link copied'; } catch (e) { window.prompt('Copy this link', url); }
      setTimeout(() => { share.textContent = 'Copy share link'; }, 2000);
    };
    const pdf = el('button', 'smtn-btn smtn-btn-dark', 'Save as PDF');
    pdf.type = 'button';
    pdf.onclick = () => { document.body.classList.add('print-profile'); window.print(); };
    btns.append(share, pdf);
    ht.append(btns);
    const fig = el('figure', 'smtn-profile-fig');
    fig.append(img);
    const cr = window.smtnPhotoCreditEl && window.smtnPhotoCreditEl(pick);
    if (cr) { const fc = el('figcaption', 'smtn-k-sub'); fc.append(document.createTextNode('Photo: '), cr); fig.append(fc); }
    img.onerror = () => { fig.remove(); head.classList.add('no-photo'); };
    head.append(fig, ht);

    const byKey = Object.fromEntries(METRICS.map((m) => [m.k, m]));
    const GROUPS = [
      ['People and income', 'is-orange', ['population', 'unemployment_rate', 'median_hh_income', 'per_capita_income', 'bachelors', 'median_home_value']],
      ['Businesses and jobs', 'is-green', ['establishments', 'est_per_1k', 'est_change_pct', 'private_jobs']],
      ['New business applications, ' + r.apps_year, 'is-green', ['apps', 'apps_per_1k', 'apps_growth']]
    ];
    const groups = GROUPS.map(([title, tone, keys]) => {
      const wrap = el('div', 'smtn-profile-group');
      wrap.append(el('h3', 'smtn-h3', title));
      const grid = el('div', 'smtn-profile-grid');
      keys.forEach((k) => {
        const m = byKey[k];
        const card = el('div', 'smtn-card smtn-profile-stat ' + tone);
        card.append(el('div', 'smtn-k-label', m.label));
        card.append(el('div', 'smtn-k-val', fmt(m.fmt, r[m.k])));
        const rk = r['rank_' + m.k];
        if (rk) {
          const sub = el('div', 'smtn-k-sub smtn-rank-line' + (rk <= 3 ? ' is-top' : ''), `Ranks #${rk} of 13 counties`);
          sub.title = m.low ? 'Rank among the 13 counties (1 = lowest)' : 'Rank among the 13 counties (1 = highest)';
          card.append(sub);
        }
        grid.append(card);
      });
      wrap.append(grid);
      return wrap;
    });

    const cols = el('div', 'smtn-two smtn-profile-cols');
    const emp = el('div', 'smtn-card');
    emp.append(el('h3', 'smtn-h3', 'Largest employers'));
    const et = el('table', 'smtn-table');
    const eh = el('tr'); eh.append(el('th', null, 'Employer'), el('th', null, 'Est. employees')); et.append(el('thead')); et.firstChild.append(eh);
    const eb = el('tbody');
    (ok('tnecd_employers') || []).filter((e) => e.fips === pick).sort((a, b) => b.employees - a.employees).slice(0, 6)
      .forEach((e) => { const tr = el('tr'); tr.append(el('td', null, e.employer), el('td', null, fmt('int', e.employees))); eb.append(tr); });
    et.append(eb);
    emp.append(et, el('p', 'smtn-k-sub smtn-profile-src', 'Source: TNECD county profile'));
    const fac = el('div', 'smtn-card');
    fac.append(el('h3', 'smtn-h3', 'Business climate'));
    const f = (ok('tnecd_facts') || []).find((x) => x.fips === pick) || {};
    const ft = el('table', 'smtn-table');
    const fb = el('tbody');
    [['Property tax (per $100)', f.property_tax_rate != null ? '$' + Number(f.property_tax_rate).toFixed(2) : '—'],
     ['County sales tax', f.sales_tax_rate != null ? Number(f.sales_tax_rate).toFixed(2) + '%' : '—'],
     ['Median hourly wage', f.median_hourly_wage != null ? '$' + Number(f.median_hourly_wage).toFixed(2) : '—'],
     ['High school graduation', f.hs_grad_rate != null ? Number(f.hs_grad_rate).toFixed(1) + '%' : '—'],
     ['Interstate access', f.interstate || '—'],
     ['Nearest airport', f.nearest_airport ? `${f.nearest_airport} (${f.airport_miles} mi)` : '—'],
     ['Average commute', f.commute_minutes != null ? f.commute_minutes + ' minutes' : '—']].forEach(([k, v]) => { const tr = el('tr'); tr.append(el('td', null, k), el('td', null, v)); fb.append(tr); });
    ft.append(fb);
    fac.append(ft, el('p', 'smtn-k-sub smtn-profile-src', 'Source: TNECD county profile'));
    cols.append(emp, fac);
    const cta = el('aside', 'smtn-cta smtn-profile-cta');
    const msg = el('div');
    msg.append(el('b', null, 'Starting or growing a business in ' + name + '? '), document.createTextNode('NOVA offers free one-on-one mentoring.'));
    const links = el('div', 'smtn-cta-links');
    const a = el('a', 'smtn-cta-btn', 'Get free mentoring');
    a.href = 'https://novaec.org/mentoring/';
    a.target = '_top';
    links.append(a);
    cta.append(msg, links);
    box.replaceChildren(head, ...groups, cols, cta);
  });
  window.addEventListener('afterprint', () => document.body.classList.remove('print-profile'));

  /* ---------- Compare counties ---------- */
  window.smtnCompare = window.smtnCompare || ['119', '055', ''];
  dash.draw('cmpsel', (sel) => {
    const i = Number(sel.dataset.slot);
    const opts = Object.entries(NAMES).sort((a, b) => a[1].localeCompare(b[1]));
    sel.replaceChildren(...(i === 2 ? [new Option('(none)', '')] : []), ...opts.map(([f, n]) => new Option(n + ' County', f)));
    sel.value = window.smtnCompare[i] || '';
    sel.onchange = () => { window.smtnCompare[i] = sel.value; dash.draw('compare'); };
  });
  dash.draw('compare', (box) => {
    const all = ok('county_all');
    if (!all) { box.replaceChildren(el('div', 'smtn-note', '—')); return; }
    const picks = window.smtnCompare.filter(Boolean).filter((f, i, a) => a.indexOf(f) === i);
    const rows = picks.map((f) => all.find((r) => r.fips === f)).filter(Boolean);
    const colors = ['var(--nova-orange)', 'var(--nova-green)', 'var(--nova-black)'];
    const legend = el('div', 'smtn-legend');
    rows.forEach((r, i) => { const sw = el('span', 'smtn-sw'); sw.style.background = colors[i]; legend.append(sw, document.createTextNode(r.county + ' ')); });
    const list = el('div', 'smtn-cmp');
    METRICS.forEach((m) => {
      const vals = all.map((r) => Math.abs(Number(r[m.k]) || 0));
      const max = d3.max(vals) || 1;
      const g = el('div', 'smtn-cmp-row');
      g.append(el('div', 'smtn-cmp-label', m.label + (m.low ? ' (lower is better)' : '')));
      const bars = el('div', 'smtn-cmp-bars');
      rows.forEach((r, i) => {
        const line = el('div', 'smtn-cmp-line');
        const track = el('div', 'smtn-bar-track');
        const fill = el('div', 'smtn-bar-fill');
        fill.style.width = (Math.abs(Number(r[m.k]) || 0) / max * 100) + '%';
        fill.style.background = colors[i];
        track.append(fill);
        const rk = r['rank_' + m.k];
        line.append(track, el('span', 'smtn-cmp-val', fmt(m.fmt, r[m.k]) + (rk ? `  #${rk}` : '')));
        line.title = `${r.county}: ${fmt(m.fmt, r[m.k])}${rk ? `, rank ${rk} of 13` : ''}`;
        bars.append(line);
      });
      g.append(bars);
      list.append(g);
    });
    box.replaceChildren(legend, list);
  });

  /* ---------- Startup map with year slider ---------- */
  window.smtnAppYear = null;
  window.smtnAppMode = 'per1k';
  dash.draw('appmap', (box) => {
    const g = ok('geo'), apps = ok('bfs_apps'), prof = ok('profile');
    if (!g || !apps || !prof) { box.replaceChildren(el('div', 'smtn-note', '—')); return; }
    const years = Array.from(new Set(apps.map((r) => r.year))).sort();
    const yr = window.smtnAppYear || years[years.length - 1];
    document.querySelectorAll('#appmap-year').forEach((s) => { s.min = years[0]; s.max = years[years.length - 1]; s.value = yr; });
    document.querySelectorAll('#appmap-yearlabel').forEach((s) => { s.textContent = yr; });
    const popBy = {}; prof.forEach((r) => { popBy[r.fips] = Number(r.population); });
    const per = window.smtnAppMode === 'per1k';
    const val = (f, y) => { const r = apps.find((x) => x.fips === f && x.year === y); if (!r || r.applications === null) return null; return per ? r.applications / popBy[f] * 1000 : r.applications; };
    const allVals = apps.map((r) => val(r.fips, r.year)).filter((v) => v !== null);
    const color = d3.scaleSequential(d3.interpolateRgb('#fff1e0', '#c25a00')).domain(d3.extent(allVals));
    const feats = g.features, pick = dash.params().county || '';
    const w = Math.max(box.clientWidth || 600, 260), h = Math.round(Math.min(Math.max(w * 0.6, 260), 480));
    const proj = d3.geoMercator().fitExtent([[10, 10], [w - 10, h - 10]], {type: 'FeatureCollection', features: feats});
    const path = d3.geoPath(proj);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', `New business applications ${per ? 'per 1,000 residents ' : ''}by county, ${yr}`);
    const tip = el('div', 'smtn-tip'); tip.hidden = true;
    const f = (v) => v === null ? '—' : (per ? v.toFixed(1) : d3.format(',')(Math.round(v)));
    svg.append('g').selectAll('path').data(feats).join('path').attr('d', path)
      .attr('fill', (d) => { const v = val(d.properties.fips, yr); return v === null ? '#eee' : color(v); })
      .attr('stroke', (d) => d.properties.fips === pick ? '#050505' : '#fff').attr('stroke-width', (d) => d.properties.fips === pick ? 3 : 1.5)
      .style('cursor', 'pointer')
      .on('mousemove', (ev, d) => {
        tip.replaceChildren(el('b', null, d.properties.county + ' County'), document.createElement('br'),
          el('span', null, `${yr}: ${f(val(d.properties.fips, yr))} ${per ? 'per 1,000 residents' : 'applications'}`));
        tip.hidden = false;
        const [x, y] = d3.pointer(ev, box);
        tip.style.left = Math.max(0, Math.min(x + 12, box.clientWidth - tip.offsetWidth)) + 'px';
        tip.style.top = Math.max(0, y - 44) + 'px';
      })
      .on('mouseleave', () => { tip.hidden = true; })
      .on('click', (ev, d) => dash.setParams({county: pick === d.properties.fips ? null : d.properties.fips}));
    const lab = svg.append('g').selectAll('text').data(feats).join('text').attr('text-anchor', 'middle')
      .attr('transform', (d) => `translate(${path.centroid(d)})`).style('font-size', w < 480 ? '9px' : '11px').style('pointer-events', 'none');
    lab.append('tspan').attr('x', 0).attr('dy', '-0.2em').style('font-weight', (d) => d.properties.fips === pick ? 700 : 500).text((d) => d.properties.county);
    lab.append('tspan').attr('x', 0).attr('dy', '1.15em').text((d) => f(val(d.properties.fips, yr)));
    const lg = el('div', 'smtn-legend');
    const bar = el('span', 'smtn-legend-bar'); bar.style.background = 'linear-gradient(to right,#fff1e0,#c25a00)';
    lg.append(el('b', null, per ? 'Applications per 1,000 residents' : 'Applications'), el('span', null, f(d3.min(allVals))), bar, el('span', null, f(d3.max(allVals))));
    box.replaceChildren(svg.node(), tip, lg);
  });
  let timer = null;
  const setYear = (y) => { window.smtnAppYear = y; dash.draw('appmap'); };
  document.addEventListener('input', (e) => { if (e.target && e.target.id === 'appmap-year') setYear(Number(e.target.value)); });
  document.addEventListener('change', (e) => { if (e.target && e.target.name === 'appmap-mode') { window.smtnAppMode = e.target.value; dash.draw('appmap'); } });
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('#appmap-play');
    if (!b) return;
    const s = document.getElementById('appmap-year');
    if (timer) { clearInterval(timer); timer = null; b.textContent = '▶ Play'; return; }
    let y = Number(s.min);
    b.textContent = '❚❚ Pause';
    setYear(y);
    timer = setInterval(() => {
      y += 1;
      if (y > Number(s.max)) { clearInterval(timer); timer = null; b.textContent = '▶ Play'; return; }
      setYear(y);
    }, 700);
  });
})();

/* ---------- Tennessee applications by type, U.S. by industry ---------- */
(function () {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const SERIES = [
    {k: 'total', label: 'All applications', color: 'var(--nova-deep)'},
    {k: 'likely_employers', label: 'Likely to hire employees', color: 'var(--nova-orange)'},
    {k: 'corporations', label: 'Filed as corporations', color: '#050505'}
  ];
  dash.draw('tntypes', (box) => {
    const d = dash.data('bfs_tn_types');
    const rows = d.status === 'ok' && Array.isArray(d.data) ? d.data : [];
    if (!rows.length) { box.replaceChildren(el('div', 'smtn-note', d.status === 'error' ? 'This chart could not load.' : '—')); return; }
    const W = Math.max(280, box.clientWidth || 600), H = 260, m = {t: 10, r: 10, b: 26, l: 56};
    const x = d3.scaleLinear().domain(d3.extent(rows, (r) => r.year)).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.total)]).nice().range([H - m.b, m.t]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Tennessee new business applications by type, by year');
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 520 ? 5 : 10).tickFormat(d3.format('d')).tickSizeOuter(0));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(',')).tickSize(-(W - m.l - m.r))).call((g) => g.select('.domain').remove()).call((g) => g.selectAll('.tick line').attr('stroke-opacity', 0.6));
    SERIES.forEach((s) => {
      svg.append('path').datum(rows.filter((r) => r[s.k] != null)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', 2.2)
        .attr('d', d3.line().x((r) => x(r.year)).y((r) => y(r[s.k])));
    });
    const tip = el('div', 'smtn-tip'); tip.hidden = true;
    const guide = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#999').attr('stroke-dasharray', '3,3').style('display', 'none');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const [mx] = d3.pointer(ev);
        const yr = Math.round(x.invert(mx)); const r = rows.find((q) => q.year === yr); if (!r) return;
        guide.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
        tip.replaceChildren(el('b', null, String(yr)), ...SERIES.map((s) => el('div', null, `${s.label}: ${d3.format(',')(r[s.k])}`)));
        tip.hidden = false;
        const [px, py] = d3.pointer(ev, box);
        tip.style.left = Math.max(0, Math.min(px + 12, box.clientWidth - tip.offsetWidth)) + 'px';
        tip.style.top = Math.max(0, py - 70) + 'px';
      })
      .on('mouseleave', () => { tip.hidden = true; guide.style('display', 'none'); });
    const lg = el('div', 'smtn-legend');
    SERIES.forEach((s) => { const sw = el('span', 'smtn-sw'); sw.style.background = s.color; lg.append(sw, document.createTextNode(s.label + ' ')); });
    box.replaceChildren(svg.node(), tip, lg);
  });
  dash.calc('tn_types_latest', {inputs: ['bfs_tn_types'], fn: (rows) => {
    const r = rows[rows.length - 1], p = rows[rows.length - 2];
    if (!r) return [];
    return [{year: String(r.year), total: r.total, total_change: p ? Math.round((r.total - p.total) / p.total * 1000) / 10 : null,
      employer_share: Math.round(r.likely_employers / r.total * 1000) / 10, corp_share: Math.round(r.corporations / r.total * 1000) / 10}];
  }});
  dash.draw('usind', (box) => {
    const d = dash.data('bfs_us_industry');
    const rows = d.status === 'ok' && Array.isArray(d.data) ? d.data.filter((r) => r.applications != null) : [];
    if (!rows.length) { box.replaceChildren(el('div', 'smtn-note', '—')); return; }
    const total = d3.sum(rows, (r) => r.applications);
    const sorted = rows.slice().sort((a, b) => b.applications - a.applications);
    const max = sorted[0].applications;
    box.replaceChildren(...sorted.map((r) => {
      const row = el('div', 'smtn-bar-row');
      const lab = el('span', 'smtn-bar-label', r.sector); lab.title = r.sector;
      const tr = el('div', 'smtn-bar-track'); const f = el('div', 'smtn-bar-fill'); f.style.width = (r.applications / max * 100) + '%'; f.style.background = 'var(--nova-green)'; tr.append(f);
      row.append(lab, tr, el('span', 'smtn-bar-val', `${(r.applications / total * 100).toFixed(1)}%`));
      row.title = `${r.sector}: ${d3.format(',')(r.applications)} applications in ${r.year}`;
      return row;
    }));
  });
})();

/* ---------- County photos (black and white hero) ---------- */
(function () {
  const C = {
    bedford: ['Bedford County Courthouse, Shelbyville', 'Ichabod', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/', 'File:Bedford_County_Tennessee_Courthouse.jpg'],
    coffee: ['Coffee County Courthouse, Manchester', 'Riley Kilme', 'Public domain', '', 'File:Coffecocourthouse.JPG'],
    franklin: ['Franklin County Courthouse, Winchester', 'kyem2010', 'Public domain', '', 'File:Franklin_County_Courthouse,_Winchester,_Tennessee_6-8-2010.jpg'],
    giles: ['Giles County Courthouse, Pulaski', 'Ichabod', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/', 'File:Giles_County_Tennessee_Courthouse.jpg'],
    hickman: ['Hickman County Courthouse, Centerville', 'Ichabod', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', 'File:Hickman_County_Courthouse_-_Centerville_Tennessee_8-31-2014.JPG'],
    lawrence: ['Lawrence County Courthouse, Lawrenceburg', 'Skye Marthaler', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', 'File:Lawrence_County_Courthouse.JPG'],
    lewis: ['Lewis County Courthouse, Hohenwald', 'Skye Marthaler', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/', 'File:Lewis_County_Courthouse,_Tennessee.JPG'],
    lincoln: ['Lincoln County Courthouse, Fayetteville', 'Ichabod', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/', 'File:Lincoln_County_Tennessee_Courthouse.jpg'],
    marshall: ['Marshall County Courthouse, Lewisburg', 'Ichabod', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/', 'File:Marshall_County_Tennessee_Courthouse.jpg'],
    maury: ['Maury County Courthouse, Columbia', 'Flickr user jdj150', 'CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/', 'File:Maury_County_Tennessee_Courthouse.jpg'],
    moore: ['Moore County Courthouse, Lynchburg', 'Daniel Hartwig', 'CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/', 'File:Moore_County_Courthouse_in_Lynchburg_Tennessee_4-8-2010.jpg'],
    perry: ['Perry County Courthouse, Linden', 'SBaker43', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', 'File:TN-PE-County_Courthouse-IMG_1279.jpg'],
    wayne: ['Wayne County Courthouse, Waynesboro', 'Brian Stansberry', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', 'File:Wayne-County-Courthouse-E-tn1.jpg']
  };
  const REGION = ['Farm near Wartrace, Bedford County', 'Brian Stansberry', 'CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/', 'File:Bedford-County-farm-fields-tn1.jpg'];
  const NAME = {'003': 'bedford', '031': 'coffee', '051': 'franklin', '055': 'giles', '081': 'hickman', '099': 'lawrence', '101': 'lewis', '103': 'lincoln', '117': 'marshall', '119': 'maury', '127': 'moore', '135': 'perry', '181': 'wayne'};
  window.smtnPhotoCredit = (fips) => C[NAME[fips]];
  const credit = (c) => {
    const span = document.createElement('span');
    const a = document.createElement('a');
    a.href = 'https://commons.wikimedia.org/wiki/' + c[4];
    a.target = '_blank'; a.rel = 'noopener';
    a.textContent = c[0];
    span.append(a, document.createTextNode(', photo by ' + c[1] + ', '));
    if (c[3]) { const l = document.createElement('a'); l.href = c[3]; l.target = '_blank'; l.rel = 'noopener license'; l.textContent = c[2]; span.append(l); } else span.append(document.createTextNode(c[2].toLowerCase()));
    return span;
  };
  window.smtnPhotoCreditEl = (fips) => (C[NAME[fips]] ? credit(C[NAME[fips]]) : null);
  dash.draw('herophoto', (box) => {
    const f = dash.params().county || '';
    const hero = box.closest('.smtn-hero');
    const key = NAME[f];
    box.replaceChildren();
    hero && hero.classList.toggle('is-county', !!key);
    if (!key) {
      box.style.backgroundImage = 'url("assets/counties/region.jpg")';
      hero && hero.classList.add('has-photo');
      const rc = document.createElement('div');
      rc.className = 'smtn-hero-credit';
      rc.append(document.createTextNode('Photo: '), credit(REGION));
      box.append(rc);
      return;
    }
    box.style.backgroundImage = `url("assets/counties/${key}.jpg")`;
    hero && hero.classList.add('has-photo');
    const tag = document.createElement('div');
    tag.className = 'smtn-hero-county';
    const nm = document.createElement('b');
    nm.textContent = key.charAt(0).toUpperCase() + key.slice(1) + ' County';
    const sub = document.createElement('span');
    sub.textContent = C[key][0].split(', ')[1] + ', Tennessee';
    tag.append(nm, sub);
    box.append(tag);
    const cap = document.createElement('div');
    cap.className = 'smtn-hero-credit';
    cap.append(document.createTextNode('Photo: '), credit(C[key]));
    box.append(cap);
  });
  dash.draw('photocredits', (box) => {
    const parts = [];
    [REGION].concat(Object.values(C)).forEach((c, i) => { if (i) parts.push(document.createTextNode('; ')); parts.push(credit(c)); });
    parts.push(document.createTextNode('.'));
    box.replaceChildren(...parts);
  });
})();

/* ---------- Sortable table columns (click a header: high to low, click again: low to high) ---------- */
(function () {
  const parse = (t) => {
    t = (t || '').trim();
    if (!t || t === '—' || /not disclosed/i.test(t)) return null;
    const m = t.replace(/[$,*%+]/g, '').match(/^(-?\d+(?:\.\d+)?)\s*([KMB])?/i);
    if (!m) return t.toLowerCase();
    const mult = {k: 1e3, m: 1e6, b: 1e9}[(m[2] || '').toLowerCase()] || 1;
    return Number(m[1]) * mult;
  };
  const apply = (table) => {
    const st = table._sort;
    const tb = table.tBodies[0];
    if (!st || !tb) return;
    const rows = Array.from(tb.rows);
    const pinned = rows.filter((r) => r.classList.contains('is-total'));
    const rest = rows.filter((r) => !r.classList.contains('is-total'));
    rest.sort((a, b) => {
      const x = parse(a.cells[st.col] && a.cells[st.col].textContent), y = parse(b.cells[st.col] && b.cells[st.col].textContent);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return st.dir === 'desc' ? -c : c;
    });
    tb.append(...pinned, ...rest);
    if (table._obs) table._obs.takeRecords();
  };
  const setup = (table) => {
    if (table._sortable || !table.tHead) return;
    table._sortable = true;
    const ths = Array.from(table.tHead.rows[0].cells);
    ths.forEach((th, i) => {
      th.classList.add('smtn-sortable');
      th.tabIndex = 0;
      th.setAttribute('role', 'button');
      th.title = 'Sort by ' + th.textContent.trim();
      const go = () => {
        const cur = table._sort;
        const isText = i === 0 || /county|employer|city|industry|interstate|airport|lender|program/i.test(th.textContent) && !/miles|minutes|rate|tax/i.test(th.textContent);
        const dir = cur && cur.col === i ? (cur.dir === 'desc' ? 'asc' : 'desc') : (isText ? 'asc' : 'desc');
        table._sort = {col: i, dir};
        ths.forEach((h) => { h.removeAttribute('aria-sort'); h.classList.remove('is-asc', 'is-desc'); });
        th.setAttribute('aria-sort', dir === 'desc' ? 'descending' : 'ascending');
        th.classList.add(dir === 'desc' ? 'is-desc' : 'is-asc');
        apply(table);
      };
      th.addEventListener('click', go);
      th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    if (table.tBodies[0]) { table._obs = new MutationObserver(() => apply(table)); table._obs.observe(table.tBodies[0], {childList: true}); }
  };
  const all = () => document.querySelectorAll('main .smtn-table').forEach(setup);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
  setTimeout(all, 1500);
})();

/* Footer blog cards: newest post first, the rest rotate on each visit and with "More articles". */
(function () {
  const DATA = /\/staging\//.test(location.pathname) ? '../data/' : 'data/';
  const SECTION = {Data: ['#key-facts', 'Key facts'], Businesses: ['#biz-county', 'Business data'], Startups: ['#biz-apps', 'New business applications'],
    Funding: ['#sba-loans', 'SBA loans'], Region: ['#population', 'Population'], Guides: ['#nova-cta', 'Start & Grow Guide'], RFE: ['#rfe-cta', 'Rural Frontier Entrepreneurship']};
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  // only link to NOVA's own sites, even if the feed file were ever tampered with
  const safe = (u) => /^https:\/\/(nova-entrepreneurship-center-nova-ec\.marblism\.me|(www\.)?novaec\.org)\//.test(u) ? u : 'https://novaec.org/';
  function card(p) {
    const wrap = el('div', 'nf-card');
    const a = el('a'); a.href = safe(p.url); a.target = '_blank'; a.rel = 'noopener'; a.className = 'nf-card-link';
    a.style.cssText = 'display:flex;flex-direction:column;flex:1;color:inherit';
    const im = el('div', 'nf-card-img');
    if (p.image && /^blog\/[\w.-]+$/.test(p.image)) { const i = el('img'); i.src = DATA + p.image; i.alt = ''; i.loading = 'lazy'; i.width = 640; i.height = 360; im.appendChild(i); }
    const body = el('div', 'nf-card-body');
    const topic = (p.topics || [])[0];
    // feed dates reflect when posts moved to the new site, so they are not shown
    body.appendChild(el('span', 'nf-kicker', topic || 'NOVA blog'));
    body.appendChild(el('h3', 'nf-title', p.title));
    if (p.summary) body.appendChild(el('p', 'nf-sum', p.summary));
    const r = el('span', 'nf-read', 'Read article '); r.appendChild(el('b', null, '→')); body.appendChild(r);
    a.append(im, body); wrap.appendChild(a);
    const sec = (p.topics || []).map((t) => SECTION[t]).find((s) => s && document.querySelector(s[0]));
    if (sec) { const d = el('a', 'nf-data', 'See the data: ' + sec[1] + ' ↑'); d.href = sec[0]; d.style.cssText = 'margin:-6px 18px 16px'; wrap.appendChild(d); }
    return wrap;
  }
  async function init() {
    const box = document.querySelector('[data-blog-cards]'); if (!box) return;
    let posts;
    try { posts = (await (await fetch(DATA + 'blog.json', {cache: 'no-cache'})).json()).posts || []; } catch (e) { return; }
    if (!posts.length) return;
    posts.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const newest = posts[0], rest = posts.slice(1);
    let off = rest.length ? Math.floor(Math.random() * rest.length) : 0;
    const render = () => {
      const pick = [newest];
      for (let i = 0; i < Math.min(2, rest.length); i++) pick.push(rest[(off + i) % rest.length]);
      box.replaceChildren(...pick.map(card));
    };
    render();
    const sec = document.getElementById('nova-blog'); sec.hidden = false;
    const btn = document.querySelector('[data-blog-next]');
    if (rest.length < 3) btn.hidden = true;
    btn.addEventListener('click', () => { off = (off + 2) % rest.length; render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* Staging serves from /staging/, so point root-only downloads at the live copies. */
(function () {
  if (!/\/staging\//.test(location.pathname)) return;
  document.querySelectorAll('a[data-root-link]').forEach((a) => { a.setAttribute('href', '../' + a.getAttribute('href')); });
})();
