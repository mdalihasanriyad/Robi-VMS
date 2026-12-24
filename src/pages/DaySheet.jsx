import { useEffect, useState } from 'react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { WRITERS, keyOf } from '../../backend/utils/masterData.js';
import { onLeave } from '../../backend/utils/slots.js';

const SLOTS = Array.from({ length: 49 }, (_, i) => i);
const time = (i) => { const m = 420 + i * 30, h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${m % 60 ? '30' : '00'} ${h < 12 ? 'AM' : 'PM'}`; };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
const box = 'border rounded px-2 py-1 bg-white';
const columns = {
  dhaka: [['department', 'Department'], ['vehicle', 'Vehicle No'], ['type', 'Type'], ['driver', 'Driver Name'], ['contact', 'Driver Contact']],
  region: [['regionOffice', 'Region Office'], ['reportingOffice', 'Reporting Office'], ['vehicle', 'Vehicle No'], ['type', 'Type'], ['driver', 'Driver Name'], ['contact', 'Driver Number']],
};
const common = [['status', 'Tour / Leave'], ['employee', 'Booked For'], ['ticket', 'Ticket ID']];
const freeRanges = (busy) => {
  const out = [];
  for (let i = 0; i < 49; i++) if (!busy.has(i)) { const start = i; while (i < 48 && !busy.has(i + 1)) i++; out.push(`${time(start)} - ${time(i + 1)}`); }
  return out.join(', ') || 'No free time';
};

export default function DaySheet({ area }) {
  const { role } = useAuth().user;
  const canArchive = WRITERS.includes(role);
  const canEdit = canArchive || role === 'BOOKING_OPERATOR';
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null);
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const fail = (e) => setMessage(e.response?.data?.message || 'Something went wrong. Try again.');
  const load = () => date && api.get('/distribution', { params: { date } }).then((r) => setRows(r.data.filter((x) => (x.data.area === 'region') === (area === 'region')))).catch(fail);
  useEffect(() => { setRows([]); setEdit(null); setMessage(''); load(); }, [date]);

  const cols = [...columns[area], ...common];
  const vehicleKey = (r) => keyOf(r.data.vehicle) || r._id;
  const groups = new Map();
  for (const r of rows) groups.set(vehicleKey(r), [...(groups.get(vehicleKey(r)) ?? []), r]);
  const busySlots = (list) => new Set(list.some((r) => onLeave(r.data.status)) ? SLOTS : list.filter((r) => r.data.bookingStatus !== 'Cancelled').flatMap((r) => r.data.slots ?? []));
  const wanted = from !== '' && to !== '' ? SLOTS.filter((i) => i >= +from && i < +to) : [];
  const visible = [...groups.values()].filter((list) => list.some((r) => Object.values(r.data).join(' ').toLowerCase().includes(query.toLowerCase())) && !wanted.some((i) => busySlots(list).has(i)));

  const open = (data, id, version) => { setMessage(''); setEdit({ id, version, data: { ...data, slots: data.slots ?? [], bookingStatus: 'Pending' } }); };
  // Book: fill an empty row, otherwise add another booking for the same vehicle
  function book(r, slot) {
    const empty = !r.data.employee && !r.data.slots?.length;
    const data = empty ? r.data : { ...r.data, employee: '', ticket: '', remarks: '', status: '', slots: [] };
    open({ ...data, slots: slot === undefined ? data.slots : [slot] }, empty ? r._id : null, r.version);
  }
  const set = (f, v) => setEdit((e) => ({ ...e, data: { ...e.data, [f]: v } }));
  async function send(request) {
    setBusy(true); setMessage('');
    try { await request(); setEdit(null); await load(); } catch (e) { fail(e); }
    setBusy(false);
  }
  function save() {
    const data = { ...edit.data, area, bookingStatus: edit.data.slots.length ? 'Confirmed' : 'Pending' };
    const body = { date, data, version: edit.version, reason: `Edited in ${area} sheet` };
    send(() => (edit.id ? api.patch(`/distribution/${edit.id}`, body) : api.post('/distribution', body)));
  }
  const remove = (r) => { if (confirm('Remove this row?')) send(() => api.delete(`/distribution/${r._id}`, { data: { version: r.version, reason: `Removed in ${area} sheet` } })); };
  const clearDay = () => { if (confirm(`Delete ALL ${area} rows for ${date}? You can then import the file again.`)) send(() => api.delete('/distribution', { params: { date, area } })); };
  const shift = (n) => setDate(new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10));
  const lists = [...groups.values()];
  const stats = [['Vehicles', lists.length], ['Fully free', lists.filter((l) => !busySlots(l).size).length], ['With booking', lists.filter((l) => busySlots(l).size && !l.some((r) => onLeave(r.data.status))).length], ['Leave / Absence', lists.filter((l) => l.some((r) => onLeave(r.data.status))).length]];
  const editOthers = edit ? busySlots((groups.get(keyOf(edit.data.vehicle)) ?? []).filter((r) => r._id !== edit.id)) : new Set();
  const range = (start, end) => set('slots', SLOTS.filter((i) => i >= start && i < Math.max(end, start + 1)));
  const slotSelect = (label, value, change, offset) => <label className="flex-1">{label}<select value={value} onChange={(e) => change(+e.target.value)} className={`${box} w-full`}><option value="" disabled>Select</option>{SLOTS.map((i) => <option key={i} value={i + offset}>{time(i + offset)}</option>)}</select></label>;
  const timeSelect = (label, value, change) => <select aria-label={label} value={value} onChange={(e) => change(e.target.value)} className={box}><option value="">{label}</option>{Array.from({ length: 50 }, (_, i) => <option key={i} value={i}>{time(i)}{i >= 34 ? ' (next day)' : ''}</option>)}</select>;

  return (
    <div className="space-y-4 text-sm min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{area === 'region' ? 'Region' : 'Dhaka'} Distribution</h1>
        <div className="flex gap-1">
          <button onClick={() => shift(-1)} className={box}>‹ Previous</button>
          <input type="date" aria-label="Date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className={box} />
          <button onClick={() => shift(1)} className={box}>Next ›</button>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{stats.map(([k, n]) => <div key={k} className="bg-white rounded-xl shadow-sm border-l-4 border-brand p-3"><p className="text-slate-500">{k}</p><p className="text-2xl font-bold">{n}</p></div>)}</div>
      <div className="flex flex-wrap gap-2 items-center bg-white rounded-xl shadow-sm p-3">
        <input placeholder="Search vehicle, driver, department…" value={query} onChange={(e) => setQuery(e.target.value)} className={`${box} w-72`} />
        {timeSelect('Free from', from, setFrom)}{timeSelect('Free until', to, setTo)}
        {[['bg-emerald-100', 'Free'], ['bg-blue-600', 'Booked'], ['bg-slate-300', 'Busy']].map(([c, n]) => <span key={n} className="flex items-center gap-1"><i className={`size-3 rounded ${c}`} />{n}</span>)}
        {canArchive && rows.length > 0 && <button onClick={clearDay} disabled={busy} className="ml-auto underline text-brand">Delete this day's data</button>}
      </div>
      {message && !edit && <p role="alert" className="bg-white border-l-4 border-brand p-3">{message}</p>}
      <div className="overflow-auto max-h-[65vh] bg-white rounded-xl shadow-sm border">
        <table className="text-xs text-left border-separate border-spacing-0">
          <thead className="sticky top-0 bg-navy text-white z-20"><tr>
            {cols.map(([f, label]) => <th key={f} className={`p-3 whitespace-nowrap ${f === 'vehicle' ? 'sticky left-0 bg-navy' : ''}`}>{label}</th>)}
            <th className="p-3">Action</th>{SLOTS.map((i) => <th key={i} className="p-1 min-w-16 text-center">{time(i)}</th>)}
          </tr></thead>
          <tbody>{visible.map((list) => list.map((r) => {
            const others = busySlots(list.filter((x) => x._id !== r._id));
            return <tr key={r._id} className="hover:bg-slate-50">
              {cols.map(([f]) => <td key={f} className={`border-b p-2 whitespace-nowrap ${f === 'vehicle' ? 'sticky left-0 bg-white z-10 font-bold' : ''}`}>{r.data[f]}
                {f === 'vehicle' && <span className="block max-w-48 whitespace-normal font-normal text-emerald-700">Free: {freeRanges(busySlots(list))}</span>}</td>)}
              <td className="border-b p-2 whitespace-nowrap space-x-2">{canEdit && <>
                <button onClick={() => book(r)} className="rounded-lg px-3 py-1 bg-brand text-white">Book</button>
                <button onClick={() => open(r.data, r._id, r.version)} className="rounded-lg px-3 py-1 border">Edit</button>
                {canArchive && <button onClick={() => remove(r)} className="underline text-brand">Remove</button>}</>}</td>
              {SLOTS.map((i) => {
                const mine = r.data.slots?.includes(i) && r.data.bookingStatus !== 'Cancelled';
                const taken = others.has(i);
                return <td key={i} className="border-b p-0.5">
                  <button aria-label={`${time(i)} ${mine ? 'booked' : taken ? 'busy' : 'free'}`} title={mine ? r.data.employee : time(i)} disabled={!canEdit || (taken && !mine)} onClick={() => (mine ? open(r.data, r._id, r.version) : book(r, i))} className={`w-full h-9 rounded-md ${mine ? 'bg-blue-600' : taken ? 'bg-slate-300' : 'bg-emerald-100 hover:bg-emerald-300'}`} />
                </td>;
              })}
            </tr>;
          }))}</tbody>
        </table>
        {!visible.length && <p className="p-6 text-center">No vehicles for this date. Import your {area === 'region' ? 'Region' : 'Dhaka'} file or change the date.</p>}
      </div>
      {edit && <div role="dialog" aria-modal="true" className="fixed inset-0 z-30 bg-black/40 flex justify-end">
        <div className="bg-white w-full max-w-lg h-full overflow-y-auto p-5 space-y-3 shadow-2xl">
          <h2 className="text-lg font-bold">{edit.id ? 'Edit / Book' : 'New booking'}: {edit.data.vehicle} ({date})</h2>
          <div className="grid grid-cols-2 gap-3">{cols.map(([f, label]) => <label key={f}>{label}<input value={edit.data[f] ?? ''} onChange={(e) => set(f, e.target.value)} className={`${box} w-full`} /></label>)}</div>
          <div className="flex gap-3">
            {slotSelect('From', edit.data.slots[0] ?? '', (v) => range(v, (edit.data.slots.at(-1) ?? v) + 1), 0)}
            {slotSelect('To', edit.data.slots.length ? edit.data.slots.at(-1) + 1 : '', (v) => range(edit.data.slots[0] ?? v - 1, v), 1)}
          </div>
          <div className="grid grid-cols-4 gap-1">{SLOTS.map((i) => { const on = edit.data.slots.includes(i); return <button key={i} aria-pressed={on} disabled={editOthers.has(i) && !on} onClick={() => set('slots', on ? edit.data.slots.filter((x) => x !== i) : [...edit.data.slots, i].sort((a, b) => a - b))} className={`rounded-md py-1 text-xs ${on ? 'bg-blue-600 text-white' : editOthers.has(i) ? 'bg-slate-300' : 'bg-emerald-100'}`}>{time(i)}</button>; })}</div>
          {message && <p role="alert" className="text-brand">{message}</p>}
          <div className="sticky bottom-0 bg-white py-2 flex gap-2"><button onClick={save} disabled={busy} className="flex-1 rounded-lg py-2 bg-brand text-white">Save</button><button onClick={() => setEdit(null)} className={box}>Cancel</button></div>
        </div>
      </div>}
    </div>
  );
}
