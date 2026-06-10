# Google Search Console Setup Guide for ASSelf Drive

## 🎯 Goal: Rank Higher for Car Rental Keywords in Nepal

This guide will help you set up and optimize your website in Google Search Console to appear at the top when people search for car rental services in Kathmandu and Nepal.

---

## Step 1: Access Google Search Console

1. Go to **https://search.google.com/search-console**
2. Sign in with your Google account
3. Click **"Add Property"**

---

## Step 2: Verify Your Website

### Option A: HTML Tag Method (Easiest)
1. Select "URL prefix" and enter: `https://asselfdrive.com`
2. Choose "HTML tag" verification
3. Copy the meta tag code (looks like: `<meta name="google-site-verification" content="YOUR_CODE_HERE"/>`)
4. **Update your website**: Replace `YOUR_GOOGLE_VERIFICATION_CODE` in `src/app/layout.tsx` with your actual code
5. Deploy and click "Verify" in Search Console

### Option B: DNS Method (Most Reliable)
1. Go to your domain registrar (where you bought asselfdrive.com)
2. Add a TXT record with the verification code Google provides
3. Wait 5-10 minutes and click "Verify"

---

## Step 3: Submit Your Sitemap

1. In Search Console, go to **Sitemaps** (left sidebar)
2. Enter: `sitemap.xml`
3. Click **Submit**
4. Your sitemap at `https://asselfdrive.com/sitemap.xml` will be indexed

---

## Step 4: Request Indexing for Key Pages

1. Go to **URL Inspection** (left sidebar)
2. Enter each important URL and click "Request Indexing":
   - `https://asselfdrive.com`
   - `https://asselfdrive.com/vehicles`
   - `https://asselfdrive.com/contact`
   - `https://asselfdrive.com/vendor-enquiry`

---

## Step 5: Target Keywords Setup

### Primary Keywords to Target:
- self drive car rental kathmandu
- car rental nepal
- rent car without driver kathmandu
- vehicle rental banasthali
- self drive cars nepal
- affordable car rental kathmandu
- SUV rental nepal
- car hire kathmandu

### How to Track Rankings:
1. Go to **Performance** tab in Search Console
2. Click **"Average Position"** to enable it
3. See which keywords you're ranking for
4. Focus on improving keywords where you rank 5-20 (close to first page)

---

## Step 6: Optimize for Local SEO (CRITICAL for Nepal)

### 6.1 Create Google Business Profile
1. Go to **https://business.google.com**
2. Create a listing for "ASSelf Drive"
3. Add:
   - Business Name: ASSelf Drive
   - Category: Car Rental Agency
   - Address: Banasthali Ring Road, Kathmandu, Nepal
   - Phone: +977 970-452-0781
   - Website: https://asselfdrive.com
   - Hours: Your business hours
   - Photos: Upload car photos, office photos
   - Services: Self drive car rental, SUV rental, etc.

### 6.2 Add Local Business Schema
Your website should have this structured data (I'll add this for you):

```json
{
  "@context": "https://schema.org",
  "@type": "CarRental",
  "name": "ASSelf Drive",
  "url": "https://asselfdrive.com",
  "telephone": "+977-970-452-0781",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "Banasthali Ring Road",
    "addressLocality": "Kathmandu",
    "addressRegion": "Bagmati",
    "postalCode": "44600",
    "addressCountry": "NP"
  },
  "geo": {
    "@type": "GeoCoordinates",
    "latitude": "27.6915",
    "longitude": "85.3420"
  },
  "openingHours": "Mo-Su 07:00-19:00",
  "priceRange": "NPR 3000-15000"
}
```

---

## Step 7: Monitor & Fix Issues

### Check Weekly:
1. **Coverage** - See if any pages have errors
2. **Core Web Vitals** - Page speed issues
3. **Mobile Usability** - Mobile-friendly issues
4. **Security Issues** - Any security warnings

### Common Issues to Fix:
- "Page is not indexed" - Request indexing
- "Redirect error" - Fix broken redirects
- "Duplicate content" - Add canonical URLs
- "Mobile usability issues" - Fix responsive design

---

## Step 8: Content Strategy for Better Rankings

### Create Blog/Content Pages (Recommended):
Add these pages to your website to rank for more keywords:

1. **"Best Self Drive Routes in Nepal"**
   - Keywords: road trip nepal, self drive routes kathmandu

2. **"Self Drive Car Rental Prices in Kathmandu"**
   - Keywords: car rental prices nepal, cheap car rental kathmandu

3. **"How to Rent a Car in Nepal - Complete Guide"**
   - Keywords: rent car nepal guide, car rental process kathmandu

4. **"Top 10 Cars for Self Drive in Kathmandu"**
   - Keywords: best cars for rent nepal, SUV rental kathmandu

---

## Step 9: Get Backlinks (IMPORTANT for Rankings)

### Easy Backlink Sources:
1. **Nepal Business Directories**:
   - YellowPages Nepal
   - Nepal Business Directory
   - Kathmandu business listings

2. **Travel Websites**:
   - TripAdvisor (create business page)
   - Google Maps (business listing)
   - Lonely Planet community

3. **Social Media**:
   - Facebook Business Page
   - Instagram Business
   - LinkedIn Company Page

4. **Review Sites**:
   - Google Reviews (ask customers)
   - Facebook Reviews
   - TripAdvisor Reviews

---

## Step 10: Monthly SEO Checklist

### Every Week:
- [ ] Check Search Console for errors
- [ ] Monitor keyword rankings
- [ ] Respond to Google reviews

### Every Month:
- [ ] Review top performing pages
- [ ] Update sitemap if new pages added
- [ ] Check competitor rankings
- [ ] Add new content/blog post
- [ ] Get 2-3 new reviews

### Every 3 Months:
- [ ] Full site audit
- [ ] Update meta descriptions for underperforming pages
- [ ] Refresh old content
- [ ] Build new backlinks

---

## Quick Wins to Implement NOW

### 1. Add FAQ Schema to Homepage
Add frequently asked questions with answers - Google shows these in search results.

### 2. Add More Vehicle Pages
Create individual pages for each vehicle category:
- `/vehicles/suv` - SUV Rental Kathmandu
- `/vehicles/sedan` - Sedan Rental Nepal
- `/vehicles/luxury` - Luxury Car Rental Kathmandu

### 3. Add Testimonials with Schema
Customer reviews with proper schema markup appear in search results.

### 4. Speed Optimization
Fast websites rank higher. Use:
- Image compression
- Lazy loading
- CDN for assets

---

## Expected Timeline

| Timeframe | Expected Results |
|-----------|-----------------|
| Week 1-2 | Pages indexed, appearing in search |
| Month 1 | Ranking for brand name "ASSelf Drive" |
| Month 2-3 | Ranking for long-tail keywords |
| Month 3-6 | First page for main keywords |
| Month 6+ | Top 3 positions for target keywords |

---

## Need Help?

If you need me to:
1. Add structured data (JSON-LD) to your website
2. Create a blog section
3. Add more SEO-optimized pages
4. Set up Google Analytics

Just ask!

---

*Last Updated: June 10, 2026*
