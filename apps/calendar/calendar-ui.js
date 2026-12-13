'use strict';
const STYLE_PARAMETER_DESCRIPTIONS = [
        { path: "typography.fontFamily", description: "セル内テキストのフォントファミリ" },
        { path: "typography.fontSize", description: "セル内テキストのサイズ (px, rem 等)" },
        { path: "typography.weekdayTextColor", description: "平日の文字色" },
        { path: "typography.weekendTextColor", description: "土日の文字色" },
        { path: "typography.holidayTextColor", description: "祝日の文字色" },
        { path: "typography.nthWeekdayTextColor['4']", description: "第4◯曜日のみ別色にする例" },
        { path: "cell.width", description: "セルの横幅 (px)" },
        { path: "cell.height", description: "セルの高さ (px)" },
        { path: "cell.paddingX", description: "セル左右の余白 (px)" },
        { path: "cell.paddingY", description: "セル上下の余白 (px)" },
        { path: "cell.backgroundColor", description: "セル背景色" },
        { path: "cell.backgroundColors.weekday", description: "平日のセル背景色 (null で共通色)" },
        { path: "cell.backgroundColors.weekend", description: "土日のセル背景色" },
        { path: "cell.backgroundColors.holiday", description: "祝日のセル背景色" },
        { path: "cell.backgroundColors.nthWeekday['4']", description: "第4◯曜日のみ背景色を変える例" },
        { path: "cell.border.width", description: "セル境界線の太さ (px)" },
        { path: "cell.border.color", description: "セル境界線の色" },
        { path: "cell.border.style", description: "セル境界線のスタイル (solid, dashed など)" },
        { path: "cell.border.radius", description: "セル角の丸み (px)" },
        { path: "labels.yearMonthFormat", description: "{year}/{month}を差し替える年月表示テンプレート" },
        { path: "labels.weekdayLabels", description: "曜日ラベル（7件の配列）" },
        { path: "labels.dayNumberLabels", description: "1〜31日の表示内容（31件の配列）" }
      ];

const $ = id => document.getElementById(id);
const yearInput = $('yearInput');
const monthInput = $('month');
const container = $('calendarContainer');
const styles = $('styleJsonInput');
const algorithms = CalendarAlgorithmManager;
let current, selected, yearData, format = 'JSON', style = CalendarViews.defaults();

for (let m=1; m<=12; m++) monthInput.add(new Option(m+'月',m));
for (const {path, description} of STYLE_PARAMETER_DESCRIPTIONS) {
  const dt = document.createElement('dt'), dd = document.createElement('dd');
  dt.textContent = path;
  dd.textContent = description;
  $('styleParameterList').append(dt,dd);
}
function today() {
  const now = new Date();
  current = {year:now.getFullYear(), month:now.getMonth()+1, day:now.getDate()};
  yearInput.value = current.year;
  monthInput.value = current.month;
  render();
}
function markDay(focus=false) {
  const {year, month, day} = current;
  const target = yearData.months[month-1].days[day-1];
  if (selected) {
    selected.removeAttribute('aria-pressed');
    selected.tabIndex = -1;
  }
  selected = container.querySelector('[data-month="'+month+'"][data-day="'+day+'"]');
  selected.setAttribute('aria-pressed', 'true');
  selected.tabIndex = 0;
  if (focus) selected.focus();
  const name = '日月火水木金土'[target.weekday]+'曜日';
  const total = algorithms.isLeapYear(year) ? 366 : 365;
  const ordinal = yearData.months.slice(0,month-1).reduce((sum,m)=>sum+m.daysInMonth, day);
  $('chosen').textContent = year+'年'+month+'月'+day+'日';
  $('weekday').textContent = name;
  $('nth').textContent = '今月の第'+target.weekdayIndexInMonth+name + (target.holidayName ? ' ・ '+target.holidayName : '');
  $('meter').firstChild.style.width = (ordinal*100/total)+'%';
  $('elapsed').textContent = (total===366 ? 'うるう年' : '平年')+'　'+total+'日中 '+ordinal+'日目';
  $('left').textContent = '年末まであと '+(total-ordinal)+' 日';
  const results = Object.values(CalendarAlgorithms).map(fn=>fn(year,month,day));
  $('agreement').textContent = new Set(results).size===1 ? '3通りの曜日計算が一致' : '計算結果に差があります';
}
function render(focus=false) {
  const year = yearInput.valueAsNumber;
  if (!yearInput.validity.valid || !Number.isInteger(year)) {
    $('error').textContent = '西暦1〜9999年の整数を入力してください。';
    return false;
  }
  $('error').textContent = '';
  const algorithm = $('algorithmSelect').value;
  if (yearData?.year!==year || yearData.calendarAlgorithm!==algorithm) {
    algorithms.setCalendarAlgorithm(algorithm);
    yearData = CalendarCore.buildYearData(year);
  }
  const kind = $('viewSelect').value;
  const single = kind==='month';
  const month = single ? Number(monthInput.value) : current.month;
  current = {year, month, day: Math.min(current.day, yearData.months[month-1].daysInMonth)};
  monthInput.hidden = !single;
  $('week').hidden = !(single || kind==='grid');
  $('prev').disabled = year===1 && (!single || month===1);
  $('next').disabled = year===9999 && (!single || month===12);
  $('prev').setAttribute('aria-label',single?'前の月':'前年');
  $('next').setAttribute('aria-label',single?'次の月':'翌年');
  $('layout').className = kind;
  const data = single ? {...yearData, months:[yearData.months[month-1]]} : yearData;
  const options = {...style, firstDay:Number($('firstDay').value)};
  const renderer = {month:'renderGrid', grid:'renderGrid', row:'renderRow', column:'renderColumn'}[kind];
  CalendarViews[renderer](container,data,options);
  const now = new Date();
  if (year===now.getFullYear()) {
    container.querySelector('[data-month="'+(now.getMonth()+1)+'"][data-day="'+now.getDate()+'"]')?.setAttribute('aria-current','date');
  }
  markDay(focus);
  return true;
}
function navigate(delta) {
  if (!yearInput.validity.valid) return yearInput.reportValidity();
  let year = yearInput.valueAsNumber, month = current.month;
  if ($('viewSelect').value==='month') {
    month+=delta;
    if (month===0) { month=12; year--; }
    if (month===13) { month=1; year++; }
  } else year+=delta;
  if (year<1 || year>9999) return;
  yearInput.value=year;
  monthInput.value=month;
  render();
}
container.onclick = event => {
  const el = event.target.closest('.calendar-view-day');
  if (!el) return;
  current.month = Number(el.dataset.month);
  current.day = Number(el.dataset.day);
  monthInput.value=current.month;
  markDay(true);
};
container.onkeydown = event => {
  if (!event.target.matches('.calendar-view-day')) return;
  if (['Enter',' '].includes(event.key)) {
    event.preventDefault();
    event.target.click();
    return;
  }
  const shift = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
  if (!shift) return;
  event.preventDefault();
  const date = new Date(0);
  date.setUTCFullYear(current.year,current.month-1,current.day+shift);
  if (date.getUTCFullYear()<1 || date.getUTCFullYear()>9999) return;
  yearInput.value=date.getUTCFullYear();
  monthInput.value=current.month=date.getUTCMonth()+1;
  current.day=date.getUTCDate();
  if (+yearInput.value!==yearData.year || ($('viewSelect').value==='month' &&
      !container.querySelector('.calendar-month-grid[data-month="'+current.month+'"]'))) render(true);
  else markDay(true);
};
$('prev').onclick = ()=>navigate(-1);
$('next').onclick = ()=>navigate(1);
$('today').onclick = ()=>{ $('viewSelect').value='month'; today(); };
$('controls').onsubmit = event=>{ event.preventDefault(); render(); };
yearInput.onchange = () => { if (yearInput.valueAsNumber !== yearData.year || $('error').textContent) render(); };
for (const id of ['month','firstDay','viewSelect','algorithmSelect']) $(id).onchange=()=>render();
$('print').onclick = ()=>{ if (render()) window.print(); };

