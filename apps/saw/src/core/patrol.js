// A shift starts in the evening. Keep post-midnight times on the same timeline.
export function shiftMinute(time) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('時刻が不正です');
  const [hours, minutes] = time.split(':').map(Number);
  return ((hours + 6) % 24) * 60 + minutes;
}

export function clockTime(minute) {
  const t = (minute + 18*60) % 1440;
  const pad = n => String(n).padStart(2,'0');
  return pad(Math.floor(t/60))+':'+pad(t%60);
}

export function patrolOrder(cards) {
  const minutes = new Map();
  for (const card of cards) if (card.time) minutes.set(card.id,shiftMinute(card.time));
  const timed = cards.map(card=>{
    const minute = card.time ? minutes.get(card.id) : minutes.get(card.relative)+card.offset;
    if (!Number.isInteger(minute) || minute<0 || minute>=1440) throw Error('基準時刻を確認してください');
    return {...card,minute};
  });
  if (minutes.size===0 || new Set(timed.map(t=>t.minute)).size!==cards.length ||
      new Set(cards.map(t=>t.id)).size!==cards.length) throw Error('巡回票の重複があります');
  return timed.sort((a,b)=>a.minute-b.minute);
}

export function timeLabel(cards, card) {
  if (card.time) return card.time;
  const ref = cards.find(t=>t.id===card.relative);
  return ref.place+'の'+Math.abs(card.offset)+'分'+(card.offset<0?'前':'後');
}
