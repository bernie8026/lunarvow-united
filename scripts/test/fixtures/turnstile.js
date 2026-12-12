/* Browser-test boundary only. No external network and no production keys. */
(() => {
  const widgets = new Map();
  const callbacks = [];
  window.fixtureChallenges = callbacks;
  window.turnstile = {
    ready(fn) { queueMicrotask(fn); },
    render(host, options) {
      const id = String(callbacks.length);
      callbacks.push(options);
      const control = document.createElement('button');
      control.type = 'button';
      control.dataset.widget = id;
      control.textContent = 'Test verification';
      const compact = options.size === 'compact';
      control.style.cssText = 'display:block; margin:0 auto; border:1px solid #999; border-radius:4px; background:#fff;' +
        (compact ? 'width:150px;height:140px;' : 'width:100%;min-width:300px;height:65px;');
      control.addEventListener('click', () => options.callback('fixture-token-' + id));
      host.append(control);
      widgets.set(id, control);
      return id;
    },
    remove(id) {
      widgets.get(id)?.remove();
      widgets.delete(id);
    },
  };
})();
