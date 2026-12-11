import { useState } from 'react';
import { APPROVAL, AVAILABILITY, CATEGORIES, type Property } from '../../../../packages/shared/types';
import { api, inr, useData } from '../api';
import { Badge, Card, Empty, Page, Select, Status, formValues, useAction, useCan } from '../components/ui';

const Art = ({ label }: { label: string }) => (
  <div className="relative h-28 overflow-hidden rounded-xl bg-gradient-to-br from-smoke via-coal to-cherry/25">
    <svg viewBox="0 0 200 80" className="absolute inset-0 h-full w-full opacity-40" aria-hidden="true"><path d="M0 70h200M30 70V40l25-16 25 16v30M105 70V22h45v48M118 34h8M135 34h8M118 48h8M135 48h8" stroke="#a4a4ae" fill="none" /></svg>
    <span className="absolute left-2 top-2"><Badge tone="red">DEMO DATA</Badge></span><span className="absolute bottom-2 right-2 text-[10px] text-mist">Placeholder: {label}</span>
  </div>
);
export function Properties({ initialQuery }: { initialQuery: string }) {
  const blank = { q: initialQuery, locality: '', category: '', availability: '', minPrice: '', maxPrice: '', minSize: '', maxSize: '' };
  const [f, setF] = useState(blank); const [open, setOpen] = useState(''); const [adding, setAdding] = useState(false);
  const set = (k: string) => (v: string) => setF(p => ({ ...p, [k]: v }));
  const all = useData<Property[]>('/properties');
  const { data, error, reload } = useData<Property[]>('/properties?' + new URLSearchParams(f));
  const can = useCan(), act = useAction();
  const localities = [...new Set((all.data ?? []).map(p => p.locality))].sort();
  const refresh = () => { reload(); all.reload(); };
  const update = (id: string, body: unknown) => act.run(async () => { await api(`/properties/${id}`, 'PATCH', body); refresh(); });
  const create = (e: React.FormEvent) => { const v = formValues(e); act.run(async () => { await api('/properties', 'POST', { ...v, size: Number(v.size), price: Number(v.price), amenities: (v.amenities ?? '').split(',').map(s => s.trim()).filter(Boolean) }); setAdding(false); refresh(); }); };
  const input = (k: keyof typeof blank, label: string) => <input className="field" type="number" min="0" aria-label={label} placeholder={label} value={f[k]} onChange={(e: any) => set(k)(e.target.value)} />;
  return (
    <Page title="Property Inventory" sub="All listings are fictional DEMO DATA and are not available for sale." action={can('properties:write') && <button className="btn btn-primary" onClick={() => setAdding(!adding)}>{adding ? 'Close form' : 'Add demo property'}</button>}>
      {adding && <Card title="New demo property (starts as Pending Review)"><form onSubmit={create} className="grid gap-3 md:grid-cols-3">
        {[['title','Title'],['locality','Locality'],['size','Size (sq. ft.)'],['price','Price (₹)'],['sellerName','Demo seller name'],['sellerContact','Demo seller contact'],['amenities','Amenities, comma separated'],['description','Description']].map(([n, p]) => <input key={n} name={n} className="field" aria-label={p} placeholder={p} required={n !== 'amenities'} type={n === 'size' || n === 'price' ? 'number' : 'text'} />)}
        <select name="category" aria-label="Category" className="field">{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select><button className="btn btn-primary" disabled={act.busy}>Save property</button></form></Card>}
      <Card><div className="grid gap-2 md:grid-cols-4">
        <input className="field" placeholder="Search title, ID, locality…" aria-label="Search properties" value={f.q} onChange={(e: any) => set('q')(e.target.value)} />
        <Select label="Locality filter" all="All locations" value={f.locality} onChange={set('locality')} options={localities} />
        <Select label="Category filter" all="All categories" value={f.category} onChange={set('category')} options={CATEGORIES} />
        <Select label="Availability filter" all="Any availability" value={f.availability} onChange={set('availability')} options={AVAILABILITY} />
        {input('minPrice', 'Min price (₹)')}{input('maxPrice', 'Max price (₹)')}{input('minSize', 'Min size (sq. ft.)')}{input('maxSize', 'Max size (sq. ft.)')}
      </div><div className="mt-3 flex items-center justify-between"><p className="text-xs text-mist" data-testid="property-count">{data?.length ?? 0} listing(s)</p><button className="btn" onClick={() => setF({ ...blank, q: '' })}>Clear filters</button></div></Card>
      {act.error}<Status error={error} loading={!data && !error} />
      {data && !data.length && <Empty>No properties match these filters.</Empty>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data?.map(p => (
        <Card key={p.id}>
          <Art label={p.images[0] ?? 'Image'} />
          <h3 className="mt-3 text-sm font-semibold">{p.title}</h3><p className="text-xs text-mist">{p.id} · {p.category} · {p.locality}, {p.location}</p>
          <p className="mt-2 flex items-baseline justify-between"><span className="text-xl font-semibold">{inr(p.price)}</span><span className="text-xs text-mist">{p.size} sq. ft.</span></p>
          <div className="mt-2 flex gap-2"><Badge tone={p.availability === 'Available' ? 'green' : 'grey'}>{p.availability}</Badge><Badge tone={p.approval === 'Approved' ? 'grey' : 'amber'}>{p.approval}</Badge></div>
          <button className="btn mt-3 w-full" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? '' : p.id)}>{open === p.id ? 'Hide details' : 'View details'}</button>
          {open === p.id && <div className="rise mt-3 space-y-2 text-xs text-mist"><p>{p.description}</p><p>Amenities: {p.amenities.join(', ') || 'None listed'}</p><p>Images: {p.images.join(', ')} (placeholders)</p>
            <p>{p.seller ? `Seller: ${p.seller.name} · ${p.seller.contact}` : 'Seller details are restricted to managers.'}</p>
            {can('properties:write') && <div className="grid grid-cols-2 gap-2"><Select label={`Availability for ${p.id}`} value={p.availability} onChange={v => update(p.id, { availability: v })} options={AVAILABILITY} /><Select label={`Approval for ${p.id}`} value={p.approval} onChange={v => update(p.id, { approval: v })} options={APPROVAL} /></div>}</div>}
        </Card>))}</div>
    </Page>
  );
}
