# Company Information - A.S. MOBILITY PVT. LTD.

## 🏢 Company Name
**A.S. MOBILITY PVT. LTD.**

## 🎯 Tagline
**DRIVE | RENT | TRUST**

## 📍 Address & Location
**Banasthali, Kathmandu, Nepal**

## 📞 Contact Numbers

### Primary Phone
**+977 970-452-0781**

### WhatsApp
**+977 970-452-0781**
(Same number as primary phone)

## 📧 Email Addresses

### Primary Email
**info@asselfdrive.com**

### Booking Email
**bookings@selfcarrental.com**
(For automated booking notifications)

## 🌐 Website
**www.asselfdrive.com**

## 🖼️ Logo
**Location:** `/assets/images/ASMOBILITY.jpeg`
**URL:** `https://asselfdrive.com/assets/images/ASMOBILITY.jpeg`

## 📱 Social Media

### Facebook
**https://www.facebook.com/DOSnepal1/**

## 🗺️ Map Location
**Banasthali, Kathmandu**
- Can be integrated with Google Maps
- Link: [Google Maps - Banasthali, Kathmandu](https://maps.google.com/?q=Banasthali,Kathmandu,Nepal)

## 📋 Business Details

### Business Type
Self-Drive Car Rental Service

### Service Area
Kathmandu, Nepal

### Specialization
- Self-drive car rentals
- Vehicle rental with/without driver
- Short-term and long-term rentals

## 🔧 Technical Configuration

### Where These Settings Are Used

1. **Invoices & Bills**
   - Company name, address, phone, email
   - Logo display
   - Terms & conditions footer

2. **Email Templates**
   - Booking confirmations
   - Payment receipts
   - Trip notifications

3. **Website Footer**
   - Contact information
   - Social media links
   - Copyright notice

4. **Admin Settings**
   - Can be updated via Admin → Settings page
   - Stored in `app_settings` table

### Database Location
All company settings are stored in the `app_settings` table with keys:
- `company_name`
- `company_tagline`
- `company_address`
- `company_phone`
- `company_email`
- `company_website`

### Default Fallback Values
These are hardcoded defaults used if database settings are not available:

```typescript
{
  name: 'A.S. MOBILITY PVT. LTD.',
  tagline: 'DRIVE | RENT | TRUST',
  address: 'Banasthali, Kathmandu, Nepal',
  website: 'www.asselfdrive.com',
  email: 'info@asselfdrive.com',
  phone: '+977 970-452-0781',
}
```

## 📞 Contact Information for Different Purposes

### For Customer Inquiries
- **Phone:** +977 970-452-0781
- **WhatsApp:** +977 970-452-0781
- **Email:** info@asselfdrive.com

### For Bookings
- **Phone:** +977 970-452-0781
- **WhatsApp:** +977 970-452-0781  
- **Email:** bookings@selfcarrental.com (automated)

### For Support
- **Phone:** +977 970-452-0781
- **Email:** info@asselfdrive.com

### For Emergencies
- **24/7 Hotline:** +977 970-452-0781

## 🔄 How to Update Company Information

### Via Admin Panel
1. Login to admin panel
2. Go to **Settings** page
3. Update company information section
4. Click **Save Changes**

### Via Database
Run this SQL to update settings:

```sql
-- Update company name
UPDATE app_settings SET value = 'NEW COMPANY NAME' WHERE key = 'company_name';

-- Update phone
UPDATE app_settings SET value = '+977 XXX-XXX-XXXX' WHERE key = 'company_phone';

-- Update email
UPDATE app_settings SET value = 'newemail@domain.com' WHERE key = 'company_email';

-- Update address
UPDATE app_settings SET value = 'New Address, City, Nepal' WHERE key = 'company_address';

-- Update website
UPDATE app_settings SET value = 'www.newdomain.com' WHERE key = 'company_website';

-- Update tagline
UPDATE app_settings SET value = 'NEW TAGLINE' WHERE key = 'company_tagline';
```

## 📍 WhatsApp Business Integration

To enable WhatsApp click-to-chat:

### WhatsApp Link
```
https://wa.me/9779704520781
```

### WhatsApp Link with Pre-filled Message
```
https://wa.me/9779704520781?text=Hi,%20I%20would%20like%20to%20inquire%20about%20car%20rental
```

### How to Add to Website
```html
<a href="https://wa.me/9779704520781" target="_blank">
  Chat on WhatsApp
</a>
```

## 🗺️ Google Maps Integration

### Embed Code
```html
<iframe 
  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3532.123!2d85.324!3d27.694!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMjfCsDQxJzM4LjQiTiA4NcKwMTknMjYuNCJF!5e0!3m2!1sen!2snp!4v1234567890"
  width="100%" 
  height="400" 
  style="border:0;" 
  allowfullscreen="" 
  loading="lazy">
</iframe>
```

### Google Maps Link
```
https://maps.google.com/?q=Banasthali,Kathmandu,Nepal
```

## 📱 Mobile-Friendly Contact Links

### Call Link
```html
<a href="tel:+9779704520781">+977 970-452-0781</a>
```

### Email Link
```html
<a href="mailto:info@asselfdrive.com">info@asselfdrive.com</a>
```

### WhatsApp Link
```html
<a href="https://wa.me/9779704520781">Chat on WhatsApp</a>
```

## 🎨 Brand Colors

### Primary Color
- **Teal/Green:** `#1f7668`
- **Usage:** Main buttons, headers, accents

### Secondary Color
- **Orange:** `#E58C4E`
- **Usage:** Highlights, tagline, emphasis

### Text Colors
- **Dark:** `#111111`
- **Medium:** `#666666`
- **Light:** `#999999`

## 📄 Legal Information

### Copyright
```
Copyright © 2024 A.S. Mobility Pvt. Ltd. All rights reserved
```

### Terms & Conditions
Available at: Admin → Settings → Terms & Conditions

## 🔍 SEO Information

### Meta Title
```
A.S. Mobility - Self Drive Car Rental in Kathmandu, Nepal
```

### Meta Description
```
Rent a car in Kathmandu with A.S. Mobility. Self-drive and with-driver options available. Best car rental service in Nepal. Book now!
```

### Keywords
```
car rental kathmandu, self drive nepal, rent a car nepal, vehicle rental kathmandu, car hire nepal, A.S. Mobility
```

## 📊 Quick Stats

| Metric | Value |
|--------|-------|
| Established | 2023 |
| Service Type | Self-Drive Car Rental |
| Location | Kathmandu, Nepal |
| Fleet Size | Dynamic (check admin panel) |
| Operating Hours | 24/7 |
| Customer Support | Phone & WhatsApp |

## 📞 Emergency Contact Protocol

### For Vehicle Breakdown
1. Call: +977 970-452-0781
2. WhatsApp: +977 970-452-0781
3. Email: info@asselfdrive.com

### For Accidents
1. **Immediate:** Call police (100)
2. **Then:** Call company: +977 970-452-0781
3. **Follow up:** Email with details

### For Late Returns
- Call: +977 970-452-0781
- Late fee: NPR 800/hour
- Next day processing at 7:00 AM

## ✅ Verified Contact Information

All contact information has been verified from the codebase:
- ✅ Phone number appears in multiple files
- ✅ Email addresses configured in email services
- ✅ Address used in invoices and footers
- ✅ Website URL consistent across platform
- ✅ Logo file exists in public assets
- ✅ Social media links functional

---

**Last Updated:** January 2025  
**Source:** Self Car Rental System Codebase  
**Verified:** All information cross-referenced with database and configuration files
