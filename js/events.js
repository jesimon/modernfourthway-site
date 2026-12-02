/*
  Events page: lists the gatherings in js/events-data.js and handles requests
  to attend. Sign-ups go to Klaviyo; nothing private (such as a home address)
  is ever on this page.
*/
(function () {
  'use strict';

  var COMPANY = 'XMCAwm';
  // Klaviyo list that receives requests to attend. Set to a dedicated
  // "Gathering requests" list once it exists; until then requests join the
  // Events interest list, marked with the properties below.
  var RSVP_LIST = 'VfxDQP';
  var TZ = 'America/Chicago';

  var events = (window.MFW_EVENTS || []).filter(function (e) {
    return e && e.id && e.title && e.start && e.end && !isNaN(new Date(e.start)) && !isNaN(new Date(e.end));
  });
  var now = new Date();
  var upcoming = events.filter(function (e) { return new Date(e.end) > now; })
    .sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
  var past = events.filter(function (e) { return new Date(e.end) <= now; })
    .sort(function (a, b) { return new Date(b.start) - new Date(a.start); }).slice(0, 8);

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function fmt(d, opts) {
    opts.timeZone = TZ;
    return new Intl.DateTimeFormat('en-US', opts).format(new Date(d));
  }
  function when(e) {
    var day = fmt(e.start, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    var t1 = fmt(e.start, { hour: 'numeric', minute: '2-digit' });
    var t2 = fmt(e.end, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    var sameDay = fmt(e.start, { year: 'numeric', month: 'numeric', day: 'numeric' }) ===
                  fmt(e.end, { year: 'numeric', month: 'numeric', day: 'numeric' });
    if (sameDay) return day + ', ' + t1 + '\u2013' + t2;
    return day + ', ' + t1 + ' \u2013 ' + fmt(e.end, { weekday: 'long', month: 'long', day: 'numeric' }) + ', ' + t2;
  }
  function where(e) {
    if (e.home) return (e.town || '') + ' \u00b7 in our home; the address is shared with approved guests';
    return [e.venue, e.town].filter(Boolean).join(', ');
  }

  /* ---------- Add to calendar (.ics) ---------- */
  function icsDate(d) { return new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function icsText(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
  function icsFor(e) {
    var loc = e.home ? e.town : [e.venue, e.town].filter(Boolean).join(', ');
    var desc = (e.description || '') + (e.home ? '\n\nThe address is sent to approved guests.' : '') +
      '\n\nhttps://modernfourthway.org/events.html';
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Modern Fourth Way//Events//EN', 'BEGIN:VEVENT',
      'UID:' + e.id + '@modernfourthway.org', 'DTSTAMP:' + icsDate(new Date()),
      'DTSTART:' + icsDate(e.start), 'DTEND:' + icsDate(e.end),
      'SUMMARY:' + icsText(e.title), 'LOCATION:' + icsText(loc), 'DESCRIPTION:' + icsText(desc),
      'URL:https://modernfourthway.org/events.html', 'END:VEVENT', 'END:VCALENDAR'];
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lines.join('\r\n'));
  }

  /* ---------- Google event data (schema.org) ---------- */
  function jsonLd() {
    if (!upcoming.length) return;
    var data = upcoming.map(function (e) {
      var place = e.home
        ? { '@type': 'Place', name: e.town, address: { '@type': 'PostalAddress', addressLocality: (e.town || '').split(',')[0], addressRegion: 'IL', addressCountry: 'US' } }
        : { '@type': 'Place', name: e.venue || e.town, address: [e.venue, e.town].filter(Boolean).join(', ') };
      var ev = {
        '@context': 'https://schema.org', '@type': 'Event', name: e.title, description: e.description,
        startDate: e.start, endDate: e.end, eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        eventStatus: e.status === 'cancelled' ? 'https://schema.org/EventCancelled' : 'https://schema.org/EventScheduled',
        location: place, image: ['https://modernfourthway.org/og-image.png'],
        organizer: { '@type': 'Organization', name: 'Modern Fourth Way', url: 'https://modernfourthway.org' },
        performer: { '@type': 'Person', name: 'Jeremy Simon' }
      };
      if (/^free$/i.test(e.price || '')) ev.isAccessibleForFree = true;
      return ev;
    });
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify(data.length === 1 ? data[0] : data);
    document.head.appendChild(s);
  }

  /* ---------- Request / reserve form ---------- */
  function field(form, id, label, type, opts) {
    opts = opts || {};
    var l = el('label', null, label); l.htmlFor = id;
    form.appendChild(l);
    if (opts.hint) form.appendChild(el('div', 'hint', opts.hint));
    var input = type === 'textarea' ? el('textarea') : el('input');
    if (type !== 'textarea') input.type = type;
    input.id = id; input.name = id;
    if (opts.required) input.required = true;
    if (opts.autocomplete) input.autocomplete = opts.autocomplete;
    if (type === 'textarea') input.rows = opts.rows || 4;
    form.appendChild(input);
    return input;
  }

  function buildForm(e, card) {
    var p = 'r-' + e.id + '-';
    var form = el('form', 'rsvp'); form.noValidate = true;
    form.appendChild(el('h3', null, e.home ? 'Request a place' : 'Reserve a place'));
    form.appendChild(el('p', 'lede', e.home
      ? 'This gathering is in our home, so we ask everyone to tell us a little about themselves first. We read every request personally, and once we\u2019ve said yes we\u2019ll send you the address and details. Please write as much as you like; there are no wrong answers.'
      : 'Let us know you\u2019re coming and we\u2019ll send you the details and a reminder.'));

    var name = field(form, p + 'name', 'Name', 'text', { required: true, autocomplete: 'name' });
    var email = field(form, p + 'email', 'Email address', 'email', { required: true, autocomplete: 'email' });
    var phone = field(form, p + 'phone', e.home ? 'Phone number' : 'Phone number (optional)', 'tel', { required: !!e.home, autocomplete: 'tel' });
    var town = field(form, p + 'town', 'Where do you live? (town or city)', 'text', { required: !!e.home, autocomplete: 'address-level2' });
    var q = {};
    if (e.home) {
      q.about = field(form, p + 'about', 'Tell us about yourself', 'textarea', { required: true, hint: 'Who you are, what your life looks like, and anything you\u2019d like us to know.' });
      q.path = field(form, p + 'path', 'Your spiritual path so far', 'textarea', { required: true, hint: 'How you came to inner work, and what has mattered most along the way.' });
      q.teachings = field(form, p + 'teachings', 'Teachings and groups you\u2019ve been part of', 'textarea', { required: true, hint: 'Fourth Way or any other: books, teachers, schools, traditions, practices.' });
      q.drawn = field(form, p + 'drawn', 'What draws you to this gathering?', 'textarea', { required: true, rows: 3 });
    } else {
      q.note = field(form, p + 'note', 'Anything you\u2019d like us to know? (optional)', 'textarea', { rows: 3 });
    }
    // Honeypot: people never see this; bots fill it in.
    var trap = el('input'); trap.type = 'text'; trap.tabIndex = -1; trap.autocomplete = 'off';
    trap.className = 'trap'; trap.setAttribute('aria-hidden', 'true'); trap.name = 'website';
    form.appendChild(trap);

    var agree = null;
    if (e.home) {
      var c = el('label', 'check plain');
      agree = el('input'); agree.type = 'checkbox'; agree.required = true;
      c.appendChild(agree);
      c.appendChild(el('span', null, 'I understand this is a request: the hosts may get in touch to talk first, and the address is shared only once they\u2019ve said yes.'));
      form.appendChild(c);
    }

    var btn = el('button', null, e.home ? 'Send My Request' : 'Reserve My Place'); btn.type = 'submit';
    form.appendChild(btn);
    var msg = el('div', 'msg'); msg.setAttribute('role', 'status'); form.appendChild(msg);
    form.appendChild(el('div', 'fine', 'What you write is read only by the hosts, Jeremy and Suzanne Simon, and is never shared. We\u2019ll email you about this gathering and future Modern Fourth Way events; you can unsubscribe anytime.'));

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      msg.className = 'msg'; msg.textContent = '';
      if (trap.value) return;
      var v = function (i) { return i ? i.value.trim() : ''; };
      var missing = [name, email, phone, town].concat(Object.keys(q).map(function (k) { return q[k]; }))
        .filter(function (i) { return i.required && !v(i); });
      if (missing.length) { msg.className = 'msg err'; msg.textContent = 'Please fill in every field marked for this gathering.'; missing[0].focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v(email))) { msg.className = 'msg err'; msg.textContent = 'Please check your email address.'; email.focus(); return; }
      if (agree && !agree.checked) { msg.className = 'msg err'; msg.textContent = 'Please tick the box to confirm you understand how requests work.'; return; }

      var full = v(name), sp = full.lastIndexOf(' ');
      var props = {
        mfw_last_rsvp_event: e.id,
        mfw_last_rsvp_title: e.title,
        mfw_last_rsvp_date: e.start,
        mfw_last_rsvp_needs_approval: !!e.home,
        mfw_phone: v(phone),
        mfw_hometown: v(town)
      };
      props['mfw_rsvp_' + e.id.replace(/[^a-z0-9]+/gi, '_')] = e.home ? 'requested' : 'registered';
      if (e.home) {
        props.mfw_about = v(q.about);
        props.mfw_spiritual_path = v(q.path);
        props.mfw_teachings = v(q.teachings);
        props.mfw_drawn_by = v(q.drawn);
      } else if (v(q.note)) {
        props.mfw_rsvp_note = v(q.note);
      }
      btn.disabled = true; var label = btn.textContent; btn.textContent = 'One moment\u2026';
      fetch('https://a.klaviyo.com/client/subscriptions/?company_id=' + COMPANY, {
        method: 'POST', headers: { 'Content-Type': 'application/json', revision: '2024-10-15' },
        body: JSON.stringify({ data: { type: 'subscription', attributes: {
          custom_source: 'modernfourthway.org Events RSVP: ' + e.id,
          profile: { data: { type: 'profile', attributes: {
            email: v(email), first_name: sp > 0 ? full.slice(0, sp) : full, last_name: sp > 0 ? full.slice(sp + 1) : '',
            properties: props } } } },
          relationships: { list: { data: { type: 'list', id: RSVP_LIST } } } } })
      }).then(function (r) {
        if (r.status !== 202) throw new Error('status ' + r.status);
        form.innerHTML = '';
        var done = el('div', 'msg ok');
        done.textContent = e.home
          ? 'Thank you, ' + (sp > 0 ? full.slice(0, sp) : full) + '. Your request has reached us. We read every one personally and will be in touch by email soon.'
          : 'You\u2019re on the list, ' + (sp > 0 ? full.slice(0, sp) : full) + '. We\u2019ll email you the details and a reminder before the gathering.';
        form.appendChild(done);
      }).catch(function () {
        msg.className = 'msg err'; msg.textContent = 'Something went wrong sending this. Please try again in a moment.';
        btn.disabled = false; btn.textContent = label;
      });
    });
    return form;
  }

  /* ---------- Cards ---------- */
  function card(e) {
    var c = el('article', 'event');
    var date = el('div', 'date');
    date.appendChild(el('span', 'mon', fmt(e.start, { month: 'short' })));
    date.appendChild(el('span', 'day', fmt(e.start, { day: 'numeric' })));
    c.appendChild(date);
    var body = el('div', 'body'); c.appendChild(body);
    if (e.type) body.appendChild(el('div', 'eyebrow', e.type));
    body.appendChild(el('h3', null, e.title));
    var meta = el('ul', 'meta');
    meta.appendChild(el('li', null, when(e)));
    meta.appendChild(el('li', null, where(e)));
    var extra = [e.price, e.seats ? e.seats + ' places' : ''].filter(Boolean).join(' \u00b7 ');
    if (extra) meta.appendChild(el('li', null, extra));
    body.appendChild(meta);
    if (e.description) body.appendChild(el('p', null, e.description));

    if (e.status === 'cancelled') { body.appendChild(el('div', 'tag', 'Cancelled')); return c; }
    var actions = el('div', 'actions'); body.appendChild(actions);
    if (e.status === 'full') {
      actions.appendChild(el('span', 'tag', 'Full'));
    } else {
      var open = el('button', 'primary', e.home ? 'Request a place' : 'Reserve a place'); open.type = 'button';
      open.setAttribute('aria-expanded', 'false');
      open.addEventListener('click', function () {
        var f = body.querySelector('form.rsvp');
        if (!f) { f = buildForm(e, c); body.appendChild(f); }
        else { f.hidden = !f.hidden; }
        open.setAttribute('aria-expanded', String(!f.hidden));
        if (!f.hidden) f.querySelector('input').focus();
      });
      actions.appendChild(open);
    }
    var cal = el('a', 'secondary', 'Add to calendar');
    cal.href = icsFor(e); cal.download = e.id + '.ics';
    actions.appendChild(cal);
    return c;
  }

  function render() {
    var list = document.getElementById('upcoming');
    var notice = document.getElementById('emptyNotice');
    if (upcoming.length) {
      notice.hidden = true;
      var h = document.getElementById('upcomingTitle'); h.hidden = false;
      upcoming.forEach(function (e) { list.appendChild(card(e)); });
      document.getElementById('interestTitle').textContent = 'Not near northern Illinois?';
      document.getElementById('interestLede').textContent = 'Tell us where you are. Gatherings will expand to wherever interest gathers, and you\u2019ll hear first about new dates.';
    }
    if (past.length) {
      var wrap = document.getElementById('past'); wrap.hidden = false;
      var ul = wrap.querySelector('ul');
      past.forEach(function (e) {
        ul.appendChild(el('li', null, fmt(e.start, { month: 'long', day: 'numeric', year: 'numeric' }) + ' \u00b7 ' + e.title + (e.town ? ' \u00b7 ' + e.town : '')));
      });
    }
    jsonLd();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
})();
