/* Local-only data adapter. No Supabase, Cloudinary, or remote calls are used. */
type Row = Record<string, any>;
const image = '/assets/images/car-transparent.png';
const now = new Date().toISOString();
const seed: Record<string, Row[]> = {
  user_profiles: [
    { id: 'admin-001', email: 'admin@rentaldemo.local', full_name: 'Alex Morgan', role: 'super_admin', phone: '+977 9800000000', verification_status: 'verified', created_at: '2026-01-10T08:00:00.000Z' },
    { id: 'cust-001', email: 'sarah.lee@example.com', full_name: 'Sarah Lee', role: 'customer', phone: '+977 9812345678', verification_status: 'verified', created_at: '2026-02-04T08:00:00.000Z' },
    { id: 'cust-002', email: 'michael.chen@example.com', full_name: 'Michael Chen', role: 'customer', phone: '+977 9823456789', verification_status: 'pending', created_at: '2026-02-18T08:00:00.000Z' },
    { id: 'cust-003', email: 'anita.sharma@example.com', full_name: 'Anita Sharma', role: 'customer', phone: '+977 9834567890', verification_status: 'verified', created_at: '2026-03-01T08:00:00.000Z' },
  ],
  vehicles: [
    { id: 'veh-001', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla 2024', category: 'Sedan', vehicle_number: 'BA 2 PA 4521', price_per_day: 4500, status: 'available', mileage: 18200, fuel_type: 'Petrol', transmission: 'Automatic', primary_image_url: image, created_at: '2026-01-02T08:00:00.000Z' },
    { id: 'veh-002', name: 'Hyundai Creta', brand: 'Hyundai', model: 'Creta SX', category: 'SUV', vehicle_number: 'BA 3 CHA 8821', price_per_day: 6500, status: 'rented', mileage: 24700, fuel_type: 'Petrol', transmission: 'Automatic', primary_image_url: image, created_at: '2026-01-12T08:00:00.000Z' },
    { id: 'veh-003', name: 'Kia Seltos', brand: 'Kia', model: 'Seltos HTX', category: 'SUV', vehicle_number: 'BA 5 CHA 1930', price_per_day: 6200, status: 'available', mileage: 11400, fuel_type: 'Petrol', transmission: 'Manual', primary_image_url: image, created_at: '2026-02-08T08:00:00.000Z' },
    { id: 'veh-004', name: 'Suzuki Swift', brand: 'Suzuki', model: 'Swift GLX', category: 'Hatchback', vehicle_number: 'BA 1 JA 7702', price_per_day: 3200, status: 'maintenance', mileage: 33100, fuel_type: 'Petrol', transmission: 'Manual', primary_image_url: image, created_at: '2026-02-20T08:00:00.000Z' },
  ],
  drivers: [
    { id: 'drv-001', driver_id: 'DRV-104', full_name: 'Ramesh Adhikari', phone: '+977 9841000001', availability: 'Available', license_number: 'NP-DR-44210', created_at: '2026-01-05T08:00:00.000Z' },
    { id: 'drv-002', driver_id: 'DRV-107', full_name: 'Nabin Gurung', phone: '+977 9841000002', availability: 'On Trip', license_number: 'NP-DR-44211', created_at: '2026-01-20T08:00:00.000Z' },
    { id: 'drv-003', driver_id: 'DRV-111', full_name: 'Maya Thapa', phone: '+977 9841000003', availability: 'Available', license_number: 'NP-DR-44212', created_at: '2026-02-14T08:00:00.000Z' },
  ],
  bookings: [
    { id: 'book-001', booking_code: 'BK-26031', customer_name: 'Sarah Lee', customer_email: 'sarah.lee@example.com', customer_phone: '+977 9812345678', user_id: 'cust-001', vehicle_id: 'veh-002', start_date: '2026-12-01', end_date: '2026-12-05', pickup_date: '2026-12-01', return_date: '2026-12-05', status: 'active', payment_status: 'paid', total_amount: 26000, paid_amount: 26000, remaining_amount: 0, created_at: '2026-11-28T08:00:00.000Z', vehicles: { name: 'Hyundai Creta', vehicle_number: 'BA 3 CHA 8821' } },
    { id: 'book-002', booking_code: 'BK-26030', customer_name: 'Michael Chen', customer_email: 'michael.chen@example.com', customer_phone: '+977 9823456789', user_id: 'cust-002', vehicle_id: 'veh-001', start_date: '2026-12-08', end_date: '2026-12-11', pickup_date: '2026-12-08', return_date: '2026-12-11', status: 'confirmed', payment_status: 'partial', total_amount: 13500, paid_amount: 5000, remaining_amount: 8500, created_at: '2026-11-25T08:00:00.000Z', vehicles: { name: 'Toyota Corolla', vehicle_number: 'BA 2 PA 4521' } },
    { id: 'book-003', booking_code: 'BK-26029', customer_name: 'Anita Sharma', customer_email: 'anita.sharma@example.com', user_id: 'cust-003', vehicle_id: 'veh-003', start_date: '2026-11-21', end_date: '2026-11-24', pickup_date: '2026-11-21', return_date: '2026-11-24', status: 'completed', payment_status: 'paid', total_amount: 18600, paid_amount: 18600, remaining_amount: 0, created_at: '2026-11-18T08:00:00.000Z', vehicles: { name: 'Kia Seltos', vehicle_number: 'BA 5 CHA 1930' } },
  ],
  invoices: [{ id: 'inv-001', invoice_number: 'INV-26031', customer_name: 'Sarah Lee', customer_id: 'cust-001', grand_total: 26000, amount_paid: 26000, outstanding_balance: 0, status: 'paid', invoice_date: '2026-12-01', created_at: '2026-12-01T08:00:00.000Z' }, { id: 'inv-002', invoice_number: 'INV-26030', customer_name: 'Michael Chen', customer_id: 'cust-002', grand_total: 13500, amount_paid: 5000, outstanding_balance: 8500, status: 'partially_paid', invoice_date: '2026-11-25', created_at: '2026-11-25T08:00:00.000Z' }],
  billing_payments: [{ id: 'pay-001', amount: 26000, payment_method: 'cash', verification_status: 'verified', customer_name: 'Sarah Lee', payment_date: '2026-12-01', created_at: '2026-12-01T08:00:00.000Z' }, { id: 'pay-002', amount: 5000, payment_method: 'online_qr', verification_status: 'pending', customer_name: 'Michael Chen', payment_date: '2026-11-25', created_at: '2026-11-25T08:00:00.000Z' }],
  payments: [{ id: 'pay-old-001', amount: 18600, payment_method: 'cash', status: 'completed', user_id: 'cust-003', created_at: '2026-11-24T08:00:00.000Z' }],
  expenses: [{ id: 'exp-001', expense_id: 'EXP-001', category: 'Maintenance', description: 'Oil and filter service', amount: 8500, expense_date: '2026-11-28', vehicle_id: 'veh-004', status: 'approved', created_at: '2026-11-28T08:00:00.000Z', vehicles: { name: 'Suzuki Swift', vehicle_number: 'BA 1 JA 7702' } }, { id: 'exp-002', expense_id: 'EXP-002', category: 'Operations', description: 'Office supplies', amount: 3200, expense_date: '2026-11-21', status: 'approved', created_at: '2026-11-21T08:00:00.000Z' }],
  maintenance_records: [{ id: 'maint-001', title: 'Brake pad replacement', description: 'Front brake pads due for replacement', status: 'in_progress', priority: 'high', vehicle_id: 'veh-004', scheduled_date: '2026-12-04', cost: 12000, created_at: '2026-12-01T08:00:00.000Z', vehicles: { name: 'Suzuki Swift', vehicle_number: 'BA 1 JA 7702' } }],
  discount_codes: [{ id: 'promo-001', code: 'WELCOME10', discount_type: 'percentage', discount_value: 10, is_active: true, usage_limit: 100, created_at: '2026-01-15T08:00:00.000Z' }, { id: 'promo-002', code: 'WEEKEND500', discount_type: 'fixed', discount_value: 500, is_active: true, usage_limit: 50, created_at: '2026-02-01T08:00:00.000Z' }],
  contact_messages: [{ id: 'msg-001', name: 'Priya Karki', email: 'priya@example.com', subject: 'Weekend booking enquiry', message: 'Could you confirm SUV availability?', status: 'new', created_at: '2026-12-02T08:00:00.000Z' }],
  customer_reviews: [{ id: 'rev-001', customer_name: 'Anita Sharma', rating: 5, review: 'Smooth pickup and a spotless vehicle.', status: 'published', created_at: '2026-11-25T08:00:00.000Z' }, { id: 'rev-002', customer_name: 'Rohan Joshi', rating: 4, review: 'Great service and quick support.', status: 'pending', created_at: '2026-12-01T08:00:00.000Z' }],
  notifications: [{ id: 'notif-001', title: 'Payment awaiting verification', message: 'Michael Chen submitted an online payment.', type: 'payment', is_admin: true, read: false, created_at: '2026-12-02T09:00:00.000Z' }],
  vendors: [{ id: 'vendor-001', name: 'Kathmandu Auto Care', email: 'service@example.com', phone: '+977 9850000000', status: 'active', created_at: '2026-01-03T08:00:00.000Z' }],
  vendor_enquiries: [], vehicle_images: [], vehicle_documents: [], vehicle_inspections: [], inspection_items: [], damage_claims: [], damage_claim_items: [], vehicle_parts: [], audit_logs: [], invoice_items: [], vendor_settlements: [], app_settings: [], company_settings: [], billing_settings: [],
};
const storageKey = 'rental-demo-static-store-v1';
let store: Record<string, Row[]> = seed;
function hydrate() { if (typeof window === 'undefined') return; try { const saved = window.localStorage.getItem(storageKey); if (saved) store = { ...seed, ...JSON.parse(saved) }; } catch {} }
function persist() { if (typeof window !== 'undefined') window.localStorage.setItem(storageKey, JSON.stringify(store)); }
function clone<T>(value: T): T { return JSON.parse(JSON.stringify(value)); }
function project(row: Row, fields: string) { if (!fields || fields === '*') return clone(row); const out: Row = {}; fields.split(',').forEach((field) => { const key = field.trim(); if (key && !key.includes('(') && !key.includes(':') && key in row) out[key] = row[key]; }); if (fields.includes('vehicles(') && row.vehicles) out.vehicles = clone(row.vehicles); return out; }

class Query {
  table: string; filters: ((row: Row) => boolean)[] = []; sort?: { key: string; asc: boolean }; take?: number; start?: number; end?: number; fields = '*'; head = false; operation = 'select'; payload: any;
  constructor(table: string) { this.table = table; }
  select(fields = '*', options: any = {}) { this.fields = fields; this.head = !!options.head; return this; }
  eq(key: string, value: any) { this.filters.push((r) => String(r[key]) === String(value)); return this; }
  neq(key: string, value: any) { this.filters.push((r) => String(r[key]) !== String(value)); return this; }
  not(key: string, operator: string, value: any) {
    if (operator === 'in') {
      const values = String(value).replace(/[()]/g, '').split(',').map((item) => item.trim());
      this.filters.push((r) => !values.includes(String(r[key])));
    } else if (operator === 'is') {
      this.filters.push((r) => (value === null ? r[key] !== null : Boolean(r[key]) !== Boolean(value)));
    } else if (operator === 'eq') {
      this.filters.push((r) => String(r[key]) !== String(value));
    }
    return this;
  }
  ilike(key: string, value: string) { const term = value.replace(/%/g, '').toLowerCase(); this.filters.push((r) => String(r[key] ?? '').toLowerCase().includes(term)); return this; }
  or(expression: string) { const parts = expression.split(',').map((part) => part.split('.')); this.filters.push((r) => parts.some((p) => String(r[p[0]] ?? '').toLowerCase().includes(String(p[p.length - 1]).replace(/%/g, '').toLowerCase()))); return this; }
  in(key: string, values: any[]) { this.filters.push((r) => values.map(String).includes(String(r[key]))); return this; }
  gt(key: string, value: any) { this.filters.push((r) => r[key] > value); return this; } gte(key: string, value: any) { this.filters.push((r) => r[key] >= value); return this; } lt(key: string, value: any) { this.filters.push((r) => r[key] < value); return this; } lte(key: string, value: any) { this.filters.push((r) => r[key] <= value); return this; }
  order(key: string, options: any = {}) { this.sort = { key, asc: options.ascending !== false }; return this; } limit(value: number) { this.take = value; return this; } range(start: number, end: number) { this.start = start; this.end = end; return this; }
  single() { return this.then((result: any) => ({ ...result, data: result.data?.[0] ?? null })); } maybeSingle() { return this.single(); }
  insert(payload: any) { this.operation = 'insert'; this.payload = payload; return this; } update(payload: any) { this.operation = 'update'; this.payload = payload; return this; } upsert(payload: any) { this.operation = 'upsert'; this.payload = payload; return this; } delete() { this.operation = 'delete'; return this; }
  then(resolve: (result: { data: any; error: any; count?: number }) => any, reject?: (reason: any) => any) { return Promise.resolve(this.execute()).then(resolve, reject); }
  execute() { hydrate(); store[this.table] ||= []; const rows = store[this.table];
    if (this.operation === 'insert' || this.operation === 'upsert') { const values = Array.isArray(this.payload) ? this.payload : [this.payload]; const added = values.map((raw) => ({ id: raw.id || `${this.table}-${Date.now()}-${Math.random().toString(16).slice(2)}`, created_at: raw.created_at || now, ...clone(raw) })); if (this.operation === 'upsert') added.forEach((item) => { const idx = rows.findIndex((r) => r.id === item.id); idx >= 0 ? rows.splice(idx, 1, item) : rows.push(item); }); else rows.push(...added); persist(); return { data: clone(added), error: null, count: added.length }; }
    const matches = rows.filter((r) => this.filters.every((f) => f(r))); if (this.operation === 'update') { matches.forEach((r) => Object.assign(r, clone(this.payload))); persist(); return { data: clone(matches), error: null, count: matches.length }; } if (this.operation === 'delete') { store[this.table] = rows.filter((r) => !matches.includes(r)); persist(); return { data: null, error: null, count: matches.length }; }
    let result = [...matches]; if (this.sort) result.sort((a, b) => String(a[this.sort!.key] ?? '').localeCompare(String(b[this.sort!.key] ?? '')) * (this.sort!.asc ? 1 : -1)); if (this.start !== undefined) result = result.slice(this.start, (this.end ?? result.length - 1) + 1); if (this.take !== undefined) result = result.slice(0, this.take); return { data: this.head ? null : result.map((r) => project(r, this.fields)), error: null, count: matches.length };
  }
}
const session = { user: { id: 'admin-001', email: 'admin@rentaldemo.local' }, access_token: 'local-static-session' };
const auth: any = { getSession: async () => ({ data: { session: typeof window === 'undefined' ? null : (window.localStorage.getItem('rental-demo-auth') ? session : null) }, error: null }), signInWithPassword: async ({ email }: any) => { if (typeof window !== 'undefined') window.localStorage.setItem('rental-demo-auth', '1'); return { data: { session, user: { ...session.user, email } }, error: null }; }, signUp: async ({ email }: any) => ({ data: { user: { ...session.user, email } }, error: null }), signOut: async () => { if (typeof window !== 'undefined') window.localStorage.removeItem('rental-demo-auth'); return { error: null }; }, onAuthStateChange: (..._args: any[]) => ({ data: { subscription: { unsubscribe: () => {} } } }) };
const storage: any = { from: (bucket: string) => ({ upload: async (path: string, ..._args: any[]) => ({ data: { path }, error: null }), getPublicUrl: (path: string) => ({ data: { publicUrl: `/local-assets/${bucket}/${path}` } }), remove: async (..._args: any[]) => ({ data: null, error: null }), list: async (..._args: any[]) => ({ data: [], error: null }) }) };
const supabase = { from: (table: string): any => new Query(table), auth, storage, rpc: async (_name: string, _params?: any) => ({ data: null, error: { code: 'LOCAL_ONLY', message: 'RPC disabled in static demo' } }), channel: (..._args: any[]) => { const chain: any = { on: (..._onArgs: any[]) => chain, subscribe: (..._subscribeArgs: any[]) => ({}) }; return chain; }, removeChannel: (_channel?: any) => {} };
export { supabase }; export default supabase;
