(function(){
  const msDay = 24*60*60*1000;

  // parse flexible date strings (YYYY-MM-DD) or Date objects
  const parse = d => {
    if(!d) return null;
    if(d instanceof Date) return d;
    if(typeof d === 'number') return new Date(d);
    if(typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) return new Date(d + 'T00:00:00');
    return new Date(d);
  };

  // load projects from localStorage (key: ct_projects)
  function loadTasksFromStorage(){
    try{
      const raw = localStorage.getItem('ct_projects');
      const projects = raw ? JSON.parse(raw) : [];
      if(!Array.isArray(projects) || projects.length===0) return null;
      return projects.map((p, idx) => ({
        id: p.id || ('p'+idx),
        name: p.name || p.title || `Projeto ${idx+1}`,
        start: p.startDate || p.start || p.created || null,
        end: p.endDate || p.end || p.updated || null,
        progress: p.progress || 0,
        raw: p
      }));
    }catch(err){
      console.warn('Erro ao ler ct_projects', err);
      return null;
    }
  }

  // fallback sample tasks
  const sampleTasks = [
    { id:1, name:'Projeto Testes', start:'2026-06-20', end:'2026-07-20', progress: 60 },
    { id:2, name:'Atualização UI', start:'2026-07-01', end:'2026-07-18', progress: 30 },
    { id:3, name:'Deploy', start:'2026-07-15', end:'2026-07-25', progress: 10 }
  ];

  let tasks = loadTasksFromStorage() || sampleTasks;
  let filterTerm = '';

  // configurable visible range (days)
  let rangeDays = 60; // mutable

  function renderGantt(range){
    // recompute date bounds from tasks
    const filtered = tasks.filter(t => !filterTerm || (t.name || '').toLowerCase().includes(filterTerm.toLowerCase()));
    const dates = filtered.flatMap(t => [parse(t.start), parse(t.end)]).filter(Boolean);
    if(dates.length===0){
      const body = document.getElementById('gantt');
      body.innerHTML = '<div class="placeholder-panel"><h2>Nenhum projeto</h2><p>Adicione projetos no painel para visualizar aqui.</p></div>';
      return;
    }

    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));

    // pad range by 2 days each side
    const startDate = new Date(minDate);
    startDate.setDate(startDate.getDate() - 2);
    const endDate = new Date(maxDate);
    endDate.setDate(endDate.getDate() + 2);

    const totalDays = Math.ceil((endDate - startDate)/msDay);
    const visibleDays = Math.min(totalDays, range);

    const header = document.getElementById('gantt-header');
    const body = document.getElementById('gantt');

    // render header days with fixed width (matches CSS .col 40px)
    header.innerHTML = '';
    for(let i=0;i<visibleDays; i++){
      const d = new Date(startDate.getTime() + i*msDay);
      const el = document.createElement('div');
      el.className = 'gantt-day';
      el.style.flex = '0 0 40px';
      el.style.width = '40px';
      el.style.textAlign = 'center';
      el.style.fontSize = '12px';
      el.style.color = 'var(--muted)';
      el.textContent = `${d.getDate()}/${d.getMonth()+1}`;
      header.appendChild(el);
    }

    function dayToPercent(date){
      if(!date) return 0;
      const diff = (date - startDate)/msDay;
      return (diff/visibleDays) * 100;
    }

    const today = new Date();

    body.innerHTML = '';
    filtered.forEach(task => {
      const row = document.createElement('div');
      row.className = 'gantt-row';

      const name = document.createElement('div');
      name.className = 'gantt-task-name';
      name.textContent = task.name;

      const timeline = document.createElement('div');
      timeline.className = 'gantt-timeline';

      // grid columns
      const grid = document.createElement('div');
      grid.className = 'gantt-grid';
      for(let i=0;i<visibleDays; i++){
        const col = document.createElement('div');
        col.className = 'col';
        grid.appendChild(col);
      }

      const s = parse(task.start);
      const e = parse(task.end);
      if(s && e){
        let left = dayToPercent(s);
        let right = dayToPercent(e);
        // clamp
        left = Math.max(0, Math.min(100, left));
        right = Math.max(0, Math.min(100, right));
        const width = Math.max(0.5, right - left);

        const bar = document.createElement('div');
        bar.className = 'gantt-bar';
        bar.style.left = left + '%';
        bar.style.width = width + '%';
        bar.style.background = 'linear-gradient(90deg,#14b8ff,#6b4bff)';

        // progress inner
        const progress = document.createElement('div');
        progress.className = 'gantt-progress';
        progress.style.width = (task.progress||0) + '%';
        progress.style.background = 'rgba(255,255,255,0.9)';
        bar.appendChild(progress);

        // tooltip / info
        const info = document.createElement('div');
        info.className = 'gantt-info';
        const daysLeft = Math.ceil((e - new Date())/msDay);
        info.textContent = `Conclusão: ${task.end} • ${Math.max(daysLeft,0)} dias restantes`;
        info.style.position = 'absolute';
        info.style.top = 'calc(100% + 8px)';
        info.style.left = left + '%';
        info.style.transform = 'translateX(0)';
        info.style.color = 'var(--muted)';
        info.style.fontSize = '12px';

        timeline.appendChild(grid);
        timeline.appendChild(bar);
        timeline.appendChild(info);

        // today marker (only if visible)
        if(today >= startDate && today <= endDate){
          const todayPercent = dayToPercent(today);
          const todayLine = document.createElement('div');
          todayLine.className = 'gantt-today';
          todayLine.style.left = todayPercent + '%';
          timeline.appendChild(todayLine);
        }

        // add resize handles
        const leftHandle = document.createElement('div');
        leftHandle.className = 'handle left';
        const rightHandle = document.createElement('div');
        rightHandle.className = 'handle right';
        bar.appendChild(leftHandle);
        bar.appendChild(rightHandle);

        // helper: date -> YYYY-MM-DD
        const toISO = d => (d instanceof Date) ? d.toISOString().slice(0,10) : d;

        // compute day width from header
        const dayWidth = header.querySelector('.gantt-day')?.offsetWidth || 40;

        // pointer drag helpers
        function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

        // resize left handle
        leftHandle.addEventListener('pointerdown', (ev)=>{
          ev.stopPropagation(); ev.preventDefault();
          leftHandle.setPointerCapture(ev.pointerId);
          const startX = ev.clientX;
          const startLeftDays = Math.round((s - startDate)/msDay);
          const startRightDays = Math.round((e - startDate)/msDay);
          function onMove(e2){
            const deltaPx = e2.clientX - startX;
            const deltaDays = Math.round(deltaPx / dayWidth);
            let newLeft = clamp(startLeftDays + deltaDays, 0, startRightDays - 1);
            const newWidthDays = startRightDays - newLeft;
            bar.style.left = (newLeft/visibleDays*100) + '%';
            bar.style.width = (newWidthDays/visibleDays*100) + '%';
            bar.classList.add('dragging');
          }
          function onUp(e2){
            leftHandle.releasePointerCapture(ev.pointerId);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            bar.classList.remove('dragging');
            // persist
            const leftPercent = parseFloat(bar.style.left) || 0;
            const leftDays = Math.round((leftPercent/100) * visibleDays);
            const newStart = new Date(startDate);
            newStart.setDate(newStart.getDate() + leftDays);
            task.start = toISO(newStart);
            if(task.raw) task.raw.startDate = task.start;
            saveTaskToStorage(task);
            renderGantt(rangeDays);
          }
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });

        // resize right handle
        rightHandle.addEventListener('pointerdown', (ev)=>{
          ev.stopPropagation(); ev.preventDefault();
          rightHandle.setPointerCapture(ev.pointerId);
          const startX = ev.clientX;
          const startLeftDays = Math.round((s - startDate)/msDay);
          const startRightDays = Math.round((e - startDate)/msDay);
          function onMove(e2){
            const deltaPx = e2.clientX - startX;
            const deltaDays = Math.round(deltaPx / dayWidth);
            let newRight = clamp(startRightDays + deltaDays, startLeftDays + 1, visibleDays);
            const newWidthDays = newRight - startLeftDays;
            bar.style.left = (startLeftDays/visibleDays*100) + '%';
            bar.style.width = (newWidthDays/visibleDays*100) + '%';
            bar.classList.add('dragging');
          }
          function onUp(e2){
            rightHandle.releasePointerCapture(ev.pointerId);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            bar.classList.remove('dragging');
            // persist
            const leftPercent = parseFloat(bar.style.left) || 0;
            const widthPercent = parseFloat(bar.style.width) || 0;
            const leftDays = Math.round((leftPercent/100) * visibleDays);
            const widthDays = Math.round((widthPercent/100) * visibleDays);
            const newEnd = new Date(startDate);
            newEnd.setDate(newEnd.getDate() + leftDays + widthDays);
            task.end = toISO(newEnd);
            if(task.raw) task.raw.endDate = task.end;
            saveTaskToStorage(task);
            renderGantt(rangeDays);
          }
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });

        // drag whole bar to move
        bar.addEventListener('pointerdown', (ev)=>{
          if(ev.target === leftHandle || ev.target === rightHandle) return;
          ev.stopPropagation(); ev.preventDefault();
          bar.setPointerCapture(ev.pointerId);
          const startX = ev.clientX;
          const startLeftDays = Math.round((s - startDate)/msDay);
          const startRightDays = Math.round((e - startDate)/msDay);
          const widthDays = startRightDays - startLeftDays;
          let moved = false;
          function onMove(e2){
            const deltaPx = e2.clientX - startX;
            const deltaDays = Math.round(deltaPx / dayWidth);
            let newLeft = clamp(startLeftDays + deltaDays, 0, visibleDays - widthDays);
            let newRight = newLeft + widthDays;
            bar.style.left = (newLeft/visibleDays*100) + '%';
            bar.style.width = (widthDays/visibleDays*100) + '%';
            bar.classList.add('dragging');
            moved = true;
          }
          function onUp(e2){
            bar.releasePointerCapture(ev.pointerId);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            bar.classList.remove('dragging');
            if(!moved){
              openModalForTask(task);
              return;
            }
            // persist move
            const leftPercent = parseFloat(bar.style.left) || 0;
            const leftDays = Math.round((leftPercent/100) * visibleDays);
            const newStart = new Date(startDate);
            newStart.setDate(newStart.getDate() + leftDays);
            const newEnd = new Date(newStart);
            newEnd.setDate(newEnd.getDate() + widthDays);
            task.start = toISO(newStart);
            task.end = toISO(newEnd);
            if(task.raw){ task.raw.startDate = task.start; task.raw.endDate = task.end; }
            saveTaskToStorage(task);
            renderGantt(rangeDays);
          }
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });
      } else {
        // if no dates, show placeholder timeline
        timeline.appendChild(grid);
      }

      row.appendChild(name);
      row.appendChild(timeline);
      body.appendChild(row);
    });

    // ensure header/body scroll alignment (sync)
    try{
      header.scrollLeft = 0;
      body.scrollLeft = 0;
      body.addEventListener('scroll', ()=> { header.scrollLeft = body.scrollLeft; });
      header.addEventListener('scroll', ()=> { body.scrollLeft = header.scrollLeft; });
    }catch(e){/* ignore */}
  }

  // initial render
  renderGantt(rangeDays);

  // attach zoom controls
  const zoomIn = document.getElementById('zoomIn');
  const zoomOut = document.getElementById('zoomOut');
  const scaleLabel = document.getElementById('gantt-scale');
  function updateScaleLabel(){
    if(scaleLabel) scaleLabel.textContent = `${rangeDays} dias`;
  }
  updateScaleLabel();

  zoomIn && zoomIn.addEventListener('click', ()=>{
    rangeDays = Math.min(365, rangeDays + 10);
    renderGantt(rangeDays);
    updateScaleLabel();
  });
  zoomOut && zoomOut.addEventListener('click', ()=>{
    rangeDays = Math.max(14, rangeDays - 10);
    renderGantt(rangeDays);
    updateScaleLabel();
  });

  // search input with debounce
  const searchInput = document.getElementById('gantt-search');
  let searchTimer = null;
  if(searchInput){
    searchInput.addEventListener('input', (e)=>{
      clearTimeout(searchTimer);
      searchTimer = setTimeout(()=>{
        filterTerm = (e.target.value||'').trim();
        renderGantt(rangeDays);
      }, 220);
    });
  }

  // search position toggle (inline / right) persisted in localStorage
  const ganttControls = document.getElementById('ganttControls');
  const searchToggle = document.getElementById('ganttSearchPosToggle');
  function applySearchPos(){
    const pos = localStorage.getItem('gantt_search_pos') || 'inline';
    if(ganttControls){
      if(pos === 'right') ganttControls.classList.add('search-right'); else ganttControls.classList.remove('search-right');
    }
    if(searchToggle){
      // small SVG icons
      const svgInline = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 12h12M12 6l6 6-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      const svgRight = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      searchToggle.innerHTML = (pos === 'right') ? svgRight : svgInline;
    }
  }
  applySearchPos();
  if(searchToggle){
    searchToggle.addEventListener('click', ()=>{
      const current = localStorage.getItem('gantt_search_pos') || 'inline';
      const next = current === 'right' ? 'inline' : 'right';
      localStorage.setItem('gantt_search_pos', next);
      // animate the input briefly
      const inputEl = document.getElementById('gantt-search');
      if(inputEl){
        inputEl.classList.add('moving');
        setTimeout(()=> inputEl.classList.remove('moving'), 360);
      }
      applySearchPos();
    });
  }

  // Modal helpers
  const modal = document.getElementById('ganttModal');
  const modalOverlay = document.getElementById('ganttModalOverlay');
  const modalClose = document.getElementById('ganttModalClose');
  const modalBody = document.getElementById('ganttModalBody');
  const modalAction = document.getElementById('ganttModalAction');

  // save task back to localStorage key ct_projects
  function saveTaskToStorage(task){
    try{
      const raw = localStorage.getItem('ct_projects');
      let arr = raw ? JSON.parse(raw) : null;
      if(Array.isArray(arr)){
        const idx = arr.findIndex(p => p.id == task.id || (task.raw && p.id == task.raw.id));
        if(idx >= 0){
          arr[idx].startDate = task.start;
          arr[idx].endDate = task.end;
          arr[idx].progress = task.progress;
        } else {
          arr.push({ id: task.id, name: task.name, startDate: task.start, endDate: task.end, progress: task.progress });
        }
      } else {
        // create a new array from current tasks
        arr = tasks.map(t => ({ id: t.id, name: t.name, startDate: t.start, endDate: t.end, progress: t.progress }));
      }
      localStorage.setItem('ct_projects', JSON.stringify(arr));
    }catch(e){
      console.warn('Erro ao salvar ct_projects', e);
    }
  }

  function openModalForTask(task){
    const html = `
      <div>
        <p><strong>Nome:</strong> ${task.name}</p>
        <label style="display:block;margin-top:8px">Início: <input id="gantt_input_start" type="date" value="${task.start || ''}"></label>
        <label style="display:block;margin-top:8px">Conclusão: <input id="gantt_input_end" type="date" value="${task.end || ''}"></label>
        <label style="display:block;margin-top:8px">Progresso: <input id="gantt_input_progress" type="number" min="0" max="100" value="${task.progress || 0}"></label>
      </div>
    `;
    openModal(task.name, html, null);

    // attach save handler
    const saveBtn = document.getElementById('ganttModalSave');
    if(saveBtn){
      saveBtn.onclick = () => {
        const s = document.getElementById('gantt_input_start')?.value;
        const e = document.getElementById('gantt_input_end')?.value;
        const p = parseInt(document.getElementById('gantt_input_progress')?.value || 0, 10) || 0;
        if(!s || !e){
          alert('Informe datas válidas para início e término.');
          return;
        }
        task.start = s;
        task.end = e;
        task.progress = Math.max(0, Math.min(100, p));
        if(task.raw){ task.raw.startDate = s; task.raw.endDate = e; task.raw.progress = task.progress; }
        saveTaskToStorage(task);
        renderGantt(rangeDays);
        closeModal();
      };
    }
  }

  function openModal(title, htmlContent, actionHref){
    const titleEl = document.getElementById('ganttModalTitle');
    if(titleEl) titleEl.textContent = title || 'Detalhes do Projeto';
    if(modalBody) modalBody.innerHTML = htmlContent || '';
    if(modal) modal.classList.add('show');
    if(modal) modal.setAttribute('aria-hidden','false');
    if(modalAction) modalAction.onclick = () => { if(actionHref) window.location.href = actionHref; };
  }

  function closeModal(){
    if(modal) modal.classList.remove('show');
    if(modal) modal.setAttribute('aria-hidden','true');
  }

  modalClose && modalClose.addEventListener('click', closeModal);
  modalOverlay && modalOverlay.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e)=>{ if(e.key==='Escape') closeModal(); });

  // watch localStorage changes (live updates from other tabs)
  window.addEventListener('storage', (e)=>{
    if(e.key === 'ct_projects'){
      const loaded = loadTasksFromStorage();
      if(loaded) tasks = loaded;
      renderGantt(rangeDays);
    }
  });

})();
