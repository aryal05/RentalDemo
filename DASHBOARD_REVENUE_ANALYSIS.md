# Dashboard Revenue Update Analysis

## Question
When editing booking amounts and discounts, does the admin dashboard revenue update accordingly?

## Current Implementation

### 1. Revenue Box (Total Revenue)
**Location:** Admin Dashboard top metrics  
**Source:** `payments` table  
**Query:**
```sql
SELECT amount FROM payments WHERE status = 'completed'
```

**Calculation:**
```typescript
revenue = SUM(payments.amount) WHERE status='completed'
```

**Updates When:**
- ✅ Payment record is created in `payments` table
- ✅ Payment status changes to 'completed'
- ✅ Payment amount is edited in `payments` table

**Does NOT Update When:**
- ❌ You edit `bookings.paid_amount` directly
- ❌ You edit `bookings.total_amount`
- ❌ You edit `bookings.discount_amount`

### 2. Revenue Trend Chart (Last 7 Days)
**Location:** Admin Dashboard chart  
**Source:** `bookings` table  
**Query:**
```sql
SELECT paid_amount FROM bookings 
WHERE (status='confirmed' OR status='completed' OR status='active')
  AND paid_amount > 0
  AND created_at >= [date]
```

**Calculation:**
```typescript
dailyRevenue = SUM(bookings.paid_amount) 
  WHERE status IN ('confirmed','completed','active')
  AND paid_amount > 0
  GROUP BY DATE(created_at)
```

**Updates When:**
- ✅ You edit `bookings.paid_amount`
- ✅ Booking status changes
- ✅ New booking created with `paid_amount`