function setStyle(next) {
  style=next;
  const {firstDay, ...display}=style;
  styles.value=JSON.stringify(display,null,2);
  $('styleMessage').textContent=render() ? '適用しました。' : '';
}
$('applyStyleButton').onclick=()=>{
  try {
    const source=JSON.parse(styles.value);
    if (!source || typeof source!=='object' || Array.isArray(source)) throw Error('JSONオブジェクトを入力してください。');
    const next=CalendarViews.mergeOptions(source);
    for (const field of ['width','height','paddingX','paddingY']) {
      const min=field.startsWith('padding')?0:1;
      if (!Number.isFinite(next.cell[field]) || next.cell[field]<min || next.cell[field]>1000) {
        throw Error(field+' は'+min+'〜1000の数値で指定してください。');
      }
    }
    setStyle(next);
  } catch (e) { $('styleMessage').textContent='設定を変更できません。'+e.message; }
};
$('resetStyle').onclick=()=>setStyle(CalendarViews.defaults());
function preview(name) {
  format=name;
  const total=yearData.months.reduce((sum,m)=>sum+m.daysInMonth,0);
  $('exportTitle').textContent=yearData.year+'年の全'+total+'日分　'+$('algorithmSelect').selectedOptions[0].text;
  $('exportOutput').value=DataExport['to'+format](yearData);
  $('exportOutput').scrollTop=0;
  $('copied').textContent='';
  document.querySelectorAll('[data-format]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.format===format));
}
$('export').onclick=()=>{
  if (!render()) { yearInput.focus(); return; }
  preview(format);
  $('output').showModal();
};
for (const b of document.querySelectorAll('[data-format]')) b.onclick=()=>preview(b.dataset.format);
$('close').onclick=()=>$('output').close();
$('copy').onclick=async()=>{
  try {
    await navigator.clipboard.writeText($('exportOutput').value);
    $('copied').textContent='コピーしました。';
  } catch {
    $('exportOutput').select();
    $('copied').textContent='選択したテキストをコピーしてください。';
  }
};
$('download').onclick=()=>{
  const mime={CSV:'text/csv',JSON:'application/json',YAML:'application/yaml'}[format];
  const content=DataExport['to'+format](yearData);
  const blob=new Blob([format==='CSV'?'\ufeff':'',content], {type:mime+';charset=utf-8'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download='calendar-'+yearData.year+'.'+format.toLowerCase();
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
today();
setStyle(style);
$('styleMessage').textContent='';
