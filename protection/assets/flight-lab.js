/* Browser-only flight programming workbench. Commands are a fixed vocabulary,
   not executable code. The simulation never opens a connection to a drone. */
(() => {
  'use strict';
  if (window.PORTFOLIO_FLIGHT_LAB) return;

  const locales = {
    'zh-HK': [
      '無人機編程實驗室','編一條航線，親手試飛','無人機由原點面向北方起飛。排好前進、後退同轉向指令，再播放或者逐步執行，對照預計航線同實際軌跡。','飛行指令','模擬飛行區','虛線係預計航線，實線係已飛路線。每格代表一個單位。','位置 X','位置 Y','朝向','進度','前進','後退','左轉','右轉','格','度','指令','數值','上移','下移','刪除','加一行','正方形範例','清空','試飛','暫停','繼續','逐步執行','返起點','就緒','飛行中','已暫停','航線已完成','加入第一行指令就可以開始。','指令數目已達上限。','請揀有效指令。','移動請輸入 1 至 10 嘅整數；轉向請用 90、180 或 270 度。','航線飛出界，試下縮短距離或者轉向。','第 {n} 行','重新試飛','指令清單','直行 1–10 格；轉向 90°、180° 或 270°。'
    ],
    'zh-CN': [
      '无人机编程实验室','编写航线，模拟试飞','无人机从原点朝北出发。排列前进、后退和转向指令，然后播放或单步执行，对比预计航线与实际轨迹。','飞行指令','模拟飞行区','虚线为预计航线，实线为已飞路线。每格代表一个单位。','位置 X','位置 Y','朝向','进度','前进','后退','左转','右转','格','度','指令','数值','上移','下移','删除','添加一行','正方形示例','清空','试飞','暂停','继续','单步执行','回到起点','就绪','飞行中','已暂停','航线已完成','添加第一行指令即可开始。','指令数量已达上限。','请选择有效指令。','移动请输入 1 至 10 的整数；转向请用 90、180 或 270 度。','航线超出范围，请缩短距离或转向。','第 {n} 行','再次试飞','指令列表','直行 1–10 格；转向 90°、180° 或 270°。'
    ],
    en: [
      'Drone programming lab','Programme a flight','Start at the origin, facing north. Arrange movements and turns, then run the programme or step through it to compare the planned route with the flight trail.','Flight programme','Simulated airspace','Dashed: planned route. Solid: flown route. Each grid square is one unit.','Position X','Position Y','Heading','Progress','Forward','Back','Turn left','Turn right','cells','degrees','Instruction','Amount','Move up','Move down','Delete','Add a line','Square example','Clear','Run','Pause','Resume','Step','Rewind','Ready','Flying','Paused','Flight complete','Add your first instruction to begin.','The instruction limit has been reached.','Choose a valid instruction.','Move 1–10 whole cells, or turn by 90, 180 or 270 degrees.','This route leaves the grid. Shorten the distance or add a turn.','Line {n}','Run again','Instruction list','Move 1–10 cells; turn 90°, 180° or 270°.'
    ],
    ja: [
      'ドローンプログラミングラボ','飛行ルートを組んでみよう','ドローンは原点から北向きに出発します。移動と旋回を並べ、再生または一手ずつ実行して、計画と飛行軌跡を比べましょう。','飛行プログラム','模擬飛行エリア','破線は予定経路、実線は飛行済みの経路です。1 マスが 1 単位です。','X 座標','Y 座標','機首の向き','進行状況','前進','後退','左旋回','右旋回','マス','度','命令','値','上へ','下へ','削除','行を追加','正方形の例','すべて消去','実行','一時停止','再開','一手進める','始点に戻す','準備完了','飛行中','一時停止中','飛行完了','最初の命令を追加してください。','命令数が上限に達しました。','有効な命令を選んでください。','移動は 1～10 の整数、旋回は 90、180、270 度を選んでください。','範囲を超えます。距離を縮めるか旋回を追加してください。','{n} 行目','もう一度実行','命令一覧','移動は 1～10 マス、旋回は 90°、180°、270°です。'
    ],
    ko: [
      '드론 프로그래밍 실험실','나만의 비행 경로 만들기','드론은 원점에서 북쪽을 향해 출발합니다. 이동과 회전 명령을 배열한 뒤 실행하거나 한 단계씩 진행해 계획과 비행 궤적을 비교하세요.','비행 프로그램','모의 비행 구역','점선은 계획 경로, 실선은 비행한 경로입니다. 격자 한 칸이 한 단위입니다.','X 좌표','Y 좌표','기수 방향','진행','전진','후진','좌회전','우회전','칸','도','명령','값','위로','아래로','삭제','줄 추가','정사각형 예시','전체 삭제','실행','일시 정지','계속','한 단계','원점으로','준비됨','비행 중','일시 정지됨','비행 완료','첫 번째 명령을 추가하세요.','명령 수가 한도에 도달했습니다.','올바른 명령을 선택하세요.','이동은 1~10칸의 정수, 회전은 90도, 180도 또는 270도로 입력하세요.','경로가 구역을 벗어납니다. 거리를 줄이거나 방향을 바꾸세요.','{n}번째 줄','다시 실행','명령 목록','이동 1~10칸, 회전 90°, 180° 또는 270°.'
    ],
    th: [
      'ห้องทดลองเขียนโปรแกรมโดรน','เขียนเส้นทางบินของคุณ','โดรนเริ่มจากจุดกำเนิดโดยหันหน้าไปทางทิศเหนือ เรียงคำสั่งเคลื่อนที่และเลี้ยว จากนั้นกดเริ่มหรือทำทีละขั้นเพื่อเปรียบเทียบเส้นทางที่วางแผนไว้กับเส้นทางที่บินจริง','โปรแกรมการบิน','พื้นที่บินจำลอง','เส้นประคือเส้นทางที่วางแผนไว้ เส้นทึบคือเส้นทางที่บินแล้ว หนึ่งช่องเท่ากับหนึ่งหน่วย','ตำแหน่ง X','ตำแหน่ง Y','ทิศหัวโดรน','ความคืบหน้า','เดินหน้า','ถอยหลัง','เลี้ยวซ้าย','เลี้ยวขวา','ช่อง','องศา','คำสั่ง','ค่า','เลื่อนขึ้น','เลื่อนลง','ลบ','เพิ่มบรรทัด','ตัวอย่างสี่เหลี่ยม','ล้างทั้งหมด','เริ่มบิน','พัก','บินต่อ','ทีละขั้น','กลับจุดเริ่ม','พร้อม','กำลังบิน','หยุดชั่วคราว','บินเสร็จแล้ว','เพิ่มคำสั่งแรกเพื่อเริ่มต้น','จำนวนคำสั่งถึงขีดจำกัดแล้ว','กรุณาเลือกคำสั่งที่ถูกต้อง','ระยะทางต้องเป็นจำนวนเต็ม 1–10 ช่อง และมุมเลี้ยวต้องเป็น 90, 180 หรือ 270 องศา','เส้นทางออกนอกพื้นที่ ให้ลดระยะทางหรือเพิ่มคำสั่งเลี้ยว','บรรทัดที่ {n}','บินอีกครั้ง','รายการคำสั่ง','เคลื่อนที่ 1–10 ช่อง เลี้ยว 90°, 180° หรือ 270°'
    ],
    ru: [
      'Лаборатория программирования дронов','Запрограммируйте полёт','Дрон стартует из начала координат носом на север. Расставьте команды движения и поворота, затем запустите программу или выполняйте её по шагам, сравнивая план с траекторией.','Программа полёта','Полётное поле','Пунктир — план, сплошная линия — пройденный путь. Одна клетка равна одной единице.','Координата X','Координата Y','Курс','Выполнено','Вперёд','Назад','Влево','Вправо','кл.','град.','Команда','Значение','Выше','Ниже','Удалить','Добавить строку','Пример: квадрат','Очистить','Запуск','Пауза','Продолжить','Один шаг','В начало','Готово','Полёт','На паузе','Полёт завершён','Добавьте первую команду.','Достигнут предел числа команд.','Выберите допустимую команду.','Для движения задайте целое число от 1 до 10, для поворота — 90, 180 или 270 градусов.','Маршрут выходит за поле. Сократите расстояние или добавьте поворот.','Строка {n}','Ещё раз','Список команд','Движение: 1–10 клеток. Поворот: 90°, 180° или 270°.'
    ]
  };
  const keys = 'eyebrow title intro editor map legend x y heading progress forward back left right cells degrees instruction amount up down remove add example clear run pause resume step reset ready playing paused complete empty limit op invalidAmount bounds line replay list guide'.split(' ');
  const dictionaries = Object.fromEntries(Object.entries(locales).map(([tag,strings])=>[tag,Object.fromEntries(keys.map((k,j)=>[k,strings[j]]))]));
  const more = 'undo redo previous speed edit view fix destination distance allowance edge'.split(' ');
  for (const [tag,strings] of Object.entries({
    'zh-HK': ['復原','重做','上一步','播放速度','編輯指令','睇航線','修改第 {n} 行','預計終點','總格數','呢個方向最多仲可以行 {n} 格。','已經到邊界，試下轉向或者掉轉行。'],
    'zh-CN': ['撤销','重做','上一步','播放速度','编辑指令','查看航线','修改第 {n} 行','预计终点','总格数','这个方向最多还能走 {n} 格。','已到边界，请转向或反向移动。'],
    en: ['Undo','Redo','Previous step','Playback speed','Edit programme','View route','Fix line {n}','Destination','Total cells','Maximum in this direction is {n}.','At the edge. Turn or reverse direction.'],
    ja: ['元に戻す','やり直す','1つ戻る','再生速度','命令を編集','ルートを見る','{n} 行目を修正','到着予定地点','合計マス数','この方向にはあと {n} マス進めます。','端まで来ました。向きを変えるか、逆方向に進んでください。'],
    ko: ['실행 취소','다시 실행','이전 단계','재생 속도','명령 편집','경로 보기','{n}번째 줄 수정','예상 도착점','총 이동 칸 수','이 방향으로는 최대 {n}칸 더 이동할 수 있어요.','경계에 도달했어요. 회전하거나 반대 방향으로 이동하세요.'],
    th: ['เลิกทำ','ทำซ้ำ','ย้อนหนึ่งขั้น','ความเร็วในการเล่น','แก้ไขคำสั่ง','ดูเส้นทาง','แก้ไขบรรทัดที่ {n}','จุดหมาย','จำนวนช่องทั้งหมด','ไปทางนี้ได้อีกไม่เกิน {n} ช่อง','ถึงขอบตารางแล้ว ให้เลี้ยวหรือเคลื่อนที่ไปทางตรงข้าม'],
    ru: ['Отменить','Повторить','На шаг назад','Скорость','Изменить команды','Показать маршрут','Исправить строку {n}','Конечная точка','Всего клеток','В этом направлении можно пройти не больше {n} кл.','Достигнута граница. Поверните или двигайтесь в обратную сторону.']
  })) more.forEach((key,i)=>{dictionaries[tag][key]=strings[i];});
  const ops = ['forward','back','left','right'];
  const make = (tag,cls,attr) => {
    const n=document.createElement(tag); if(cls)n.className=cls;
    for(const [k,v] of Object.entries(attr||{}))n.setAttribute(k,v);
    return n;
  };
  const svg = (tag,attrs) => {
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs||{}))n.setAttribute(k,v);
    return n;
  };
  function makeFlightCraft() {
    const craft=svg('g',{class:'flight-lab-craft','data-flight-craft':'','aria-hidden':'true'});
    const frame=svg('g',{fill:'none',stroke:'none','stroke-linejoin':'round','stroke-linecap':'round'});
    craft.append(frame);
    const dark='var(--fl-craft-dark,#15201e)', metal='var(--fl-craft-metal,#abc2bb)';
    const light='var(--fl-craft-light,#ecf5ef)', gold='var(--fl-craft-gold,#ffda54)';
    const path=(d,attrs)=>svg('path',{d,...attrs});
    // Each rotor spins around its own (0,0). The motor's outer group carries its offset.
    for (const [x,y,phase] of [[-9,-8,28],[9,-8,-28],[-9,8,-35],[9,8,35]]) {
      const arm='M'+(Math.sign(x)*2)+' '+(Math.sign(y)*2)+' L'+x+' '+y;
      frame.append(path(arm,{stroke:dark,'stroke-width':4}),path(arm,{stroke:metal,'stroke-width':2.3}));
      const motor=svg('g',{transform:'translate('+x+' '+y+')'});
      const phaseGroup=svg('g',{transform:'rotate('+phase+')'});
      const prop=svg('g',{class:'flight-lab-prop','data-spin':x*y>0?'cw':'ccw'});
      const blade='M-.48-.65Q1.9-2.1 4.9-1.9Q5.3-1.65 5.05-.95Q3.2.1 .6.55Z';
      prop.append(path(blade,{fill:light}),path(blade,{fill:light,transform:'rotate(180)'}));
      phaseGroup.append(prop);
      motor.append(svg('circle',{r:5.7,fill:dark,stroke:metal,'stroke-width':.85}),phaseGroup,
        svg('circle',{r:1.15,fill:gold,stroke:dark,'stroke-width':.42}));
      frame.append(motor);
    }
    // The gold forward cowling and camera bar identify the nose; the stern carries the battery.
    frame.append(path('M-4.6-5Q-4.6-7.3-2-7.3H2Q4.6-7.3 4.6-5L3.5 5.7Q3.2 7.2 1.9 7.2H-1.9Q-3.2 7.2-3.5 5.7Z',
      {fill:metal,stroke:dark,'stroke-width':1}),
      path('M-3.7-4.5Q-3.7-6.3-2.2-6.3H2.2Q3.7-6.3 3.7-4.5L2.8-1.6H-2.8Z',{fill:gold}),
      svg('rect',{x:-2.25,y:-9.15,width:4.5,height:2.3,rx:.85,fill:dark,stroke:light,'stroke-width':.75}),
      svg('circle',{cx:0,cy:-8,r:.65,fill:gold}),
      svg('rect',{x:-2.1,y:.05,width:4.2,height:5.7,rx:.8,fill:dark}),
      path('M-.95 1.7H.95M-.95 3.65H.95',{stroke:metal,'stroke-width':.65}));
    return craft;
  }
  const copy=(n,key)=>{n.dataset.flightCopy=key;return n;};
  const action=(name,cls='')=>make('button',cls,{'type':'button','data-flight-action':name});
  const square=()=>Array.from({length:4},()=>[{op:'forward',amount:4},{op:'right',amount:90}]).flat();
  // Only a Back/Forward visit in this document can restore the editor.
  // Do not put the programme in the URL, browser storage or history.state.
  const visits=new Map();
  const glyphs={
    undo:'M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v3',
    redo:'M15 4l6 6-6 6m6-6H10a6 6 0 0 0-6 6v3',
    previous:'M5 5v14M19 5 9 12l10 7Z',
    step:'M19 5v14M5 5l10 7-10 7Z',
    reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7'
  };
  function iconButton(key) {
    const button=action(key,'flight-lab-icon');
    const icon=svg('svg',{viewBox:'0 0 24 24',width:22,height:22,fill:'none',stroke:'currentColor',
      'stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'});
    icon.append(svg('path',{d:glyphs[key]}));
    button.append(icon,copy(make('span','flight-lab-sr'),key));
    return button;
  }
  let count=0;
  const instances=new WeakMap();
  function mount(host) {
    const engine=window.PORTFOLIO_FLIGHT_ENGINE;
    if(!host || !engine || typeof engine.compile!=='function')return ()=>{};
    if(instances.has(host))return instances.get(host);
    const controller=new AbortController(), on=(target,event,fn)=>target.addEventListener(event,fn,{signal:controller.signal});
    const id='flight-lab-'+(++count), gridID=id+'-grid';
    const language=()=>{const tag=document.documentElement.lang;return dictionaries[tag]||dictionaries[tag.split('-')[0]]||dictionaries.en;};
    const route=history.state?.portfolioRoute, saved=visits.get(route);
    const program=saved?.program||engine.createProgram([{op:'forward',amount:4},{op:'right',amount:90},{op:'forward',amount:3}]);
    let words=language(), commands=program.commands, plan, state='ready', cursor=0, phase=0, raf=0, stamp=null;
    let dead=false, departing=false, mounting=true, speed=saved?.speed||1;
    const main=host.closest('main')||document.querySelector('main'), html=document.documentElement;
    const covered=()=>document.hidden||!host.isConnected||main?.inert||html.classList.contains('portfolio-finder-open')||
      html.classList.contains('portfolio-session-checking')||document.body.classList.contains('portfolio-viewing');
    const qt=window.matchMedia('(prefers-reduced-motion: reduce)');
    host.classList.add('flight-lab');host.setAttribute('data-flight-lab','');host.setAttribute('aria-labelledby',id+'-title');
    const head=make('header','flight-lab-head');
    const title=copy(make('h2','',{id:id+'-title'}),'title');
    head.append(copy(make('p','ref-eyebrow'),'eyebrow'),title,copy(make('p','flight-lab-intro'),'intro'));
    const deck=make('div','flight-lab-deck'),stage=make('figure','flight-lab-stage',{id:id+'-stage',tabindex:'-1'}),bench=make('div','flight-lab-workbench');
    const map=svg('svg',{class:'flight-lab-map',viewBox:'0 0 320 320',role:'img','aria-labelledby':id+'-map '+id+'-legend'});
    const mapTitle=svg('title',{id:id+'-map'}), defs=svg('defs');
    const pattern=svg('pattern',{id:gridID,x:'20',y:'20',width:'14',height:'14',patternUnits:'userSpaceOnUse'});
    pattern.append(svg('path',{class:'flight-lab-grid',d:'M 14 0 H 0 V 14',fill:'none'}));defs.append(pattern);
    const backdrop=svg('rect',{class:'flight-lab-field',x:20,y:20,width:280,height:280});
    const grid=svg('rect',{x:20,y:20,width:280,height:280,fill:'url(#'+gridID+')'});
    const axis=svg('path',{class:'flight-lab-axis',d:'M20 160H300M160 20V300',fill:'none'});
    const preview=svg('polyline',{class:'flight-lab-planned',fill:'none'}),trail=svg('polyline',{class:'flight-lab-trail',fill:'none'});
    const origin=svg('circle',{class:'flight-lab-start',cx:160,cy:160,r:3});
    const destination=svg('g',{class:'flight-lab-destination','aria-hidden':'true'});
    destination.append(svg('circle',{r:6}),svg('path',{d:'M-2.6 1.4 0 -1.9 2.6 1.4',fill:'none'}));
    const footprint=svg('g',{'aria-hidden':'true'});
    footprint.append(svg('ellipse',{class:'flight-lab-shadow',rx:10.2,ry:5.8}));
    const craft=makeFlightCraft();
    map.append(mapTitle,defs,backdrop,grid,axis,preview,trail,origin);
    for(const [x,y,label] of [[160,14,'N'],[306,163,'X'],[20,314,'−10'],[286,314,'+10']]){
      const t=svg('text',{class:'flight-lab-side',x,y,'text-anchor':label==='N'?'middle':'start'});t.textContent=label;map.append(t);
    }
    map.append(destination,footprint,craft);
    const legend=copy(make('figcaption','flight-lab-legend',{id:id+'-legend'}),'legend');
    const readout=make('dl','flight-lab-readout'), fields={};
    for(const key of ['x','y','heading','progress']){
      const pair=make('div'), term=make('dt');
      fields[key]=make('dd','',{['data-flight-'+key]:''});
      term.append(copy(make('span'),key));
      if(key==='x'||key==='y'){
        const short=make('span','flight-lab-abbr',{'aria-hidden':'true'});
        short.textContent=key.toUpperCase();
        term.append(short);
      }
      pair.append(term,fields[key]);readout.append(pair);
    }

    const editorTitle=copy(make('h3','',{id:id+'-editor',tabindex:'-1'}),'editor');
    const guide=copy(make('p','flight-lab-guide',{id:id+'-guide'}),'guide');
    const rows=make('ol','flight-lab-program',{'aria-labelledby':id+'-editor'});
    const toolbar=make('div','flight-lab-history'), countLabel=make('span','flight-lab-count');
    const controls=make('div','flight-lab-controls'), transport=make('div','flight-lab-transport'), buttons={};
    const tools=(group,...names)=>{
      for(const key of names){
        buttons[key]=glyphs[key]?iconButton(key):copy(action(key),key);
        group.append(buttons[key]);
      }
    };
    const timeline=make('div','flight-lab-timeline');
    const progress=make('input','flight-lab-scrub',{type:'range',min:0,max:commands.length,step:1,value:0,'data-flight-timeline':''});
    const playback=make('select','flight-lab-speed',{'data-flight-speed':''});
    for(const multiplier of [.5,1,2]){
      const option=make('option','',{value:multiplier});
      option.textContent=multiplier+'×';
      playback.append(option);
    }
    timeline.append(progress,playback);
    const summary=make('div','flight-lab-summary');
    const endpoint=make('strong','',{'data-flight-end':''}),distance=make('strong','',{'data-flight-distance':''});
    for(const [key,n] of [['destination',endpoint],['distance',distance]]) {
      const metric=make('span');
      metric.append(copy(make('span'),key),n);
      summary.append(metric);
    }
    const status=make('p','flight-lab-status',{'data-flight-status':'',role:'status','aria-live':'polite','aria-atomic':'true'});
    tools(transport,'run','previous','step','reset');
    tools(toolbar,'undo','redo');
    toolbar.prepend(editorTitle,countLabel);
    tools(controls,'add','example','clear','view');
    tools(stage,'edit');
    buttons.view.classList.add('flight-lab-view');
    buttons.edit.classList.add('flight-lab-view');
    buttons.edit.setAttribute('aria-controls',editorTitle.id);
    buttons.view.setAttribute('aria-controls',stage.id);
    // The map, current line and controls stay together when a long programme
    // forces the editor below the fold. Both jump buttons move focus as well.
    stage.replaceChildren(map,readout,timeline,transport,status,buttons.edit,legend);
    bench.append(toolbar,guide,rows,controls,summary);
    deck.append(stage,bench);
    host.replaceChildren(head,deck);

    const isTurn=op=>op==='right'||op==='left';
    const coord=s=>[160+s.x*14,160-s.y*14];
    const points=states=>states.map(s=>coord(s).join(',')).join(' ');
    const label=(key,n)=>words[key].replace('{n}',String(n));
    const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
    let trailPrefix='', rowRefs=[], framePosition;
    function draw(position) {
      framePosition=position;
      const pose=position||plan.states[cursor], [x,y]=coord(pose);
      const location='translate('+x+' '+y+')';
      footprint.setAttribute('transform',location);
      craft.setAttribute('transform',location+' rotate('+pose.heading+')');
      trail.setAttribute('points',trailPrefix+' '+x+','+y);
    }
    function errorText(){
      const {index,code}=plan.error;
      if(code==='amount')return words.invalidAmount;
      if(code==='bounds'){
        const n=engine.availableCells(plan.states[index],commands[index].op);
        return n?label('allowance',n):words.edge;
      }
      return words[code]||words.op;
    }
    function readoutText(){
      const {x,y,heading}=plan.states[cursor];
      text(fields.x,String(x));text(fields.y,String(y));
      text(fields.heading,heading+'°');
      text(fields.progress,cursor+' / '+commands.length);
      progress.max=String(commands.length);
      progress.value=String(cursor);
      progress.setAttribute('aria-valuetext',fields.progress.textContent+' · X '+x+' · Y '+y+' · '+heading+'°');
      playback.value=String(speed);
      countLabel.textContent=commands.length+' / '+engine.limits.maxCommands;
      summary.hidden=!plan.ok;
      if(plan.ok){
        const end=plan.states.at(-1);
        text(endpoint,'('+end.x+', '+end.y+') · '+end.heading+'°');
        text(distance,String(commands.reduce((sum,c)=>isTurn(c.op)?sum:sum+Number(c.amount),0)));
      }
    }
    function stateUI() {
      host.dataset.flightState=state;
      const playing=state==='playing', atOrigin=state==='ready'||state==='invalid';
      const current=atOrigin?-1:playing||phase>0?cursor:cursor-1;
      const bad=plan.error?.index, hasError=Boolean(rowRefs[bad]);
      text(buttons.run,words[playing?'pause':state==='paused'?'resume':state==='complete'?'replay':'run']);
      buttons.run.disabled=!plan.ok;
      buttons.step.disabled=playing||!plan.ok||state==='complete';
      buttons.previous.disabled=playing||atOrigin;
      buttons.reset.disabled=atOrigin;
      buttons.add.disabled=playing||commands.length>=engine.limits.maxCommands;
      buttons.clear.disabled=playing||!commands.length;
      buttons.example.disabled=playing;
      buttons.undo.disabled=playing||!program.canUndo;
      buttons.redo.disabled=playing||!program.canRedo;
      text(buttons.edit,hasError?label('fix',bad+1):words.edit);
      buttons.edit.dataset.fix=String(hasError);
      progress.disabled=!plan.ok;
      playback.disabled=!plan.ok;
      for(const [i,row] of rowRefs.entries()){
        row.op.disabled=playing;row.value.disabled=playing;
        row.up.disabled=playing||i===0;
        row.down.disabled=playing||i===commands.length-1;
        row.remove.disabled=playing;
        if(i===current)row.node.setAttribute('aria-current','step');
        else row.node.removeAttribute('aria-current');
        const invalid=bad===i;
        const result=plan.states[i+1];
        row.pose.hidden=!result;
        text(row.pose,result?'('+result.x+', '+result.y+') · '+result.heading+'°':'');
        row.error.hidden=!invalid;
        text(row.error,invalid?errorText():'');
        if(invalid)row.value.setAttribute('aria-invalid','true');
        else row.value.removeAttribute('aria-invalid');
        row.value.setAttribute('aria-describedby',invalid?row.error.id:guide.id);
      }
      // Keep only the inner list in sync. Never move the surrounding page
      // away from the controls when playing in the single-column layout.
      if(current>=0&&rows.scrollHeight>rows.clientHeight+1){
        const row=rowRefs[current].node.getBoundingClientRect(), list=rows.getBoundingClientRect();
        if(row.top<list.top)rows.scrollTop+=row.top-list.top;
        else if(row.bottom>list.bottom)rows.scrollTop+=row.bottom-list.bottom;
      }
      let message=words[state];
      if(!plan.ok)message=(hasError?label('line',bad+1)+' · ':'')+errorText();
      else if(current>=0){
        const {op,amount}=commands[current];
        message+=' · '+label('line',current+1)+' · '+words[op]+(isTurn(op)?' '+amount+'°':' × '+amount);
      }
      text(status,message);
      readoutText();
    }
    function showRows() {
      const frag=document.createDocumentFragment();
      rowRefs=commands.map(({op,amount},i)=>{
        const row=make('li','flight-lab-row',{'data-flight-row':i});
        const line=make('span','flight-lab-line',{'aria-hidden':'true'}), name=label('line',i+1);
        line.textContent=String(i+1).padStart(2,'0');
        const sel=make('select','flight-lab-op',{'data-flight-op':'','aria-label':name+' · '+words.instruction});
        for(const type of ops){
          const opt=make('option','',{value:type});opt.textContent=words[type];sel.append(opt);
        }
        sel.value=op;
        const turn=isTurn(op), unit=turn?'degrees':'cells';
        const num=make('input','flight-lab-value',{type:'number',min:turn?'90':'1',max:turn?'270':'10',
          step:turn?'90':'1',inputmode:'numeric','data-flight-value':'','aria-label':name+' · '+words.amount+' ('+words[unit]+')'});
        num.value=amount;
        const suffix=make('span','flight-lab-unit',{'aria-hidden':'true'});suffix.textContent=words[unit];
        const group=make('span','flight-lab-row-tools');
        const error=make('span','flight-lab-error',{id:id+'-error-'+i,hidden:''});
        const pose=make('span','flight-lab-pose');
        const refs={node:row,op:sel,value:num,error,pose};
        group.append(pose);
        for(const [key,symbol] of [['up','↑'],['down','↓'],['remove','×']]){
          const b=action(key);b.textContent=symbol;b.setAttribute('aria-label',name+' · '+words[key]);
          b.title=words[key];group.append(b);refs[key]=b;
        }
        row.append(line,sel,num,suffix,group,error);frag.append(row);
        return refs;
      });
      rows.replaceChildren(frag);
    }
    function cancel(){
      if(raf)cancelAnimationFrame(raf);
      raf=0;stamp=null;
    }
    function place(position){
      trailPrefix=points(plan.states.slice(0,cursor+1));
      draw(position);stateUI();
    }
    function calculate(render=true){
      cancel();
      cursor=phase=0;
      commands=program.commands;
      plan=engine.compile(commands.map(c=>({op:c.op,amount:Number(c.amount)})));
      state=plan.ok?'ready':'invalid';
      if(render)showRows();
      preview.setAttribute('points',points(plan.states));
      destination.setAttribute('display',plan.ok?'inline':'none');
      if(plan.ok){
        const end=plan.states.at(-1);
        destination.setAttribute('transform','translate('+coord(end).join(' ')+') rotate('+end.heading+')');
      }
      place();
    }
    function updateCopy(){
      words=language();
      for(const el of host.querySelectorAll('[data-flight-copy]'))text(el,words[el.dataset.flightCopy]);
      for(const name of Object.keys(glyphs))buttons[name].title=words[name];
      progress.setAttribute('aria-label',words.progress);
      playback.setAttribute('aria-label',words.speed);
      playback.title=words.speed;
      mapTitle.textContent=words.map;
      program.finishEdit();
      showRows();stateUI();
    }
    function seek(line,paused=null){
      if(!plan.ok||!Number.isInteger(line)||line<0||line>commands.length)return;
      cancel();
      cursor=line;phase=paused?.phase??0;
      state=cursor===commands.length?'complete':cursor===0&&!paused?'ready':'paused';
      place(paused?.position);
    }
    function pause(){
      if(state!=='playing')return;
      cancel();state='paused';stateUI();
    }
    function tick(now){
      raf=0;
      if(state!=='playing'||dead)return;
      if(covered()){pause();return;}
      const cmd=commands[cursor],a=plan.states[cursor],b=plan.states[cursor+1];
      const reduced=qt.matches||document.body.classList.contains('motion-paused');
      const elapsed=stamp===null?0:Math.max(0,Math.min(now-stamp,100));
      const duration=reduced?650:isTurn(cmd.op)?360+cmd.amount*2.1:350+cmd.amount*135;
      stamp=now;phase=Math.min(1,phase+speed*elapsed/duration);
      if(phase>=1){
        cursor++;phase=0;
        if(cursor===commands.length){state='complete';stamp=null;place();return;}
        place();
      }else if(!reduced){
        const t=phase*phase*(3-2*phase);
        const delta=isTurn(cmd.op)?(cmd.op==='left'?-1:1)*cmd.amount:0;
        draw({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,heading:a.heading+delta*t});
      }
      raf=requestAnimationFrame(tick);
    }
    function run(){
      if(state==='playing'){pause();return;}
      if(!plan.ok||covered())return;
      if(state==='complete')seek(0);
      state='playing';stamp=null;stateUI();raf=requestAnimationFrame(tick);
    }
    function visit(node,block='start'){
      node.focus({preventScroll:true});
      node.scrollIntoView({block,behavior:'instant'});
      const rect=node.getBoundingClientRect();
      const head=document.querySelector('.masthead')?.getBoundingClientRect();
      const top=(head?.width>=html.clientWidth-2?Math.max(0,head.bottom):0)+10;
      if(block==='start'||rect.top<top)window.scrollBy({top:rect.top-top,behavior:'instant'});
    }
    function focusRow(i,key='op'){
      const row=rowRefs[i], field=row?.[key];
      const next=field&&!field.disabled?field:row?.op||buttons.add;
      visit(next,'nearest');
    }
    function undoRedo(key){
      if(buttons[key].disabled)return;
      const row=document.activeElement.closest('[data-flight-row]');
      program[key]();
      calculate();
      if(row)focusRow(Math.min(Number(row.dataset.flightRow),commands.length-1));
      else if(buttons[key].disabled)buttons[key==='undo'?'redo':'undo'].focus({preventScroll:true});
    }
    on(host,'click',event=>{
      const b=event.target.closest('button[data-flight-action]');
      if(!b||!host.contains(b)||b.disabled)return;
      const key=b.dataset.flightAction;
      if(key==='run'){run();return;}
      if(['reset','step','previous'].includes(key)){
        const destination=key==='reset'?0:key==='step'?cursor+1:phase>0?cursor:Math.max(0,cursor-1);
        seek(destination);
        if(b.disabled)buttons.run.focus({preventScroll:true});
        return;
      }
      if(key==='view'){visit(stage);return;}
      if(key==='edit'){
        pause();
        const bad=rowRefs[plan.error?.index];
        if(bad)visit(bad.value,'center');else visit(editorTitle);
        return;
      }
      if(state==='playing')return;
      if(key==='undo'||key==='redo'){undoRedo(key);return;}
      if(key==='add'){
        program.replace([...commands,{op:'forward',amount:1}]);calculate();
        focusRow(commands.length-1);
        return;
      }
      if(key==='example'){program.replace(square());calculate();visit(editorTitle);return;}
      if(key==='clear'){program.replace([]);calculate();focusRow(0);return;}
      const target=b.closest('[data-flight-row]');if(!target)return;
      const i=Number(target.dataset.flightRow), step=key==='up'?-1:key==='down'?1:0;
      const next=[...commands];
      if(key==='remove'){
        next.splice(i,1);program.replace(next);calculate();focusRow(Math.min(i,commands.length-1));return;
      }
      if(step&&commands[i+step]){
        [next[i],next[i+step]]=[next[i+step],next[i]];
        program.replace(next);calculate();focusRow(i+step,key);
      }
    });
    on(host,'keydown',event=>{
      if(event.isComposing||event.altKey||!(event.metaKey||event.ctrlKey)||
        event.target.matches('input,textarea,[contenteditable]'))return;
      const key=event.key.toLowerCase();
      if(key==='z'||(key==='y'&&!event.shiftKey)){
        event.preventDefault();undoRedo(key==='y'||event.shiftKey?'redo':'undo');
      }
    });
    on(rows,'change',event=>{
      if(!event.target.matches('select')||state==='playing')return;
      const i=Number(event.target.closest('li').dataset.flightRow), op=event.target.value;
      if(!ops.includes(op)||op===commands[i].op)return;
      const amount=isTurn(commands[i].op)===isTurn(op)?commands[i].amount:isTurn(op)?90:1;
      const next=[...commands];next[i]={op,amount};
      program.replace(next);calculate();focusRow(i);
    });
    on(rows,'input',event=>{
      if(mounting||!event.target.matches('input')||state==='playing')return;
      const i=Number(event.target.closest('li').dataset.flightRow);
      const next=[...commands];next[i]={op:commands[i].op,amount:event.target.value};
      program.replace(next,i);calculate(false);
    });
    on(rows,'focusout',()=>program.finishEdit());
    on(progress,'input',()=>{if(!mounting)seek(progress.valueAsNumber);});
    on(playback,'change',()=>{
      if([.5,1,2].includes(Number(playback.value)))speed=Number(playback.value);
    });
    on(document,'visibilitychange',()=>{if(document.hidden)pause();});
    on(document,'portfolio:language',updateCopy);
    on(document,'portfolio:navigation-start',()=>{departing=true;pause();});
    on(document,'portfolio:navigation-error',()=>{departing=false;});
    on(window,'pagehide',pause);
    function dispose(){
      if(dead)return;
      dead=true;cancel();controller.abort();instances.delete(host);
      if(departing&&route){
        program.finishEdit();
        visits.delete(route);
        // Time alone cannot reproduce the last frame if motion was reduced.
        const paused=state==='paused'?{phase,position:framePosition}:null;
        visits.set(route,{program,cursor,speed,paused});
        if(visits.size>6)visits.delete(visits.keys().next().value);
      }
    }
    instances.set(host,dispose);
    calculate(false);updateCopy();
    if(saved)seek(saved.cursor,saved.paused);
    // The older page router restores raw form controls by index on the same
    // task. Reconcile once, as rows may have been added, removed or reordered.
    queueMicrotask(()=>{
      mounting=false;
      if(dead)return;
      for(const [i,row] of rowRefs.entries()){
        row.op.value=commands[i].op;
        row.value.value=commands[i].amount;
      }
      readoutText();
    });
    return dispose;
  }
  window.PORTFOLIO_FLIGHT_LAB=Object.freeze({mount});
})();
