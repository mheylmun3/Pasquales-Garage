/* Consistent, accessible shop-styled single-select menus, including
   dynamically created ingredients and platforms with OS-native pickers.
   The original <select> retains its values, validation and form behavior. */
(() => {
  const states = new WeakMap();
  let current = null;
  let activeIndex = -1;
  let typed = '';
  let lastTypedAt = 0;
  const list = document.createElement('div');
  list.id = 'shopSelectOptions';
  list.className = 'shop-select-popup';
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  document.body.append(list);
  const enabled = option => option && !option.disabled && !option.closest('optgroup:disabled');

  function sync(state) {
    const {select, trigger, value, error} = state;
    value.textContent = select.selectedOptions[0]?.textContent.trim() || 'Choose';
    value.title = value.textContent;
    trigger.setAttribute('aria-disabled', String(select.disabled));
    trigger.setAttribute('aria-required', String(select.required));
    trigger.tabIndex = select.disabled ? -1 : 0;
    if (select.validity.valid) {
      trigger.removeAttribute('aria-invalid');
      trigger.removeAttribute('aria-describedby');
      error.hidden = true;
    }
    if (current === state && (select.disabled || !select.isConnected)) close();
  }
  function place() {
    if (!current) return;
    const r = current.trigger.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) {
      close();
      return;
    }
    const gap = 5, margin = 8;
    const width = Math.min(innerWidth - 16, Math.max(r.width, 220));
    const above = r.top - margin - gap, below = innerHeight - r.bottom - margin - gap;
    const upwards = below < Math.min(list.scrollHeight || 300, 300) && above > below;
    const space = upwards ? above : below;
    const height = Math.max(40, Math.min(300, space));
    list.style.width = width + 'px';
    list.style.maxHeight = height + 'px';
    list.style.left = Math.min(Math.max(margin, r.left), innerWidth - width - margin) + 'px';
    if (upwards) {
      list.style.top = 'auto';
      list.style.bottom = (innerHeight - r.top + gap) + 'px';
    } else {
      list.style.bottom = 'auto';
      list.style.top = (r.bottom + gap) + 'px';
    }
  }
  function highlight(index) {
    if (!current || !enabled(current.select.options[index])) return;
    activeIndex = index;
    for (const node of list.children) node.classList.toggle('is-active', Number(node.dataset.index) === index);
    const node = list.children[index];
    current.trigger.setAttribute('aria-activedescendant', node.id);
    const top = node.offsetTop, bottom = top + node.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }
  function populate() {
    if (!current) return;
    list.replaceChildren();
    const { select } = current;
    [...select.options].forEach((option, index) => {
      const row = document.createElement('div');
      row.id = 'shopSelectOption-' + index;
      row.dataset.index = index;
      row.className = 'shop-select-option';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(index === select.selectedIndex));
      row.setAttribute('aria-disabled', String(!enabled(option)));
      row.textContent = option.textContent.trim();
      list.append(row);
    });
    const chosen = enabled(select.options[select.selectedIndex]) ? select.selectedIndex :
      [...select.options].findIndex(enabled);
    activeIndex = -1;
    place();
    if (chosen >= 0) highlight(chosen);
  }
  function open(state) {
    if (state.select.disabled || !state.select.options.length) return;
    if (current === state) return;
    close();
    current = state;
    state.trigger.focus({preventScroll:true});
    sync(state);
    state.trigger.setAttribute('aria-expanded', 'true');
    list.setAttribute('aria-label', state.label);
    list.hidden = false;
    list.scrollTop = 0;
    populate();
    typed = '';
  }
  function close() {
    if (!current) return;
    current.trigger.setAttribute('aria-expanded', 'false');
    current.trigger.removeAttribute('aria-activedescendant');
    current = null;
    activeIndex = -1;
    typed = '';
    list.hidden = true;
  }
  function commit(index) {
    if (!current || !enabled(current.select.options[index])) return;
    const state = current;
    const changed = state.select.selectedIndex !== index;
    state.select.selectedIndex = index;
    close();
    sync(state);
    state.trigger.focus({preventScroll:true});
    if (changed) {
      state.select.dispatchEvent(new Event('input', {bubbles:true}));
      state.select.dispatchEvent(new Event('change', {bubbles:true}));
    }
  }
  function move(step) {
    if (!current) return;
    const options = current.select.options;
    let i = activeIndex + step;
    while (i >= 0 && i < options.length) {
      if (enabled(options[i])) { highlight(i); return; }
      i += step;
    }
  }
  function edge(last) {
    if (!current) return;
    const options = [...current.select.options];
    if (last) options.reverse();
    const item = options.find(enabled);
    if (item) highlight(item.index);
  }

  function enhance(select) {
    if (states.has(select) || select.multiple || select.size > 1 || !select.isConnected) return;
    const wrap = document.createElement('div');
    wrap.className = 'shop-select-wrap';
    const trigger = document.createElement('div');
    trigger.className = 'shop-select-trigger';
    trigger.setAttribute('role','combobox');
    trigger.setAttribute('aria-haspopup','listbox');
    trigger.setAttribute('aria-expanded','false');
    trigger.setAttribute('aria-controls',list.id);
    const label = select.getAttribute('aria-label') ||
      [...select.labels || []].map(l => l.textContent.trim()).join(' ') || 'Select an option';
    const labelledby = select.getAttribute('aria-labelledby');
    if (labelledby) trigger.setAttribute('aria-labelledby',labelledby);
    else trigger.setAttribute('aria-label',label);
    const value = document.createElement('span');
    value.className = 'shop-select-value';
    trigger.append(value);
    const error = document.createElement('span');
    error.className = 'shop-select-error';
    error.id = 'shopSelectError-' + (++enhance.count);
    error.hidden = true;
    error.setAttribute('role','alert');
    const state = {select, trigger, value, wrap, error, label};
    states.set(select,state);
    select.before(wrap);
    wrap.append(select,trigger,error);
    select.classList.add('shop-native-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden','true');

    // Preserve normal value/selectedIndex behavior including programmatic
    // updates from recipe edit, ingredient search, or modal resets.
    for (const prop of ['value','selectedIndex']) {
      const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,prop);
      if (!desc?.set || !desc?.get) continue;
      Object.defineProperty(select,prop,{
        configurable:true,
        get() { return desc.get.call(this); },
        set(v) { desc.set.call(this,v); sync(state); }
      });
    }
    select.addEventListener('change',()=>sync(state));
    select.addEventListener('focus',()=>trigger.focus({preventScroll:true}));
    select.addEventListener('invalid',event=>{
      event.preventDefault();
      trigger.setAttribute('aria-invalid','true');
      trigger.setAttribute('aria-describedby',error.id);
      error.textContent = select.validationMessage;
      error.hidden = false;
      trigger.focus();
    });
    trigger.addEventListener('click',()=>current===state ? close() : open(state));
    trigger.addEventListener('blur',()=>{ if(current===state) close(); });
    trigger.addEventListener('keydown',event=>{
      if (select.disabled) return;
      const key=event.key;
      const isOpen=current===state;
      if (key==='Tab') { if (isOpen) close(); return; }
      if (key==='Escape') {
        if(isOpen) { event.preventDefault(); event.stopPropagation(); close(); }
        return;
      }
      if (['ArrowDown','ArrowUp','Home','End','Enter',' ','PageUp','PageDown'].includes(key)) {
        event.preventDefault();
        event.stopPropagation();
        if (!isOpen) {
          open(state);
          if(key==='Home') edge(false);
          if(key==='End') edge(true);
        } else if(key==='Enter'||key===' ') {
          commit(activeIndex);
        } else if(key==='Home'||key==='End') {
          edge(key==='End');
        } else if(key==='PageDown'||key==='PageUp') {
          for(let i=0;i<5;i++) move(key==='PageDown'?1:-1);
        } else move(key==='ArrowDown'?1:-1);
        return;
      }
      if (key.length===1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        if (!isOpen) open(state);
        if (!current) return;
        const now=Date.now(), ch=key.toLowerCase();
        typed=now-lastTypedAt>650 ? ch : typed+ch;
        lastTypedAt=now;
        const options=[...select.options];
        let found=options.findIndex(o=>enabled(o)&&o.textContent.trim().toLowerCase().startsWith(typed));
        if(found<0) {
          typed=ch;
          const next=options.slice(activeIndex+1).concat(options.slice(0,activeIndex+1));
          const match=next.find(o=>enabled(o)&&o.textContent.trim().toLowerCase().startsWith(ch));
          found=match?.index??-1;
        }
        if(found>=0) highlight(found);
      }
    });
    sync(state);
  }
  enhance.count=0;
  list.addEventListener('mousedown', e=>e.preventDefault());
  list.addEventListener('click', e=>{
    const option=e.target.closest('.shop-select-option');
    if(option) commit(Number(option.dataset.index));
  });
  document.addEventListener('pointerdown',e=>{
    if(current&&!list.contains(e.target)&&!current.wrap.contains(e.target)) close();
  },true);
  document.addEventListener('scroll',e=>{ if(current&&!list.contains(e.target)) place(); },true);
  window.addEventListener('resize',place);
  document.addEventListener('reset',e=>setTimeout(()=>{
    e.target.querySelectorAll('select').forEach(s=>{const state=states.get(s);if(state)sync(state);});
  }),true);

  function scan(node) {
    if(node.nodeType!==1) return;
    if(node.matches('select')) enhance(node);
    node.querySelectorAll('select').forEach(enhance);
  }
  document.querySelectorAll('select').forEach(enhance);
  const observer=new MutationObserver(records=>{
    const dirty=new Set();
    for(const record of records) {
      const target=record.target.nodeType===1?record.target:record.target.parentElement;
      const select=target?.closest('select');
      if(select) dirty.add(select);
      for(const node of record.addedNodes) scan(node);
    }
    for(const select of dirty) {
      if(!states.has(select)) enhance(select);
      const state=states.get(select);
      if(state) {sync(state); if(current===state) populate();}
    }
    if(current&&!current.select.isConnected)close();
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,
    attributeFilter:['disabled','required','selected','label','value']});
})();
