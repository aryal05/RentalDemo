import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/components/Toast";
import TermsFloatingButton from "@/components/ui/TermsFloatingButton";
import WhatsAppFloat from "@/components/ui/WhatsAppFloat";

export const metadata: Metadata = {
  metadataBase: new URL('https://asselfdrive.com'),
  title: {
    default: 'AS Mobility | A.S. Mobility Pvt. Ltd. | Self Drive Car Rental Kathmandu Nepal',
    template: '%s | AS Mobility Kathmandu',
  },
  description: 'AS Mobility (A.S. Mobility Pvt. Ltd.) - Nepal\'s #1 self drive car rental in Banasthali Ring Road, Kathmandu. Rent cars, SUVs & vehicles without driver. Affordable rates, well-maintained fleet. Book online!',
  keywords: ['AS Mobility', 'A.S. Mobility', 'AS Mobility Nepal', 'AS Mobility Kathmandu', 'A.S. Mobility Pvt. Ltd.', 'AS Mobility car rental', 'self drive car rental kathmandu', 'vehicle rental kathmandu', 'self drive vehicle rental nepal', 'car rental banasthali', 'rental vehicle kathmandu', 'self drive cars nepal', 'car hire kathmandu', 'rent car without driver nepal', 'AS Self Drive', 'ASself', 'AS selfdrive', 'car rental nepal', 'best car rental kathmandu', 'cheap car rental nepal'],
  authors: [{ name: 'A.S. Mobility Pvt. Ltd.', url: 'https://asselfdrive.com' }],
  creator: 'A.S. Mobility Pvt. Ltd.',
  publisher: 'A.S. Mobility Pvt. Ltd.',
  icons: {
    icon: '/assets/images/ASMOBILITY.jpeg',
    shortcut: '/assets/images/ASMOBILITY.jpeg',
    apple: '/assets/images/ASMOBILITY.jpeg',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: 'https://asselfdrive.com',
  },
  openGraph: {
    type: 'website',
    url: 'https://asselfdrive.com',
    title: 'AS Mobility | A.S. Mobility Pvt. Ltd. | Self Drive Car Rental Kathmandu',
    description: 'AS Mobility - Nepal\'s best self drive car rental in Banasthali, Kathmandu. Rent cars & SUVs without driver. Well-maintained vehicles at affordable rates.',
    siteName: 'AS Mobility - A.S. Mobility Pvt. Ltd.',
    locale: 'en_US',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'AS Mobility - A.S. Mobility Pvt. Ltd. - Self Drive Car Rental Kathmandu Nepal',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AS Mobility | Self Drive Car Rental Kathmandu Nepal',
    description: 'AS Mobility (A.S. Mobility Pvt. Ltd.) - Affordable self drive car & vehicle rental in Kathmandu, Nepal. Drive yourself at the best rates!',
    images: ['/og-image.jpg'],
  },
  verification: {
    google: 'YOUR_GOOGLE_VERIFICATION_CODE',
  },
  category: 'Car Rental',
  other: {
    'geo.region': 'NP-3',
    'geo.placename': 'Kathmandu, Banasthali',
    'geo.position': '27.6915;85.3420',
    'ICBM': '27.6915, 85.3420',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1f7668',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/assets/images/ASMOBILITY.jpeg" type="image/jpeg" />
        <link rel="apple-touch-icon" href="/assets/images/ASMOBILITY.jpeg" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=Poppins:wght@400;500;600;700;800&family=Manrope:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,500,0,0"
        />
      </head>
      <body className="vrs-page min-h-screen font-poppins">
        {/* JSON-LD Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": ["LocalBusiness", "CarRental"],
                  "@id": "https://asselfdrive.com/#business",
                  "name": "A.S. Mobility Pvt. Ltd.",
                  "alternateName": ["AS Mobility", "A.S. Mobility", "AS Mobility Nepal", "AS Mobility Kathmandu", "AS Self Drive", "Self Drive Kathmandu", "ASself", "AS selfdrive"],
                  "description": "AS Mobility (A.S. Mobility Pvt. Ltd.) - Nepal's best self drive car and vehicle rental service in Banasthali Ring Road, Kathmandu. Affordable daily rates for cars, SUVs and luxury vehicles without driver. Book online or call now!",
                  "url": "https://asselfdrive.com",
                  "telephone": "+977-9704520781",
                  "email": "info@asselfdrive.com",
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
                  "openingHoursSpecification": [
                    {
                      "@type": "OpeningHoursSpecification",
                      "dayOfWeek": ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
                      "opens": "07:00",
                      "closes": "20:00"
                    }
                  ],
                  "priceRange": "NPR 3000 - NPR 15000",
                  "currenciesAccepted": "NPR",
                  "paymentAccepted": "Cash, Bank Transfer, eSewa, Khalti",
                  "image": "https://asselfdrive.com/og-image.jpg",
                  "sameAs": [
                    "https://www.facebook.com/asselfdrive",
                    "https://www.instagram.com/asselfdrive"
                  ],
                  "areaServed": [
                    { "@type": "City", "name": "Kathmandu" },
                    { "@type": "City", "name": "Lalitpur" },
                    { "@type": "City", "name": "Bhaktapur" },
                    { "@type": "AdministrativeArea", "name": "Bagmati Province" }
                  ],
                  "hasOfferCatalog": {
                    "@type": "OfferCatalog",
                    "name": "Self Drive Vehicle Rental",
                    "itemListElement": [
                      {
                        "@type": "Offer",
                        "itemOffered": {
                          "@type": "Service",
                          "name": "Self Drive Car Rental",
                          "description": "Rent cars without driver in Kathmandu"
                        }
                      },
                      {
                        "@type": "Offer",
                        "itemOffered": {
                          "@type": "Service",
                          "name": "SUV Rental Kathmandu",
                          "description": "Self drive SUV rental for trips"
                        }
                      },
                      {
                        "@type": "Offer",
                        "itemOffered": {
                          "@type": "Service",
                          "name": "Luxury Car Rental Nepal",
                          "description": "Premium vehicle rental service"
                        }
                      }
                    ]
                  },
                  "aggregateRating": {
                    "@type": "AggregateRating",
                    "ratingValue": "4.8",
                    "reviewCount": "150",
                    "bestRating": "5"
                  }
                },
                {
                  "@type": "Organization",
                  "@id": "https://asselfdrive.com/#organization",
                  "name": "A.S. Mobility Pvt. Ltd.",
                  "url": "https://asselfdrive.com",
                  "logo": {
                    "@type": "ImageObject",
                    "url": "https://asselfdrive.com/assets/images/ASMOBILITY.jpeg"
                  },
                  "contactPoint": {
                    "@type": "ContactPoint",
                    "telephone": "+977-9704520781",
                    "contactType": "customer service",
                    "areaServed": "NP",
                    "availableLanguage": ["English", "Nepali"]
                  }
                },
                {
                  "@type": "WebSite",
                  "@id": "https://asselfdrive.com/#website",
                  "url": "https://asselfdrive.com",
                  "name": "AS Mobility - A.S. Mobility Pvt. Ltd. - Self Drive Car Rental Kathmandu Nepal",
                  "description": "AS Mobility - Book self drive cars and vehicles in Kathmandu, Nepal at affordable rates",
                  "publisher": { "@id": "https://asselfdrive.com/#organization" },
                  "potentialAction": {
                    "@type": "SearchAction",
                    "target": "https://asselfdrive.com/vehicles?search={search_term_string}",
                    "query-input": "required name=search_term_string"
                  }
                },
                {
                  "@type": "FAQPage",
                  "mainEntity": [
                    {
                      "@type": "Question",
                      "name": "What documents do I need to rent a car in Kathmandu?",
                      "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "You need a valid driving license (Nepali or International), a government-issued ID (citizenship or passport), and a security deposit. For self-drive rental, you must be at least 21 years old."
                      }
                    },
                    {
                      "@type": "Question",
                      "name": "What is the price of self drive car rental in Kathmandu?",
                      "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "Self drive car rental prices in Kathmandu start from NPR 3,000 per day for compact cars, NPR 5,000-8,000 for sedans, and NPR 8,000-15,000 for SUVs. Prices vary based on vehicle type and rental duration."
                      }
                    },
                    {
                      "@type": "Question",
                      "name": "Can I rent a car without a driver in Nepal?",
                      "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "Yes! A.S. Mobility specializes in self-drive car rentals. You can rent cars, SUVs, and vehicles without a driver. We provide well-maintained vehicles with full insurance coverage."
                      }
                    },
                    {
                      "@type": "Question",
                      "name": "Where is A.S. Mobility located?",
                      "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "A.S. Mobility Pvt. Ltd. is located at Banasthali Ring Road, Kathmandu, Nepal. We offer pickup and drop-off services within Kathmandu valley. Contact us at +977 970-452-0781."
                      }
                    },
                    {
                      "@type": "Question",
                      "name": "Is fuel included in the rental price?",
                      "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "No, fuel is not included. Vehicles are provided with a certain fuel level and should be returned with the same level. You are responsible for fuel costs during your rental period."
                      }
                    }
                  ]
                }
              ]
            })
          }}
        />
        <ThemeProvider>
          <AuthProvider>
            <ToastProvider>
              {children}
              <TermsFloatingButton />
              <WhatsAppFloat />
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
