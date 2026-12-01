// i18n groundwork (v89, global research Page, 1 Dec 2026): display units. Pure, no DOM.
// Storage never changes: weights stay in pounds and lane distances in feet everywhere in the event log, the engine and backups.
// Only what is shown converts. Bowling balls are sold and drilled by the pound and lanes are 60 ft in every market, so the
// metric view shows kg/m first with the pound or foot value kept beside it (a pro shop still speaks lb).
export const SYSTEMS = [['us', 'lb \u00b7 ft'], ['metric', 'kg \u00b7 m']];
export const LB_KG = 0.45359237, FT_M = 0.3048;
export const systemOf = v => (v === 'metric' ? 'metric' : 'us');
export const lbToKg = lb => Math.round(lb * LB_KG * 10) / 10;
export const ftToM = ft => Math.round(ft * FT_M * 10) / 10;
const num = v => v != null && v !== '' && Number.isFinite(+v);
// "15 lb" or "6.8 kg (15 lb)". Unknown stays unknown: never a default weight.
export function weight(lb, sys = 'us') {
  if (!num(lb)) return null;
  const v = +lb; return systemOf(sys) === 'metric' ? `${lbToKg(v)} kg (${v} lb)` : `${v} lb`;
}
// "38 ft" or "11.6 m (38 ft)"; d = decimals for the foot value.
export function distance(ft, sys = 'us', d = 0) {
  if (!num(ft)) return null;
  const v = +(+ft).toFixed(d); return systemOf(sys) === 'metric' ? `${ftToM(+ft)} m (${v} ft)` : `${v} ft`;
}
