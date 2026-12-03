/* Email actions are intentionally local-only in RentalDemo. */
export async function sendBookingConfirmedEmail(payload: any) { return { success: true, mode: 'static-demo', payload }; }
export async function sendBookingConfirmationEmail(payload: any) { return { success: true, mode: 'static-demo', payload }; }
export async function sendTripReminderEmail(payload: any) { return { success: true, mode: 'static-demo', payload }; }
export async function sendAfterTripEmail(payload: any) { return { success: true, mode: 'static-demo', payload }; }
