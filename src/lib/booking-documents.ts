import type { SupabaseClient } from '@supabase/supabase-js';

export type BookingDocumentAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

const safeFileName = (value: string) => value.replace(/[^a-zA-Z0-9._-]+/g, '-');

const extensionForMime = (mimeType: string) => {
  if (mimeType.includes('pdf')) return '.pdf';
  if (mimeType.includes('png')) return '.png';
  if (mimeType.includes('webp')) return '.webp';
  if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return '.jpg';
  return '';
};

const filenameWithOriginalFormat = (name: string, mimeType: string) => {
  const clean = safeFileName(name || 'document');
  if (/\.[a-zA-Z0-9]{2,5}$/.test(clean)) return clean;
  return `${clean}${extensionForMime(mimeType)}`;
};

export async function getBookingDocumentBundle(db: SupabaseClient, booking: any, deliveryEvent = 'trip_start') {
  const documents: any[] = [];
  if (booking.vehicle_id) {
    const { data, error } = await db.from('vehicle_documents').select('*').eq('vehicle_id', booking.vehicle_id);
    if (error) throw error;
    documents.push(...(data || []));
  }

  let agreementUrl = booking.agreement_url;
  if (!agreementUrl && booking.user_id) {
    const { data: profile } = await db.from('user_profiles').select('agreement_url').eq('id', booking.user_id).maybeSingle();
    agreementUrl = profile?.agreement_url;
  }
  if (agreementUrl) {
    documents.push({ id: null, document_type: 'agreement', document_name: 'Rental Agreement', file_url: agreementUrl });
  }

  const attachments: BookingDocumentAttachment[] = [];
  const deliveries: any[] = [];
  for (const document of documents) {
    try {
      const response = await fetch(document.file_url);
      if (!response.ok) throw new Error(`Download failed (${response.status})`);
      const contentType = document.mime_type || response.headers.get('content-type')?.split(';')[0] || 'application/octet-stream';
      const filename = filenameWithOriginalFormat(document.document_name || document.document_type, contentType);
      attachments.push({ filename, content: Buffer.from(await response.arrayBuffer()), contentType });
      deliveries.push({
        booking_id: booking.id,
        vehicle_document_id: document.id,
        document_type: document.document_type,
        document_name: filename,
        file_url: document.file_url,
        recipient_email: booking.customer_email,
        delivery_event: deliveryEvent,
        delivery_status: 'sent',
      });
    } catch (error) {
      deliveries.push({
        booking_id: booking.id,
        vehicle_document_id: document.id,
        document_type: document.document_type,
        document_name: document.document_name || document.document_type,
        file_url: document.file_url,
        recipient_email: booking.customer_email,
        delivery_event: deliveryEvent,
        delivery_status: 'failed',
        error_message: error instanceof Error ? error.message : 'Document download failed',
      });
    }
  }
  return { attachments, deliveries };
}

export async function recordBookingDocumentDeliveries(db: SupabaseClient, deliveries: any[], sent: boolean) {
  if (!deliveries.length) return;
  const rows = deliveries.map((row) => sent && row.delivery_status === 'sent'
    ? row
    : { ...row, delivery_status: 'failed', error_message: row.error_message || 'Email provider rejected the message' });
  const { error } = await db.from('booking_document_deliveries').insert(rows);
  if (error) throw error;
}
