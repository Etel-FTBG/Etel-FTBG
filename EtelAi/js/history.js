/* ETEL AI - the list of chats: open one, start a new one, delete one. */
(function () {
  'use strict';
  var el = UI.el, icon = UI.icon;

  function dayOf(c) { return c.updated_at ? String(c.updated_at).slice(0, 10) : ''; }

  /* Fills a box with the chats. onOpen(conversationId, messages) and onNew() come from the app. */
  async function fill(box, onOpen, onDeleted) {
    box.textContent = '';
    if (!UI.session.signedIn) { box.appendChild(el('p', { class: 'empty' }, t('Sign in to keep your chats.'))); return; }
    box.appendChild(el('p', { class: 'empty', role: 'status' }, t('Loading')));
    var r = await UI.api('chat.php?action=list_conversations');
    box.textContent = '';
    if (!r.ok) {
      box.appendChild(el('p', { class: 'empty', role: 'alert' }, r.error));
      box.appendChild(el('button', { type: 'button', class: 'btn', onclick: function () { fill(box, onOpen, onDeleted); } }, t('Try again')));
      return;
    }
    var list = r.data.conversations;
    if (!list.length) { box.appendChild(el('p', { class: 'empty' }, t('No chats yet'))); return; }
    var newest = list.map(dayOf).sort().pop(), d = new Date();
    var today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    var head = '';
    list.forEach(function (c) {
      var id = Number(c.id);
      var group = id === -1 ? t('Before') : (dayOf(c) === today && newest === today ? t('Today') : t('Before'));
      if (group !== head) { head = group; box.appendChild(el('p', { class: 'head' }, group)); }
      var name = id === -1 ? t('Earlier messages') : (c.title || t('New chat'));
      var open = el('button', { type: 'button', class: 'chat-name' + (Chat.current() === id ? ' on' : ''), onclick: async function () {
        var h = await UI.api('chat.php?action=history&full=1&conversation_id=' + id);
        if (h.ok) onOpen(id, h.data.messages); else Chat.problem(h.error);
      } }, icon('message'), el('span', { dir: 'auto' }, name));
      var del = el('button', { type: 'button', class: 'chat-del', 'aria-label': t('Delete this chat') + ': ' + name, onclick: function () {
        confirmBox(t('Delete this chat? This cannot be undone.'), t('Delete'), async function () {
          var x = await UI.api('chat.php', { action: 'delete_conversation', conversation_id: id });
          if (!x.ok) { Chat.problem(x.error); return; }
          onDeleted(id);
          fill(box, onOpen, onDeleted);
        });
      } }, icon('x'));
      box.appendChild(el('div', { class: 'chat-row' }, open, del));
    });
  }

  function confirmBox(text, yes, run) {
    var back = el('div', { class: 'shade mid' });
    var no = el('button', { type: 'button', class: 'btn', onclick: function () { back.remove(); } }, t('Cancel'));
    back.appendChild(el('div', { class: 'ask', role: 'alertdialog', 'aria-modal': 'true' }, el('p', null, text),
      el('div', { class: 'two' }, no, el('button', { type: 'button', class: 'btn danger', onclick: function () { back.remove(); run(); } }, yes))));
    document.body.appendChild(back);
    no.focus();
  }

  window.History_ = { fill: fill, confirm: confirmBox };
})();