**Does NOT Update When:**
- ❌ You only edit discount (doesn't recalculate `paid_amount`)
- ❌ Payment record changes in `payments` table

## The Problem

### Data Inconsistency
You have **TWO sources of truth**:
1. **`payments` table** - Used for total revenue box
2. **`bookings.paid_amount`** - Used for revenue trend chart

When you edit a booking:
- If you update `bookings.paid_amount` → Chart updates ✅, but revenue box doesn't ❌
- If you update `payments.amount` → Revenue box updates ✅, but chart doesn't ❌

### Discount Handling
When you edit `discount_amount`:
- You need to manually recalculate and update `total_amount`
- You need to manually update `paid_amount`
- You need to manually update the `payments` record

**This is error-prone and causes inconsistencies!**

## Recommended Solution

### Option A: Use Bookings as Single Source of Truth ⭐ (RECOMMENDED)

**Change dashboard to use `bookings` table only:**

```typescript
// Total Revenue Box
const { data: allBookings } = await supabase
  .from('bookings')
  .select('paid_amount')
  .in('status', ['confirmed', 'completed', 'active']);

const revenue = (allBookings || []).reduce(
  (sum: number, b: any) => sum + Number(b.paid_amount || 0), 
  0
);
```

**Pros:**
- ✅ Single source of truth
- ✅ Updates immediately when you edit booking
- ✅ Simpler logic
- ✅ Chart and box always consistent

**Cons:**
- ⚠️ Ignores standalone payment records (not linked to bookings)

### Option B: Sync Bookings ↔ Payments with Triggers

**Create database triggers to keep them in sync:**

```sql
-- When booking paid_amount changes, update payments table
CREATE OR REPLACE FUNCTION sync_booking_to_payments()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE payments
  SET amount = NEW.paid_amount,
      updated_at = NOW()
  WHERE booking_id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_sync_booking_payments
  AFTER UPDATE OF paid_amount ON bookings
  FOR EACH ROW
  WHEN (OLD.paid_amount IS DISTINCT FROM NEW.paid_amount)
  EXECUTE FUNCTION sync_booking_to_payments();
```

**Pros:**
- ✅ Both tables stay synchronized
- ✅ Dashboard always accurate
- ✅ Automatic updates

**Cons:**
- ⚠️ More complex
- ⚠️ Requires database trigger setup

### Option C: Calculate Revenue from Both Sources

**Combine both tables:**

```typescript
// Get from payments
const { data: payments } = await supabase
  .from('payments')
  .select('amount, booking_id')
  .eq('status', 'completed');

// Get bookings without payment records
const paymentBookingIds = payments?.map(p => p.booking_id).filter(Boolean) || [];
const { data: bookingsWithoutPayments } = await supabase
  .from('bookings')
  .select('paid_amount')
  .not('id', 'in', `(${paymentBookingIds.join(',')})`)
  .in('status', ['confirmed', 'completed', 'active'])
  .gt('paid_amount', 0);

const revenueFromPayments = (payments || []).reduce((s, p) => s + Number(p.amount || 0), 0);
const revenueFromBookings = (bookingsWithoutPayments || []).reduce((s, b) => s + Number(b.paid_amount || 0), 0);
const totalRevenue = revenueFromPayments + revenueFromBookings;
```

**Pros:**
- ✅ Most accurate
- ✅ No data loss
- ✅ Handles all cases

**Cons:**
- ⚠️ Complex query
- ⚠️ Slower performance

## Immediate Fix (Quick Solution)

### Change Dashboard to Use Bookings Only

**File:** `src/app/admin/page.tsx`

**Replace line 80-86:**

```typescript
// OLD (uses payments table)
const { data: completedPayments } = await supabase
  .from('payments')
  .select('amount')
  .eq('status', 'completed');
const revenue = (completedPayments || []).reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

// NEW (uses bookings table) ✅
const { data: allBookings } = await supabase
  .from('bookings')
  .select('paid_amount')
  .in('status', ['confirmed', 'completed', 'active']);
const revenue = (allBookings || []).reduce((sum: number, b: any) => sum + Number(b.paid_amount || 0), 0);
```

**This ensures:**
- ✅ Revenue box updates when you edit `bookings.paid_amount`
- ✅ Revenue box matches revenue chart (same source)
- ✅ Simpler, single source of truth

## Discount Handling Fix

### Add Automatic Recalculation in Edit Booking

When editing booking with discount, automatically recalculate:

```typescript
const handleEditBooking = async (formData) => {
  // Recalculate amounts
  const baseAmount = Number(formData.base_amount || 0);
  const taxAmount = Number(formData.tax_amount || 0);
  const discountAmount = Number(formData.discount_amount || 0);
  const totalAmount = baseAmount + taxAmount - discountAmount;
  
  // Calculate remaining (if paid_amount changed)
  const paidAmount = Number(formData.paid_amount || 0);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);
  
  await supabase.from('bookings').update({
    base_amount: baseAmount,
    tax_amount: taxAmount,
    discount_amount: discountAmount,
    total_amount: totalAmount,  // Auto-calculated
    paid_amount: paidAmount,
    remaining_amount: remainingAmount,  // Auto-calculated
    updated_at: new Date().toISOString(),
  }).eq('id', bookingId);
};
```

## Testing Scenarios

### Test 1: Edit Paid Amount
1. Go to Bookings
2. Edit a booking
3. Change `paid_amount` from 5000 to 6000
4. Save
5. Go to Dashboard
6. **Expected:** Revenue should increase by 1000 ✅

### Test 2: Edit Discount
1. Go to Bookings
2. Edit a booking with:
   - Base: 10,000
   - Discount: 0
   - Total: 10,000
   - Paid: 10,000
3. Add discount: 1,000
4. Save (should recalculate):
   - Total: 9,000
   - Remaining: 0 (or adjust paid to 9,000)
5. Go to Dashboard
6. **Expected:** Revenue reflects new amounts ✅

### Test 3: Create New Booking
1. Create booking with paid_amount = 5000
2. Go to Dashboard
3. **Expected:** Revenue increases by 5000 ✅

## Current Status

✅ **Revenue Trend Chart** - Updates with `bookings.paid_amount` edits  
⚠️ **Revenue Box** - Uses `payments` table (may not update)  
📋 **Needs Fix** - Change to use bookings table for consistency

## Recommendation

**Implement Option A (Use Bookings Only)** because:
1. Simpler implementation
2. Single source of truth
3. Immediate updates when editing bookings
4. Consistent with revenue chart
5. Easier to maintain

**Then add:**
- Automatic recalculation on discount changes
- Update `payments` table when booking amounts change (via trigger or app code)

## Files to Modify

1. ✅ `src/app/admin/page.tsx` - Change revenue calculation to use bookings
2. 📋 `src/app/admin/bookings/page.tsx` - Add auto-recalculation on edit
3. 📋 `supabase/sync_booking_payments.sql` - Optional trigger for payments sync

## Summary

**Current Behavior:**
- Revenue box: ⚠️ May not update when editing booking amounts
- Revenue chart: ✅ Updates when editing booking `paid_amount`

**After Fix:**
- Revenue box: ✅ Updates immediately when editing bookings
- Revenue chart: ✅ Already working
- Both use same source: ✅ Always consistent
